import type { ModuleManifest } from "@nimasu/types";
import { withTenant } from "@nimasu/qk-db";
import {
  qkInvoices,
  qkInvoiceItems,
  qkDeliveries,
  qkDispatches,
  qkDispatchDeliveries,
  qkDeliveryNotes,
  qkSalesOrders,
  qkSoItems,
  qkParties,
  qkItems,
  qkWarehouses,
  qkStockLedger,
  qkMovementReasons,
  qkCompanyProfile,
} from "@nimasu/qk-db";
import { and, eq, desc, asc, count, sql, sum, like as likeOp, inArray } from "drizzle-orm";

export const qkBillingManifest: ModuleManifest = {
  id: "qk-billing",
  name: "Quickito: Billing & Dispatch",
  version: "1.0.0",
  category: "vertical",
  dependsOn: ["qk-sales"],
  navItems: [
    { id: "invoices", label: "Invoices", href: "/dashboard/billing/invoices", icon: "file-text", requiredRole: "sales" },
    { id: "deliveries", label: "Deliveries", href: "/dashboard/billing/deliveries", icon: "truck", requiredRole: "store_keeper" },
    { id: "dispatches", label: "Dispatches", href: "/dashboard/billing/dispatches", icon: "package", requiredRole: "store_keeper" },
  ],
  settingsTabs: [],
  webhookEvents: [
    "qk.invoice.created",
    "qk.invoice.finalised",
    "qk.invoice.cancelled",
    "qk.dispatch.created",
    "qk.delivery.dispatched",
  ],
  dbTables: [
    "qk_invoices",
    "qk_invoice_items",
    "qk_deliveries",
    "qk_dispatches",
    "qk_delivery_notes",
  ],
};

// ── Shared helpers ────────────────────────────────────────────────────────────

function toNumeric(v: string | number | null | undefined, fallback = "0"): string {
  if (v === null || v === undefined || v === "") return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : fallback;
}

function toDate(v: string | Date | null | undefined): Date | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

async function nextDocNo(
  tx: { select: (...args: any[]) => any },
  tenantId: string,
  prefix: string,
  column: any,
  table: any,
): Promise<string> {
  const year = new Date().getFullYear();
  const full = `${prefix}-${year}-`;
  const rows = await tx
    .select({ no: column })
    .from(table)
    .where(and(eq(table.tenantId, tenantId), likeOp(column, `${full}%`)))
    .orderBy(desc(column))
    .limit(1);
  const last = rows[0]?.no as string | undefined;
  const seq = last ? Number(last.split("-")[2]) : 0;
  const next = (Number.isFinite(seq) ? seq : 0) + 1;
  return `${full}${String(next).padStart(3, "0")}`;
}

// ── GST computation ──────────────────────────────────────────────────────────
// CGST + SGST when both parties share the same state (intra-state).
// IGST only when the buyer state differs from seller state (inter-state).
// The caller passes `interState: true/false` which maps from party.stateCode vs company GSTIN state.

export interface InvoiceLineInput {
  description: string;
  hsn?: string | null;
  qty: string | number;
  uom?: string | null;
  rate: string | number;
  taxRate?: string | number;
  itemId?: string | null;
  soItemId?: string | null;
}

function computeInvoiceTotals(lines: InvoiceLineInput[], interState: boolean) {
  let subtotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let igstTotal = 0;

  const lineDetails = lines.map((it) => {
    const qty = Number(it.qty) || 0;
    const rate = Number(it.rate) || 0;
    const taxRate = Number(it.taxRate) || 0;
    const lineBase = round2(qty * rate);
    const taxAmt = round2(lineBase * (taxRate / 100));
    const cgst = interState ? 0 : round2(taxAmt / 2);
    const sgst = interState ? 0 : round2(taxAmt / 2);
    const igst = interState ? taxAmt : 0;
    subtotal += lineBase;
    cgstTotal += cgst;
    sgstTotal += sgst;
    igstTotal += igst;
    return { lineBase, cgst, sgst, igst, lineTotal: round2(lineBase + taxAmt) };
  });

  const taxTotal = round2(cgstTotal + sgstTotal + igstTotal);
  return {
    subtotal: round2(subtotal),
    cgstTotal: round2(cgstTotal),
    sgstTotal: round2(sgstTotal),
    igstTotal: round2(igstTotal),
    taxTotal,
    grandTotal: round2(subtotal + taxTotal),
    lineDetails,
  };
}

// ── Invoice queries ───────────────────────────────────────────────────────────

export interface InvoiceRow {
  id: string;
  invoiceNo: string;
  status: string;
  invoiceDate: Date | string;
  dueDate: Date | string | null;
  grandTotal: string;
  amountPaid: string;
  partyName: string | null;
  soNo: string | null;
}

