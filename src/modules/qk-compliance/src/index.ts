import type { ModuleManifest } from "@nimasu/types";
import { withTenant } from "@nimasu/qk-db";
import {
  qkInvoices,
  qkInvoiceItems,
  qkEinvoiceLog,
  qkGspCredentials,
  qkParties,
  qkCompanyProfile,
} from "@nimasu/qk-db";
import { and, eq, desc } from "drizzle-orm";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export { qkComplianceManifest } from "./manifest";

// ── Encryption helpers (AES-256-GCM) ─────────────────────────────────────────
// Key sourced from QK_CREDENTIAL_ENCRYPTION_KEY env var (32-byte hex).
// Falls back to a fixed dev-only key when the env is absent — never use in prod.

const DEV_KEY = Buffer.from("0".repeat(64), "hex");

function getEncryptionKey(): Buffer {
  const hex = process.env.QK_CREDENTIAL_ENCRYPTION_KEY;
  if (!hex) return DEV_KEY;
  const buf = Buffer.from(hex, "hex");
  if (buf.length !== 32) throw new Error("QK_CREDENTIAL_ENCRYPTION_KEY must be 32 bytes (64 hex chars)");
  return buf;
}

export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(ciphertext: string): string {
  const [ivHex, tagHex, dataHex] = ciphertext.split(":");
  if (!ivHex || !tagHex || !dataHex) throw new Error("Invalid ciphertext format");
  const key = getEncryptionKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return decipher.update(Buffer.from(dataHex, "hex")).toString("utf8") + decipher.final("utf8");
}

// ── IRP / GSP gateway seam ────────────────────────────────────────────────────
// Controlled by QK_COMPLIANCE_MODE env:
//   sandbox — calls NIC sandbox IRP (default; uses configured credentials or no-op)
//   live    — calls live IRP (requires valid credentials)
//   mock    — returns deterministic fake IRN/ACK for CI/dev (no network call)

type IrpMode = "sandbox" | "live" | "mock";

function getMode(): IrpMode {
  const m = process.env.QK_COMPLIANCE_MODE ?? "mock";
  if (m === "sandbox" || m === "live" || m === "mock") return m;
  return "mock";
}

// IRN payload shape (simplified; real IRP needs full GST invoice JSON).
interface IrpInvoicePayload {
  gstin: string;
  invoiceNo: string;
  invoiceDate: string;
  partyGstin: string | null;
  partyStateCode: string | null;
  subtotal: string;
  taxTotal: string;
  grandTotal: string;
  cgstTotal: string;
  sgstTotal: string;
  igstTotal: string;
  items: { description: string; hsn: string | null; qty: string; rate: string; taxRate: string; lineTotal: string }[];
}

interface IrpResult {
  success: boolean;
  irn?: string;
  ackNo?: string;
  ackDate?: string;
  signedQr?: string;
  ewayBillNo?: string;
  errorCode?: string;
  errorMessage?: string;
}

async function callIrpGenerateIrn(
  payload: IrpInvoicePayload,
  _creds: { irpUsername: string; password: string; gstin: string } | null,
  mode: IrpMode,
): Promise<IrpResult> {
  if (mode === "mock") {
    // Deterministic mock — stable across calls for the same invoice number.
    const hash = payload.invoiceNo.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    return {
      success: true,
      irn: `MOCK${hash.toString(16).padStart(60, "0")}`.slice(0, 64),
      ackNo: `ACK${Date.now()}`,
      ackDate: new Date().toISOString(),
      signedQr: `MOCK_QR_${payload.invoiceNo}`,
    };
  }
  if (!_creds) {
    return { success: false, errorCode: "NO_CREDENTIALS", errorMessage: "GSP credentials not configured. Set them in Settings → E-invoice / GSP." };
  }
  // Real IRP call — stubbed for now; replace with actual NIC / GSP SDK call.
  // The NIC sandbox endpoint: https://einv-apisandbox.nic.in/
  return {
    success: false,
    errorCode: "NOT_IMPLEMENTED",
    errorMessage: "Live IRP integration not yet wired. Configure QK_COMPLIANCE_MODE=mock for development.",
  };
}

