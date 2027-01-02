"use server";
import { can } from "@nimasu/qk-shared";
import { withTenant, qkQuotations, qkSalesOrders, qkInvoices } from "@nimasu/qk-db";
import { and, eq } from "drizzle-orm";
import { addCustomer, createQuotation, getEnquiry, getQuotation, setQuotationHeader } from "@nimasu/qk-enquiry";
import { createSalesOrder, replaceSalesOrderLines, setSalesOrderHeader, type EditLine } from "@nimasu/qk-sales";
import { createInvoice, createDelivery, createDispatch, getInvoice, getInvoiceRef, setInvoiceHeader, uninvoicedSoLines } from "@nimasu/qk-billing";
import { requireTenantContext } from "./tenant";
import { requireSession } from "./session";

async function context(permission: Parameters<typeof can>[1]) {
  const [tenant, { qkUser }] = await Promise.all([requireTenantContext(), requireSession()]);
  if (!can(qkUser, permission)) throw new Error("Forbidden");
  return { tenantId: tenant.id, userId: qkUser.id };
}

export async function sourceLines(kind: "quote" | "so", id: string) {
  const details = await sourceDetails(kind, id);
  return details.lines;
}

export async function sourceDetails(kind: "quote" | "so", id: string) {
  const { tenantId } = await context(kind === "quote" ? "qk:enquiry:read" : "qk:quotation:read");
  if (kind === "quote") {
    const data = await getEnquiry(tenantId, id);
    if (!data) return { partyId: "", owner: "", notes: "", terms: "", due: "", discountPct: "0", lines: [] };
    const meta = (data.enquiry.meta ?? {}) as Record<string, string>;
    return {
      partyId: data.enquiry.partyId ?? "",
      owner: meta.owner ?? "",
      notes: data.enquiry.details ?? "",
      terms: "",
      due: data.enquiry.nextFollowUpAt
        ? new Date(data.enquiry.nextFollowUpAt).toISOString().slice(0, 10)
        : "",
      discountPct: "0",
      lines: ((data.items ?? []) as any[]).map((i) => ({
        description: String(i.description ?? ""),
        qty: String(i.qty ?? "1"),
        uom: String(i.uom ?? "pcs"),
        rate: String(i.meta?.targetPrice ?? i.rate ?? "0"),
        taxRate: String(i.taxRate ?? "18"),
      })),
    };
  }
  const data = await getQuotation(tenantId, id);
  if (!data) return { partyId: "", owner: "", notes: "", terms: "", due: "", discountPct: "0", lines: [] };
  const meta = (data.quotation.meta ?? {}) as Record<string, string>;
  return {
    partyId: data.quotation.partyId ?? "",
    owner: meta.owner ?? "",
    notes: data.quotation.notes ?? "",
    terms: data.quotation.terms ?? "",
    due: data.quotation.validTill
      ? new Date(data.quotation.validTill).toISOString().slice(0, 10)
      : "",
    discountPct: meta.discountPct ?? "0",
    lines: ((data.items ?? []) as any[]).map((i) => ({
      description: String(i.description ?? ""),
      qty: String(i.qty ?? "1"),
      uom: String(i.uom ?? "pcs"),
      rate: String(i.rate ?? "0"),
      taxRate: String(i.taxRate ?? "18"),
    })),
  };
}

export async function deliverySourcePreview(invoiceId: string) {
  const { tenantId } = await context("qk:dispatch:read");
  const data = await getInvoice(tenantId, invoiceId);
  if (!data) return null;
  const party = data.party as { name?: string; billingAddress?: string; shippingAddress?: string } | null;
  const so = data.so as { soNo?: string } | null;
  return {
    partyName: party?.name ?? "—",
    soNo: so?.soNo ?? null,
    address: party?.shippingAddress ?? party?.billingAddress ?? "",
    items: ((data.items ?? []) as any[]).map((i) => ({
      description: String(i.description ?? ""),
      qty: String(i.qty ?? "1"),
      uom: String(i.uom ?? "pcs"),
    })),
  };
}

export async function createDoc(kind: "quote" | "so", h: Record<string, string>, input: EditLine[], discount: number): Promise<{ id?: string; error?: string }> {
  try {
    const { tenantId, userId } = await context(kind === "quote" ? "qk:quotation:create" : "qk:sales-order:create");
    if (!(discount >= 0 && discount <= 100)) throw new Error("Discount must be 0 to 100");
    const lines = input.filter((l) => l.description.trim());
    if (!lines.length || lines.some((l) => !(Number(l.qty) > 0) || !(Number(l.rate) >= 0))) throw new Error("Check item description, quantity and rate");
    const net = lines.map((l) => ({ ...l, rate: (Math.round(Number(l.rate) * (100 - discount)) / 100).toFixed(2) }));
    const meta = { owner: h["owner"] ?? "", poNumber: h["poNumber"] ?? "", discountPct: String(discount) };
    const common = { partyId: h["partyId"] || null, notes: h["notes"] || null, terms: h["terms"] || null };
    if (kind === "quote") {
      const q = await createQuotation(tenantId, userId, { ...common, enquiryId: h["sourceId"] || null, validTill: h["due"] || null, items: net });
      try {
        await setQuotationHeader(tenantId, q!.id, h["date"] ?? "", meta);
      } catch (headerErr) {
        await withTenant(tenantId, (tx) => tx.delete(qkQuotations).where(and(eq(qkQuotations.tenantId, tenantId), eq(qkQuotations.id, q!.id)))).catch(() => {});
        throw headerErr;
      }
      return { id: q!.id };
    }
    const so = await createSalesOrder(tenantId, userId, { ...common, expectedDispatchAt: h["due"] || null, items: net });
    try {
      await replaceSalesOrderLines(tenantId, so!.id, lines.map((l) => ({ ...l, discountPct: String(discount) })));
      await setSalesOrderHeader(tenantId, so!.id, h["date"] ?? "", h["sourceId"] || null, meta);
    } catch (soErr) {
      await withTenant(tenantId, (tx) => tx.delete(qkSalesOrders).where(and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.id, so!.id)))).catch(() => {});
      throw soErr;
    }
    return { id: so!.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create" };
  }
}