export async function listInvoices(
  tenantId: string,
  opts?: { status?: string },
): Promise<InvoiceRow[]> {
  return withTenant(tenantId, async (tx) => {
    const where = [eq(qkInvoices.tenantId, tenantId)];
    if (opts?.status) where.push(eq(qkInvoices.status, opts.status as any));
    return tx
      .select({
        id: qkInvoices.id,
        invoiceNo: qkInvoices.invoiceNo,
        status: qkInvoices.status,
        invoiceDate: qkInvoices.invoiceDate,
        dueDate: qkInvoices.dueDate,
        grandTotal: qkInvoices.grandTotal,
        amountPaid: qkInvoices.amountPaid,
        partyName: qkParties.name,
        soNo: qkSalesOrders.soNo,
      })
      .from(qkInvoices)
      .leftJoin(qkParties, eq(qkParties.id, qkInvoices.partyId))
      .leftJoin(qkSalesOrders, eq(qkSalesOrders.id, qkInvoices.soId))
      .where(and(...where))
      .orderBy(desc(qkInvoices.createdAt));
  });
}

export async function getInvoice(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const invoice = await tx.query.qkInvoices.findFirst({
      where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, id)),
    });
    if (!invoice) return null;
    const [items, party, so] = await Promise.all([
      tx.query.qkInvoiceItems.findMany({
        where: eq(qkInvoiceItems.invoiceId, id),
        orderBy: asc(qkInvoiceItems.position),
      }),
      invoice.partyId
        ? tx.query.qkParties.findFirst({ where: eq(qkParties.id, invoice.partyId) })
        : Promise.resolve(null),
      invoice.soId
        ? tx.query.qkSalesOrders.findFirst({ where: eq(qkSalesOrders.id, invoice.soId) })
        : Promise.resolve(null),
    ]);
    return { invoice, items, party: party ?? null, so: so ?? null };
  });
}

// SOs eligible to invoice: confirmed/ready/dispatched (not already fully invoiced).
export interface BillableSoRow {
  id: string;
  soNo: string;
  partyId: string | null;
  partyName: string | null;
  grandTotal: string;
  invoicedTotal: string;
}

export async function listBillableSalesOrders(tenantId: string): Promise<BillableSoRow[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: qkSalesOrders.id,
        soNo: qkSalesOrders.soNo,
        partyId: qkSalesOrders.partyId,
        partyName: qkParties.name,
        grandTotal: qkSalesOrders.grandTotal,
        invoicedTotal: sql<string>`coalesce((
          select sum(grand_total)
          from ${qkInvoices}
          where ${qkInvoices.soId} = ${qkSalesOrders.id}
            and ${qkInvoices.status} != 'cancelled'
        ), 0)`,
      })
      .from(qkSalesOrders)
      .leftJoin(qkParties, eq(qkParties.id, qkSalesOrders.partyId))
      .where(and(
        eq(qkSalesOrders.tenantId, tenantId),
        sql`${qkSalesOrders.status} in ('confirmed','in_production','ready','dispatched')`,
      ))
      .orderBy(desc(qkSalesOrders.createdAt));
    return rows.map((r: any) => ({
      id: r.id,
      soNo: r.soNo,
      partyId: r.partyId ?? null,
      partyName: r.partyName ?? null,
      grandTotal: r.grandTotal,
      invoicedTotal: String(r.invoicedTotal),
    }));
  });
}

// ── Invoice mutations ─────────────────────────────────────────────────────────

export interface CreateInvoiceInput {
  soId?: string | null;
  partyId?: string | null;
  dueDate?: string | Date | null;
  interState?: boolean;
  terms?: string | null;
  notes?: string | null;
  items: InvoiceLineInput[];
}

export async function createInvoice(
  tenantId: string,
  createdBy: string,
  input: CreateInvoiceInput,
) {
  const lines = (input.items ?? []).filter((it) => it.description?.trim());
  if (lines.length === 0) throw new Error("At least one line item is required");
  return withTenant(tenantId, async (tx) => {
    const [invoiceNo, profile] = await Promise.all([
      nextDocNo(tx, tenantId, "INV", qkInvoices.invoiceNo, qkInvoices),
      input.terms ? Promise.resolve(null) : tx.query.qkCompanyProfile.findFirst({ where: eq(qkCompanyProfile.tenantId, tenantId) }),
    ]);
    const interState = input.interState ?? false;
    const totals = computeInvoiceTotals(lines, interState);

    const [invoice] = await tx
      .insert(qkInvoices)
      .values({
        tenantId,
        invoiceNo,
        soId: input.soId ?? null,
        partyId: input.partyId ?? null,
        dueDate: toDate(input.dueDate),
        subtotal: String(totals.subtotal),
        taxTotal: String(totals.taxTotal),
        cgstTotal: String(totals.cgstTotal),
        sgstTotal: String(totals.sgstTotal),
        igstTotal: String(totals.igstTotal),
        grandTotal: String(totals.grandTotal),
        terms: input.terms ?? profile?.defaultTerms ?? null,
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!invoice) throw new Error("Failed to create invoice");

    await tx.insert(qkInvoiceItems).values(
      lines.map((it, i) => {
        const d = totals.lineDetails[i]!;
        return {
          tenantId,
          invoiceId: invoice.id,
          soItemId: it.soItemId ?? null,
          description: it.description.trim(),
          hsn: it.hsn ?? null,
          qty: toNumeric(it.qty, "1"),
          uom: it.uom ?? null,
          rate: toNumeric(it.rate, "0"),
          taxRate: toNumeric(it.taxRate, "0"),
          cgst: String(d.cgst),
          sgst: String(d.sgst),
          igst: String(d.igst),
          lineTotal: String(d.lineTotal),
          position: i,
        };
      }),
    );

    return invoice;
  });
}

// Pre-fill invoice form from a sales order.
export async function prefillInvoiceFromSo(tenantId: string, soId: string) {
  return withTenant(tenantId, async (tx) => {
    const so = await tx.query.qkSalesOrders.findFirst({
      where: and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.id, soId)),
    });
    if (!so) throw new Error("Sales order not found");
    const items = await tx.query.qkSoItems.findMany({
      where: eq(qkSoItems.soId, soId),
      orderBy: asc(qkSoItems.position),
    });
    return { so, items };
  });
}