async function callIrpCancelIrn(
  irn: string,
  cancelReason: string,
  _creds: { irpUsername: string; password: string; gstin: string } | null,
  mode: IrpMode,
): Promise<IrpResult> {
  if (mode === "mock") {
    return { success: true, irn };
  }
  if (!_creds) {
    return { success: false, errorCode: "NO_CREDENTIALS", errorMessage: "GSP credentials not configured." };
  }
  return { success: false, errorCode: "NOT_IMPLEMENTED", errorMessage: "Live IRP cancel not yet wired." };
}

async function callIrpGenerateEway(
  irn: string,
  transportDetails: { vehicleNo?: string | null; distance?: number | null },
  _creds: { irpUsername: string; password: string; gstin: string } | null,
  mode: IrpMode,
): Promise<IrpResult> {
  if (mode === "mock") {
    return {
      success: true,
      irn,
      ewayBillNo: `MOCK_EWAY_${Date.now()}`,
    };
  }
  if (!_creds) {
    return { success: false, errorCode: "NO_CREDENTIALS", errorMessage: "GSP credentials not configured." };
  }
  return { success: false, errorCode: "NOT_IMPLEMENTED", errorMessage: "Live e-way bill generation not yet wired." };
}

// ── Load credentials for a tenant ────────────────────────────────────────────

async function loadCreds(tx: any, tenantId: string) {
  const row = await tx.query.qkGspCredentials.findFirst({
    where: eq(qkGspCredentials.tenantId, tenantId),
  });
  if (!row) return null;
  try {
    return {
      irpUsername: row.irpUsername,
      password: decryptSecret(row.encryptedPassword),
      gstin: row.gstin,
    };
  } catch {
    return null;
  }
}

// ── Invoice data builder ──────────────────────────────────────────────────────

async function buildIrpPayload(tx: any, tenantId: string, invoiceId: string): Promise<IrpInvoicePayload> {
  const invoice = await tx.query.qkInvoices.findFirst({
    where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoiceId)),
  });
  if (!invoice) throw new Error("Invoice not found");
  if (invoice.status !== "finalised") throw new Error("Only a finalised invoice can be submitted to IRP");
  if (invoice.irn) throw new Error("This invoice already has an IRN — cancel it first to re-generate");

  const [items, company, party] = await Promise.all([
    tx.query.qkInvoiceItems.findMany({ where: eq(qkInvoiceItems.invoiceId, invoiceId) }),
    tx.query.qkCompanyProfile.findFirst({ where: eq(qkCompanyProfile.tenantId, tenantId) }),
    invoice.partyId
      ? tx.query.qkParties.findFirst({ where: eq(qkParties.id, invoice.partyId) })
      : Promise.resolve(null),
  ]);

  if (!company?.gstin) throw new Error("Company GSTIN not configured. Update it in Settings → Company Profile.");

  return {
    gstin: company.gstin,
    invoiceNo: invoice.invoiceNo,
    invoiceDate: new Date(invoice.invoiceDate).toISOString().slice(0, 10),
    partyGstin: party?.gstin ?? null,
    partyStateCode: party?.stateCode ?? null,
    subtotal: invoice.subtotal,
    taxTotal: invoice.taxTotal,
    grandTotal: invoice.grandTotal,
    cgstTotal: invoice.cgstTotal,
    sgstTotal: invoice.sgstTotal,
    igstTotal: invoice.igstTotal,
    items: (items as any[]).map((it) => ({
      description: it.description,
      hsn: it.hsn ?? null,
      qty: it.qty,
      rate: it.rate,
      taxRate: it.taxRate,
      lineTotal: it.lineTotal,
    })),
  };
}

// ── Generate IRN ──────────────────────────────────────────────────────────────