export async function billableLines(soId: string) {
  const { tenantId } = await context("qk:invoice:create");
  const { so, lines } = await uninvoicedSoLines(tenantId, soId);
  return { partyId: String(so.partyId ?? ""), lines: lines.map((i: any) => ({ soItemId: String(i.id), description: String(i.description), qty: String(i.left), uom: String(i.uom ?? ""), rate: String(i.rate), taxRate: String(i.taxRate) })) };
}

export async function createTaxInvoice(h: Record<string, string>, input: (EditLine & { soItemId?: string })[], discount: number): Promise<{ id?: string; error?: string }> {
  try {
    const { tenantId, userId } = await context("qk:invoice:create");
    if (!(discount >= 0 && discount <= 100)) throw new Error("Discount must be 0 to 100");
    const lines = input.filter((l) => l.description.trim());
    if (!lines.length || lines.some((l) => !(Number(l.qty) > 0) || !(Number(l.rate) >= 0))) throw new Error("Check item description, quantity and rate");
    const soId = h["sourceId"] || null;
    let partyId = h["partyId"] || null;
    if (soId) {
      const open = await uninvoicedSoLines(tenantId, soId);
      partyId = open.so.partyId ?? partyId;
      for (const l of lines.filter((x) => x.soItemId)) {
        const left = open.lines.find((x: any) => x.id === l.soItemId)?.left ?? 0;
        const asked = lines.filter((x) => x.soItemId === l.soItemId).reduce((s, x) => s + Number(x.qty), 0);
        if (asked > left) throw new Error(`Only ${left} of "${l.description}" is left to invoice`);
      }
    }
    const invoice = await createInvoice(tenantId, userId, {
      soId, partyId, dueDate: h["due"] || null, notes: h["notes"] || null,
      terms: h["terms"] || null,
      interState: h["supply"] !== h["seller"],
      items: lines.map((l) => ({ ...l, soItemId: l.soItemId ?? null, rate: (Math.round(Number(l.rate) * (100 - discount)) / 100).toFixed(2) })),
    });
    try {
      await setInvoiceHeader(tenantId, invoice.id, h["date"] ?? "", { owner: h["owner"] ?? "", placeOfSupply: h["supply"] ?? "", discountPct: String(discount) });
    } catch (invErr) {
      await withTenant(tenantId, (tx) => tx.delete(qkInvoices).where(and(eq(qkInvoices.tenantId, tenantId), eq(qkInvoices.id, invoice.id)))).catch(() => {});
      throw invErr;
    }
    return { id: invoice.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not create" };
  }
}

export async function newCustomer(kind: "quote" | "so" | "inv", name: string) {
  const { tenantId } = await context(kind === "quote" ? "qk:quotation:create" : kind === "so" ? "qk:sales-order:create" : "qk:invoice:create");
  return addCustomer(tenantId, name.trim());
}

export async function createShipment(
  kind: "delivery" | "dispatch",
  h: Record<string, string>,
  deliveryIds?: string[]
): Promise<string | null> {
  try {
    const { tenantId, userId } = await context("qk:dispatch:create");
    if (kind === "delivery") {
      if (!h["sourceId"]) throw new Error("Choose an invoice");
      const ref = await getInvoiceRef(tenantId, h["sourceId"]);
      await createDelivery(tenantId, userId, {
        invoiceId: h["sourceId"],
        soId: ref.soId,
        partyId: ref.partyId,
        deliveryDate: h["date"] || null,
        deliveryAddress: h["deliveryAddress"] || null,
        notes: h["notes"] || null,
      });
    } else {
      const ids = (deliveryIds && deliveryIds.length > 0) ? deliveryIds : (h["sourceId"] ? [h["sourceId"]] : []);
      if (ids.length === 0) throw new Error("Choose at least one delivery");
      await createDispatch(tenantId, userId, {
        deliveryIds: ids,
        vehicleNo: h["vehicleNo"] || null,
        lrNo: h["lrNo"] || null,
        transporterName: h["transporterName"] || null,
        estimatedArrivalAt: h["date"] || null,
        warehouseId: h["warehouseId"] || null,
      });
    }
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : "Could not create";
  }
}