export type QkInvoiceStatus = "draft" | "finalised" | "cancelled";

const INVOICE_TRANSITIONS: Record<string, QkInvoiceStatus[]> = {
  draft: ["finalised", "cancelled"],
  finalised: ["cancelled"],
  cancelled: [],
};

export async function updateInvoiceStatus(
  tenantId: string,
  id: string,
  status: QkInvoiceStatus,
  cancelReason?: string | null,
) {
  return withTenant(tenantId, async (tx) => {
    const current = await tx.query.qkInvoices.findFirst({
      where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, id)),
    });
    if (!current) throw new Error("Invoice not found");
    const allowed = INVOICE_TRANSITIONS[current.status] ?? [];
    if (!allowed.includes(status)) {
      throw new Error(`Cannot transition invoice from ${current.status} to ${status}`);
    }
    const set: Record<string, unknown> = { status, updatedAt: new Date() };
    if (status === "cancelled") {
      set.cancelledAt = new Date();
      set.cancelReason = cancelReason ?? null;
    }
    const [updated] = await tx
      .update(qkInvoices)
      .set(set)
      .where(and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, id)))
      .returning();
    if (!updated) throw new Error("Invoice not found");
    return updated;
  });
}

// ── Delivery queries & mutations ──────────────────────────────────────────────

export interface DeliveryRow {
  id: string;
  deliveryNo: string;
  status: string;
  deliveryDate: Date | string;
  partyName: string | null;
  soNo: string | null;
  invoiceNo: string | null;
}

export async function listDeliveries(tenantId: string): Promise<DeliveryRow[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: qkDeliveries.id,
        deliveryNo: qkDeliveries.deliveryNo,
        status: qkDeliveries.status,
        deliveryDate: qkDeliveries.deliveryDate,
        partyName: qkParties.name,
        soNo: qkSalesOrders.soNo,
        invoiceNo: qkInvoices.invoiceNo,
      })
      .from(qkDeliveries)
      .leftJoin(qkParties, eq(qkParties.id, qkDeliveries.partyId))
      .leftJoin(qkSalesOrders, eq(qkSalesOrders.id, qkDeliveries.soId))
      .leftJoin(qkInvoices, eq(qkInvoices.id, qkDeliveries.invoiceId))
      .where(eq(qkDeliveries.tenantId, tenantId))
      .orderBy(desc(qkDeliveries.createdAt));
  });
}

export interface CreateDeliveryInput {
  soId?: string | null;
  invoiceId?: string | null;
  partyId?: string | null;
  deliveryDate?: string | Date | null;
  expectedDeliveryAt?: string | Date | null;
  deliveryAddress?: string | null;
  notes?: string | null;
}

export async function createDelivery(
  tenantId: string,
  createdBy: string,
  input: CreateDeliveryInput,
) {
  return withTenant(tenantId, async (tx) => {
    const deliveryNo = await nextDocNo(tx, tenantId, "DEL", qkDeliveries.deliveryNo, qkDeliveries);
    const [delivery] = await tx
      .insert(qkDeliveries)
      .values({
        tenantId,
        deliveryNo,
        soId: input.soId ?? null,
        invoiceId: input.invoiceId ?? null,
        partyId: input.partyId ?? null,
        deliveryDate: toDate(input.deliveryDate) ?? new Date(),
        expectedDeliveryAt: toDate(input.expectedDeliveryAt),
        deliveryAddress: input.deliveryAddress ?? null,
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!delivery) throw new Error("Failed to create delivery");
    return delivery;
  });
}

export type QkDeliveryStatus = "pending" | "dispatched" | "delivered" | "cancelled";

export async function getDelivery(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const delivery = await tx.query.qkDeliveries.findFirst({
      where: and(eq(qkDeliveries.tenantId, tenantId), eq(qkDeliveries.id, id)),
    });
    if (!delivery) return null;
    const [party, so, invoice, directDispatches, joinedLinks] = await Promise.all([
      delivery.partyId
        ? tx.query.qkParties.findFirst({ where: eq(qkParties.id, delivery.partyId) })
        : Promise.resolve(null),
      delivery.soId
        ? tx.query.qkSalesOrders.findFirst({ where: eq(qkSalesOrders.id, delivery.soId) })
        : Promise.resolve(null),
      delivery.invoiceId
        ? tx.query.qkInvoices.findFirst({ where: eq(qkInvoices.id, delivery.invoiceId) })
        : Promise.resolve(null),
      tx.query.qkDispatches.findMany({
        where: and(eq(qkDispatches.tenantId, tenantId), eq(qkDispatches.deliveryId, id)),
        orderBy: desc(qkDispatches.dispatchedAt),
      }),
      tx
        .select({ dispatchId: qkDispatchDeliveries.dispatchId })
        .from(qkDispatchDeliveries)
        .where(and(eq(qkDispatchDeliveries.tenantId, tenantId), eq(qkDispatchDeliveries.deliveryId, id))),
    ]);
    const extraIds = joinedLinks
      .map((l: { dispatchId: string }) => l.dispatchId)
      .filter((did: string) => !directDispatches.some((d: { id: string }) => d.id === did));
    const extraDispatches = extraIds.length
      ? await tx.query.qkDispatches.findMany({
          where: and(eq(qkDispatches.tenantId, tenantId), inArray(qkDispatches.id, extraIds)),
          orderBy: desc(qkDispatches.dispatchedAt),
        })
      : [];
    const dispatches = [...directDispatches, ...extraDispatches];
    return { delivery, party: party ?? null, so: so ?? null, invoice: invoice ?? null, dispatches };
  });
}