export async function generateEinvoice(tenantId: string, invoiceId: string) {
  return withTenant(tenantId, async (tx) => {
    const payload = await buildIrpPayload(tx, tenantId, invoiceId);
    const creds = await loadCreds(tx, tenantId);
    const mode = getMode();

    const result = await callIrpGenerateIrn(payload, creds, mode);

    const [logRow] = await tx.insert(qkEinvoiceLog).values({
      tenantId,
      invoiceId,
      action: "generate_irn",
      provider: mode,
      requestPayload: payload as any,
      responsePayload: result as any,
      status: result.success ? "success" : "failed",
      ...(result.errorCode ? { errorCode: result.errorCode } : {}),
      ...(result.errorMessage ? { errorMessage: result.errorMessage } : {}),
      ...(result.irn ? { irn: result.irn } : {}),
      ...(result.ackNo ? { ackNo: result.ackNo } : {}),
    }).returning();

    if (result.success && result.irn) {
      await tx.update(qkInvoices)
        .set({
          irn: result.irn,
          ackNo: result.ackNo ?? null,
          ackDate: result.ackDate ? new Date(result.ackDate) : new Date(),
          updatedAt: new Date(),
        })
        .where(and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoiceId)));
    }

    return { result, logId: logRow?.id };
  });
}

// ── Cancel IRN ───────────────────────────────────────────────────────────────

export async function cancelEinvoice(tenantId: string, invoiceId: string, cancelReason: string) {
  return withTenant(tenantId, async (tx) => {
    const invoice = await tx.query.qkInvoices.findFirst({
      where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoiceId)),
    });
    if (!invoice) throw new Error("Invoice not found");
    if (!invoice.irn) throw new Error("This invoice has no IRN to cancel");

    const creds = await loadCreds(tx, tenantId);
    const mode = getMode();
    const result = await callIrpCancelIrn(invoice.irn, cancelReason, creds, mode);

    await tx.insert(qkEinvoiceLog).values({
      tenantId,
      invoiceId,
      action: "cancel_irn",
      provider: mode,
      requestPayload: { irn: invoice.irn, cancelReason } as any,
      responsePayload: result as any,
      status: result.success ? "success" : "failed",
      ...(result.errorCode ? { errorCode: result.errorCode } : {}),
      ...(result.errorMessage ? { errorMessage: result.errorMessage } : {}),
    });

    if (result.success) {
      await tx.update(qkInvoices)
        .set({ irn: null, ackNo: null, ackDate: null, updatedAt: new Date() })
        .where(and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoiceId)));
    }

    return result;
  });
}

// ── Generate e-way bill ───────────────────────────────────────────────────────

export async function generateEwayBill(
  tenantId: string,
  invoiceId: string,
  opts: { vehicleNo?: string | null; distance?: number | null } = {},
) {
  return withTenant(tenantId, async (tx) => {
    const invoice = await tx.query.qkInvoices.findFirst({
      where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoiceId)),
    });
    if (!invoice) throw new Error("Invoice not found");
    if (!invoice.irn) throw new Error("Generate an IRN first before creating an e-way bill");
    if (invoice.ewayBillNo) throw new Error("An e-way bill already exists for this invoice");

    const creds = await loadCreds(tx, tenantId);
    const mode = getMode();
    const result = await callIrpGenerateEway(invoice.irn, opts, creds, mode);

    await tx.insert(qkEinvoiceLog).values({
      tenantId,
      invoiceId,
      action: "generate_eway",
      provider: mode,
      requestPayload: { irn: invoice.irn, ...opts } as any,
      responsePayload: result as any,
      status: result.success ? "success" : "failed",
      ...(result.errorCode ? { errorCode: result.errorCode } : {}),
      ...(result.errorMessage ? { errorMessage: result.errorMessage } : {}),
      ...(result.ewayBillNo ? { ewayBillNo: result.ewayBillNo } : {}),
    });

    if (result.success && result.ewayBillNo) {
      await tx.update(qkInvoices)
        .set({ ewayBillNo: result.ewayBillNo, updatedAt: new Date() })
        .where(and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoiceId)));
    }

    return result;
  });
}

// ── E-invoice log query ───────────────────────────────────────────────────────

export async function getEinvoiceLog(tenantId: string, invoiceId: string) {
  return withTenant(tenantId, async (tx) => {
    return tx.query.qkEinvoiceLog.findMany({
      where: and(eq(qkEinvoiceLog.tenantId, tenantId), eq(qkEinvoiceLog.invoiceId, invoiceId)),
      orderBy: desc(qkEinvoiceLog.createdAt),
    });
  });
}