export async function updateDelivery(
  tenantId: string,
  id: string,
  input: {
    status?: QkDeliveryStatus;
    deliveryDate?: string | Date | null;
    expectedDeliveryAt?: string | Date | null;
    deliveryAddress?: string | null;
    notes?: string | null;
  },
) {
  return withTenant(tenantId, async (tx) => {
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (input.status !== undefined) set.status = input.status;
    if (input.deliveryDate !== undefined) set.deliveryDate = toDate(input.deliveryDate) ?? new Date();
    if (input.expectedDeliveryAt !== undefined) set.expectedDeliveryAt = toDate(input.expectedDeliveryAt);
    if (input.deliveryAddress !== undefined) set.deliveryAddress = input.deliveryAddress?.trim() || null;
    if (input.notes !== undefined) set.notes = input.notes?.trim() || null;

    const [updated] = await tx
      .update(qkDeliveries)
      .set(set)
      .where(and(eq(qkDeliveries.tenantId, tenantId), eq(qkDeliveries.id, id)))
      .returning();
    if (!updated) throw new Error("Delivery not found");
    if (input.status === "dispatched" || input.status === "delivered") {
      await deductWarehouseStockForDelivery(tx, tenantId, id, updated.createdBy ?? null);
    }
    return updated;
  });
}

async function deductWarehouseStockForDelivery(
  tx: Parameters<Parameters<typeof withTenant>[1]>[0],
  tenantId: string,
  deliveryId: string,
  createdBy: string | null,
  warehouseId?: string | null,
) {
  const existingLedger = await tx
    .select({ id: qkStockLedger.id })
    .from(qkStockLedger)
    .where(
      and(
        eq(qkStockLedger.tenantId, tenantId),
        eq(qkStockLedger.referenceType, "delivery"),
        eq(qkStockLedger.referenceId, deliveryId),
      )
    )
    .limit(1);
  if (existingLedger.length > 0) return;

  const delivery = await tx.query.qkDeliveries.findFirst({
    where: and(eq(qkDeliveries.tenantId, tenantId), eq(qkDeliveries.id, deliveryId)),
  });
  if (!delivery) return;

  let targetWarehouseId = warehouseId ?? null;
  if (!targetWarehouseId) {
    const wh = await tx.query.qkWarehouses.findFirst({
      where: eq(qkWarehouses.tenantId, tenantId),
      orderBy: [desc(qkWarehouses.isDefault), asc(qkWarehouses.name)],
    });
    targetWarehouseId = wh?.id ?? null;
  }
  if (!targetWarehouseId) return;

  let issueReason = await tx.query.qkMovementReasons.findFirst({
    where: and(eq(qkMovementReasons.tenantId, tenantId), eq(qkMovementReasons.code, "ISSUE")),
  });
  if (!issueReason) {
    const [created] = await tx
      .insert(qkMovementReasons)
      .values({ tenantId, code: "ISSUE", description: "Stock issued", movementType: "out" })
      .onConflictDoNothing()
      .returning();
    issueReason =
      created ??
      (await tx.query.qkMovementReasons.findFirst({
        where: and(eq(qkMovementReasons.tenantId, tenantId), eq(qkMovementReasons.code, "ISSUE")),
      }));
  }

  let lines: { itemId: string | null; description: string; qty: string }[] = [];
  if (delivery.invoiceId) {
    const invLines = await tx
      .select({
        description: qkInvoiceItems.description,
        qty: qkInvoiceItems.qty,
        soItemId: qkInvoiceItems.soItemId,
      })
      .from(qkInvoiceItems)
      .where(eq(qkInvoiceItems.invoiceId, delivery.invoiceId));
    const soItemIds = invLines.map((l: { soItemId: string | null }) => l.soItemId).filter(Boolean) as string[];
    const soItemsMap = new Map<string, string | null>();
    if (soItemIds.length > 0) {
      const soRows = await tx
        .select({ id: qkSoItems.id, itemId: qkSoItems.itemId })
        .from(qkSoItems)
        .where(inArray(qkSoItems.id, soItemIds));
      for (const r of soRows as { id: string; itemId: string | null }[]) {
        soItemsMap.set(r.id, r.itemId);
      }
    }
    lines = invLines.map((l: { description: string; qty: string; soItemId: string | null }) => ({
      itemId: l.soItemId ? (soItemsMap.get(l.soItemId) ?? null) : null,
      description: l.description,
      qty: l.qty,
    }));
  } else if (delivery.soId) {
    const soLines = await tx
      .select({ itemId: qkSoItems.itemId, description: qkSoItems.description, qty: qkSoItems.qty })
      .from(qkSoItems)
      .where(eq(qkSoItems.soId, delivery.soId));
    lines = soLines;
  }
  if (lines.length === 0) return;

  const catalog = await tx
    .select({ id: qkItems.id, code: qkItems.code, name: qkItems.name })
    .from(qkItems)
    .where(eq(qkItems.tenantId, tenantId));
  const byCode = new Map(catalog.map((c: { id: string; code: string; name: string }) => [c.code.trim().toUpperCase(), c.id]));
  const byName = new Map(catalog.map((c: { id: string; code: string; name: string }) => [c.name.trim().toLowerCase(), c.id]));

  const ledgerRows: {
    tenantId: string;
    itemId: string;
    warehouseId: string;
    movementType: "out";
    reasonId: string | null;
    quantityChange: string;
    referenceType: string;
    referenceId: string;
    note: string;
    createdBy: string | null;
  }[] = [];

  for (const line of lines) {
    const qtyNum = Number(line.qty);
    if (!Number.isFinite(qtyNum) || qtyNum <= 0) continue;
    let resolvedItemId = line.itemId;
    if (!resolvedItemId) {
      const codeMatch = line.description.match(/\(([^)]+)\)\s*$/);
      if (codeMatch?.[1]) {
        resolvedItemId = byCode.get(codeMatch[1].trim().toUpperCase()) ?? null;
      }
      if (!resolvedItemId) {
        resolvedItemId = byName.get(line.description.trim().toLowerCase()) ?? null;
      }
    }
    if (!resolvedItemId) continue;

    ledgerRows.push({
      tenantId,
      itemId: resolvedItemId,
      warehouseId: targetWarehouseId,
      movementType: "out",
      reasonId: issueReason?.id ?? null,
      quantityChange: String(-Math.abs(qtyNum)),
      referenceType: "delivery",
      referenceId: deliveryId,
      note: `Dispatched via ${delivery.deliveryNo}`,
      createdBy: createdBy ?? delivery.createdBy ?? null,
    });
  }

  if (ledgerRows.length > 0) {
    await tx.insert(qkStockLedger).values(ledgerRows);
  }
}

export async function updateDeliveryStatus(
  tenantId: string,
  id: string,
  status: QkDeliveryStatus,
) {
  return updateDelivery(tenantId, id, { status });
}

// ── Dispatch queries & mutations ──────────────────────────────────────────────

export interface DispatchRow {
  id: string;
  dispatchNo: string;
  vehicleNo: string | null;
  lrNo: string | null;
  transporterName: string | null;
  dispatchedAt: Date | string;
  estimatedArrivalAt: Date | string | null;
  actualArrivalAt: Date | string | null;
  deliveryNo: string | null;
}

export async function listDispatches(tenantId: string): Promise<DispatchRow[]> {
  return withTenant(tenantId, async (tx) => {
    const [rows, links] = await Promise.all([
      tx
        .select({
          id: qkDispatches.id,
          dispatchNo: qkDispatches.dispatchNo,
          vehicleNo: qkDispatches.vehicleNo,
          lrNo: qkDispatches.lrNo,
          transporterName: qkDispatches.transporterName,
          dispatchedAt: qkDispatches.dispatchedAt,
          estimatedArrivalAt: qkDispatches.estimatedArrivalAt,
          actualArrivalAt: qkDispatches.actualArrivalAt,
          deliveryNo: qkDeliveries.deliveryNo,
        })
        .from(qkDispatches)
        .leftJoin(qkDeliveries, eq(qkDeliveries.id, qkDispatches.deliveryId))
        .where(eq(qkDispatches.tenantId, tenantId))
        .orderBy(desc(qkDispatches.dispatchedAt)),
      tx
        .select({
          dispatchId: qkDispatchDeliveries.dispatchId,
          deliveryNo: qkDeliveries.deliveryNo,
        })
        .from(qkDispatchDeliveries)
        .innerJoin(qkDeliveries, eq(qkDeliveries.id, qkDispatchDeliveries.deliveryId))
        .where(eq(qkDispatchDeliveries.tenantId, tenantId)),
    ]);

    const byDispatch = new Map<string, string[]>();
    for (const l of links as { dispatchId: string; deliveryNo: string }[]) {
      const list = byDispatch.get(l.dispatchId) ?? [];
      if (!list.includes(l.deliveryNo)) list.push(l.deliveryNo);
      byDispatch.set(l.dispatchId, list);
    }

    return (rows as DispatchRow[]).map((r) => {
      const multi = byDispatch.get(r.id);
      if (multi && multi.length > 0) {
        return { ...r, deliveryNo: multi.join(", ") };
      }
      return r;
    });
  });
}