// ── Compliance status for an invoice ─────────────────────────────────────────

export interface ComplianceStatus {
  irn: string | null;
  ackNo: string | null;
  ackDate: Date | null;
  ewayBillNo: string | null;
  ewayValidUpto: Date | null;
  mode: IrpMode;
  credentialsConfigured: boolean;
}

export async function getComplianceStatus(tenantId: string, invoiceId: string): Promise<ComplianceStatus> {
  return withTenant(tenantId, async (tx) => {
    const [invoice, creds] = await Promise.all([
      tx.query.qkInvoices.findFirst({
        where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoiceId)),
      }),
      tx.query.qkGspCredentials.findFirst({ where: eq(qkGspCredentials.tenantId, tenantId) }),
    ]);
    if (!invoice) throw new Error("Invoice not found");
    return {
      irn: invoice.irn ?? null,
      ackNo: invoice.ackNo ?? null,
      ackDate: invoice.ackDate ? new Date(invoice.ackDate as any) : null,
      ewayBillNo: invoice.ewayBillNo ?? null,
      ewayValidUpto: invoice.ewayValidUpto ? new Date(invoice.ewayValidUpto as any) : null,
      mode: getMode(),
      credentialsConfigured: !!creds,
    };
  });
}

// ── GSP credential management ─────────────────────────────────────────────────

export interface SaveGspCredentialsInput {
  provider?: string;
  mode?: "sandbox" | "live";
  irpUsername: string;
  password: string;
  gstin: string;
  clientId?: string | null;
  clientSecret?: string | null;
}

export async function saveGspCredentials(tenantId: string, input: SaveGspCredentialsInput) {
  return withTenant(tenantId, async (tx) => {
    const encrypted = encryptSecret(input.password);
    const encryptedClientSecret = input.clientSecret ? encryptSecret(input.clientSecret) : null;
    const existing = await tx.query.qkGspCredentials.findFirst({
      where: eq(qkGspCredentials.tenantId, tenantId),
    });
    if (existing) {
      const [updated] = await tx.update(qkGspCredentials)
        .set({
          provider: input.provider ?? existing.provider,
          mode: input.mode ?? existing.mode,
          irpUsername: input.irpUsername,
          encryptedPassword: encrypted,
          gstin: input.gstin,
          clientId: input.clientId ?? null,
          ...(encryptedClientSecret !== null ? { encryptedClientSecret } : {}),
          authToken: null,
          authTokenExpiresAt: null,
          updatedAt: new Date(),
        })
        .where(eq(qkGspCredentials.id, existing.id))
        .returning();
      return updated;
    }
    const [created] = await tx.insert(qkGspCredentials).values({
      tenantId,
      provider: input.provider ?? "nic",
      mode: input.mode ?? "sandbox",
      irpUsername: input.irpUsername,
      encryptedPassword: encrypted,
      gstin: input.gstin,
      clientId: input.clientId ?? null,
      ...(encryptedClientSecret !== null ? { encryptedClientSecret } : {}),
    }).returning();
    return created;
  });
}

export async function testGspCredentials(tenantId: string): Promise<{ passed: boolean; message: string }> {
  const mode = getMode();
  if (mode === "mock") {
    return { passed: true, message: "Mock mode: connection test always passes." };
  }
  // Real test would attempt an IRP auth call here.
  return { passed: false, message: "Live/sandbox credential test not yet implemented." };
}

export async function getGspCredentials(tenantId: string) {
  return withTenant(tenantId, async (tx) => {
    const row = await tx.query.qkGspCredentials.findFirst({
      where: eq(qkGspCredentials.tenantId, tenantId),
    });
    if (!row) return null;
    return {
      id: row.id,
      provider: row.provider,
      mode: row.mode,
      irpUsername: row.irpUsername,
      gstin: row.gstin,
      clientId: row.clientId ?? null,
      lastTestedAt: row.lastTestedAt ?? null,
      lastTestPassed: row.lastTestPassed ?? null,
      updatedAt: row.updatedAt,
    };
  });
}