export interface CreateDispatchInput {
  deliveryId?: string | null;
  deliveryIds?: string[];
  vehicleNo?: string | null;
  lrNo?: string | null;
  transporterName?: string | null;
  dispatchedAt?: string | Date | null;
  estimatedArrivalAt?: string | Date | null;
  notes?: string | null;
  warehouseId?: string | null;
}

export async function createDispatch(
  tenantId: string,
  createdBy: string,
  input: CreateDispatchInput,
) {
  const deliveryIds = Array.from(
    new Set([
      ...(input.deliveryIds ?? []),
      ...(input.deliveryId ? [input.deliveryId] : []),
    ].filter(Boolean))
  );

  return withTenant(tenantId, async (tx) => {
    const dispatchNo = await nextDocNo(tx, tenantId, "DSP", qkDispatches.dispatchNo, qkDispatches);
    const [dispatch] = await tx
      .insert(qkDispatches)
      .values({
        tenantId,
        dispatchNo,
        deliveryId: deliveryIds[0] ?? null,
        vehicleNo: input.vehicleNo ?? null,
        lrNo: input.lrNo ?? null,
        transporterName: input.transporterName ?? null,
        dispatchedAt: toDate(input.dispatchedAt) ?? new Date(),
        estimatedArrivalAt: toDate(input.estimatedArrivalAt),
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!dispatch) throw new Error("Failed to create dispatch");

    if (deliveryIds.length > 0) {
      await tx
        .insert(qkDispatchDeliveries)
        .values(
          deliveryIds.map((deliveryId) => ({
            tenantId,
            dispatchId: dispatch.id,
            deliveryId,
          }))
        )
        .onConflictDoNothing();

      await tx
        .update(qkDeliveries)
        .set({ status: "dispatched", updatedAt: new Date() })
        .where(and(eq(qkDeliveries.tenantId, tenantId), inArray(qkDeliveries.id, deliveryIds)));

      for (const deliveryId of deliveryIds) {
        await deductWarehouseStockForDelivery(tx, tenantId, deliveryId, createdBy, input.warehouseId);
      }
    }

    return dispatch;
  });
}

export async function getDispatch(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const dispatch = await tx.query.qkDispatches.findFirst({
      where: and(eq(qkDispatches.tenantId, tenantId), eq(qkDispatches.id, id)),
    });
    if (!dispatch) return null;

    const joined = await tx
      .select({
        id: qkDeliveries.id,
        deliveryNo: qkDeliveries.deliveryNo,
        status: qkDeliveries.status,
        partyId: qkDeliveries.partyId,
        partyName: qkParties.name,
      })
      .from(qkDispatchDeliveries)
      .innerJoin(qkDeliveries, eq(qkDeliveries.id, qkDispatchDeliveries.deliveryId))
      .leftJoin(qkParties, eq(qkParties.id, qkDeliveries.partyId))
      .where(and(eq(qkDispatchDeliveries.tenantId, tenantId), eq(qkDispatchDeliveries.dispatchId, id)));

    let deliveries = joined as { id: string; deliveryNo: string; status: string; partyId: string | null; partyName: string | null }[];
    if (deliveries.length === 0 && dispatch.deliveryId) {
      const legacy = await tx
        .select({
          id: qkDeliveries.id,
          deliveryNo: qkDeliveries.deliveryNo,
          status: qkDeliveries.status,
          partyId: qkDeliveries.partyId,
          partyName: qkParties.name,
        })
        .from(qkDeliveries)
        .leftJoin(qkParties, eq(qkParties.id, qkDeliveries.partyId))
        .where(eq(qkDeliveries.id, dispatch.deliveryId));
      deliveries = legacy;
    }

    const partyName = Array.from(new Set(deliveries.map((d) => d.partyName).filter(Boolean))).join(", ");
    return {
      dispatch,
      deliveries,
      delivery: deliveries[0] ?? null,
      party: partyName ? { name: partyName } : null,
    };
  });
}

export async function updateDispatch(
  tenantId: string,
  id: string,
  input: {
    deliveryIds?: string[];
    vehicleNo?: string | null;
    lrNo?: string | null;
    transporterName?: string | null;
    estimatedArrivalAt?: string | Date | null;
    actualArrivalAt?: string | Date | null;
    notes?: string | null;
  },
) {
  return withTenant(tenantId, async (tx) => {
    const set: Record<string, unknown> = { updatedAt: new Date() };
    if (input.vehicleNo !== undefined) set.vehicleNo = input.vehicleNo?.trim() || null;
    if (input.lrNo !== undefined) set.lrNo = input.lrNo?.trim() || null;
    if (input.transporterName !== undefined) set.transporterName = input.transporterName?.trim() || null;
    if (input.estimatedArrivalAt !== undefined) set.estimatedArrivalAt = toDate(input.estimatedArrivalAt);
    if (input.actualArrivalAt !== undefined) set.actualArrivalAt = toDate(input.actualArrivalAt);
    if (input.notes !== undefined) set.notes = input.notes?.trim() || null;
    if (input.deliveryIds !== undefined) {
      set.deliveryId = input.deliveryIds[0] ?? null;
    }

    const [updated] = await tx
      .update(qkDispatches)
      .set(set)
      .where(and(eq(qkDispatches.tenantId, tenantId), eq(qkDispatches.id, id)))
      .returning();
    if (!updated) throw new Error("Dispatch not found");

    if (input.deliveryIds !== undefined) {
      const uniqueIds = Array.from(new Set(input.deliveryIds.filter(Boolean)));
      await tx
        .delete(qkDispatchDeliveries)
        .where(and(eq(qkDispatchDeliveries.tenantId, tenantId), eq(qkDispatchDeliveries.dispatchId, id)));
      if (uniqueIds.length > 0) {
        await tx
          .insert(qkDispatchDeliveries)
          .values(uniqueIds.map((deliveryId) => ({ tenantId, dispatchId: id, deliveryId })))
          .onConflictDoNothing();
        if (!updated.actualArrivalAt) {
          await tx
            .update(qkDeliveries)
            .set({ status: "dispatched", updatedAt: new Date() })
            .where(and(eq(qkDeliveries.tenantId, tenantId), inArray(qkDeliveries.id, uniqueIds)));
        }
      }
    }

    if (input.actualArrivalAt) {
      const linked = await tx
        .select({ deliveryId: qkDispatchDeliveries.deliveryId })
        .from(qkDispatchDeliveries)
        .where(and(eq(qkDispatchDeliveries.tenantId, tenantId), eq(qkDispatchDeliveries.dispatchId, id)));
      const allDeliveryIds = Array.from(
        new Set([
          ...linked.map((l: { deliveryId: string }) => l.deliveryId),
          ...(updated.deliveryId ? [updated.deliveryId] : []),
        ].filter(Boolean))
      );
      if (allDeliveryIds.length > 0) {
        await tx
          .update(qkDeliveries)
          .set({ status: "delivered", updatedAt: new Date() })
          .where(and(eq(qkDeliveries.tenantId, tenantId), inArray(qkDeliveries.id, allDeliveryIds)));
      }
    }

    return updated;
  });
}

// ── Delivery notes ────────────────────────────────────────────────────────────

export async function createDeliveryNote(
  tenantId: string,
  createdBy: string,
  opts: { dispatchId?: string | null; deliveryId?: string | null; invoiceId?: string | null; notes?: string | null },
) {
  return withTenant(tenantId, async (tx) => {
    const dnNo = await nextDocNo(tx, tenantId, "DN", qkDeliveryNotes.dnNo, qkDeliveryNotes);
    const [dn] = await tx
      .insert(qkDeliveryNotes)
      .values({
        tenantId,
        dnNo,
        dispatchId: opts.dispatchId ?? null,
        deliveryId: opts.deliveryId ?? null,
        invoiceId: opts.invoiceId ?? null,
        notes: opts.notes ?? null,
        createdBy,
      })
      .returning();
    if (!dn) throw new Error("Failed to create delivery note");
    return dn;
  });
}

// ── Embedded analytics ────────────────────────────────────────────────────────

export interface QkBillingMetrics {
  invoicedValue: number;
  outstandingValue: number;
  draftCount: number;
  finalisedCount: number;
  dispatchCount: number;
  topBilledCustomers: { name: string; value: number }[];
}

export async function getBillingMetrics(tenantId: string): Promise<QkBillingMetrics> {
  return withTenant(tenantId, async (tx) => {
    const [invoiceRows, dispatchCount] = await Promise.all([
      tx
        .select({
          status: qkInvoices.status,
          grandTotal: qkInvoices.grandTotal,
          amountPaid: qkInvoices.amountPaid,
          partyName: qkParties.name,
        })
        .from(qkInvoices)
        .leftJoin(qkParties, eq(qkParties.id, qkInvoices.partyId))
        .where(eq(qkInvoices.tenantId, tenantId)),
      tx.select({ value: count() }).from(qkDispatches).where(eq(qkDispatches.tenantId, tenantId)),
    ]);

    let invoicedValue = 0;
    let outstandingValue = 0;
    let draftCount = 0;
    let finalisedCount = 0;
    const customerValue = new Map<string, number>();

    for (const r of invoiceRows as any[]) {
      if (r.status === "cancelled") continue;
      const v = Number(r.grandTotal) || 0;
      const paid = Number(r.amountPaid) || 0;
      if (r.status === "draft") draftCount += 1;
      if (r.status === "finalised") {
        finalisedCount += 1;
        invoicedValue += v;
        outstandingValue += Math.max(0, v - paid);
      }
      const name = r.partyName ?? "—";
      customerValue.set(name, (customerValue.get(name) ?? 0) + v);
    }

    const topBilledCustomers = Array.from(customerValue.entries())
      .map(([name, value]) => ({ name, value: round2(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    return {
      invoicedValue: round2(invoicedValue),
      outstandingValue: round2(outstandingValue),
      draftCount,
      finalisedCount,
      dispatchCount: dispatchCount[0]?.value ?? 0,
      topBilledCustomers,
    };
  });
}


/** Create whatever a sales order's status calls for. Safe to run repeatedly. */
export async function syncSalesOrderDocs(tenantId: string, userId: string, soId: string) {
  const { so, items } = await prefillInvoiceFromSo(tenantId, soId);
  const status = String(so.status);
  if (status === "draft" || status === "cancelled") return;
  const invoiced = await withTenant(tenantId, (tx) => tx.query.qkInvoices.findMany({ where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.soId, soId)) }));
  let invoice: { id: string } | undefined = invoiced.find((i: { status: string }) => i.status !== "cancelled");
  invoice ??= await createInvoice(tenantId, userId, { soId, partyId: so.partyId, items: items.map((i: any) => ({ soItemId: i.id, description: i.description, hsn: i.hsn, qty: i.qty, uom: i.uom, rate: i.rate, taxRate: i.taxRate })) });
  if (status === "confirmed" || status === "in_production") return;
  let delivery: { id: string } | undefined = await withTenant(tenantId, (tx) => tx.query.qkDeliveries.findFirst({ where: and(eq(qkDeliveries.tenantId, tenantId), eq(qkDeliveries.soId, soId)) }));
  delivery ??= await createDelivery(tenantId, userId, { soId, invoiceId: invoice!.id, partyId: so.partyId });
  if (status === "ready") return;
  const deliveryId = delivery!.id;
  const sent = await withTenant(tenantId, (tx) => tx.query.qkDispatches.findFirst({ where: and(eq(qkDispatches.tenantId, tenantId), eq(qkDispatches.deliveryId, deliveryId)) }));
  if (!sent) await createDispatch(tenantId, userId, { deliveryId });
}

/** Order lines with the quantity not yet on a live invoice. */
export async function uninvoicedSoLines(tenantId: string, soId: string) {
  const { so, items } = await prefillInvoiceFromSo(tenantId, soId);
  const used = await withTenant(tenantId, async (tx) => {
    const invoices = await tx.query.qkInvoices.findMany({ where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.soId, soId)) });
    const sums = new Map<string, number>();
    for (const inv of invoices.filter((x: any) => x.status !== "cancelled")) {
      for (const l of await tx.query.qkInvoiceItems.findMany({ where: eq(qkInvoiceItems.invoiceId, inv.id) })) {
        if (l.soItemId) sums.set(l.soItemId, (sums.get(l.soItemId) ?? 0) + Number(l.qty));
      }
    }
    return sums;
  });
  return { so, lines: items.map((i: any) => ({ ...i, left: Number(i.qty) - (used.get(i.id) ?? 0) })).filter((i: any) => i.left > 0) };
}

export async function setInvoiceHeader(tenantId: string, id: string, invoiceDate: string, meta: Record<string, string>) {
  await withTenant(tenantId, (tx) => tx.update(qkInvoices).set({ ...(invoiceDate ? { invoiceDate: new Date(invoiceDate) } : {}), meta }).where(and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, id))));
}

export async function getInvoiceRef(tenantId: string, id: string) {
  const invoice = await withTenant(tenantId, (tx) => tx.query.qkInvoices.findFirst({ where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, id)) }));
  if (!invoice) throw new Error("Invoice not found");
  return { soId: invoice.soId, partyId: invoice.partyId };
}

export async function replaceInvoiceLines(
  tenantId: string,
  id: string,
  input: InvoiceLineInput[],
) {
  const lines = (input ?? []).filter((it) => it.description?.trim());
  if (lines.length === 0) throw new Error("At least one line item is required");
  return withTenant(tenantId, async (tx) => {
    const invoice = await tx.query.qkInvoices.findFirst({
      where: and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, id)),
    });
    if (!invoice) throw new Error("Invoice not found");
    if (invoice.status !== "draft") {
      throw new Error("Only draft invoices can be edited");
    }

    const interState = Number(invoice.igstTotal) > 0;
    const totals = computeInvoiceTotals(lines, interState);

    await tx.delete(qkInvoiceItems).where(eq(qkInvoiceItems.invoiceId, id));
    await tx.insert(qkInvoiceItems).values(
      lines.map((it, i) => {
        const d = totals.lineDetails[i]!;
        return {
          tenantId,
          invoiceId: id,
          soItemId: it.soItemId ?? null,
          description: it.description.trim(),
          hsn: it.hsn ?? null,
          qty: toNumeric(it.qty, "1"),
          uom: it.uom ?? null,
          rate: toNumeric(it.rate, "0"),
          taxRate: toNumeric(it.taxRate, "0"),
          cgst: String(d.cgst),
          sgst: String(d.sgst),
          igst: String(d.igst),
          lineTotal: String(d.lineTotal),
          position: i,
        };
      }),
    );

    const [updated] = await tx
      .update(qkInvoices)
      .set({
        subtotal: String(totals.subtotal),
        taxTotal: String(totals.taxTotal),
        cgstTotal: String(totals.cgstTotal),
        sgstTotal: String(totals.sgstTotal),
        igstTotal: String(totals.igstTotal),
        grandTotal: String(totals.grandTotal),
        updatedAt: new Date(),
      })
      .where(and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, id)))
      .returning();
    return updated;
  });
}
