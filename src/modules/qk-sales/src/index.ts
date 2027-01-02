import type { ModuleManifest } from "@nimasu/types";
import { withTenant } from "@nimasu/qk-db";
import {
  qkSalesOrders,
  qkSoItems,
  qkSoFulfillments,
  qkQuotations,
  qkParties,
  qkCompanyProfile,
  qkItems,
} from "@nimasu/qk-db";
import { getQuotation, updateQuotationStatus } from "@nimasu/qk-enquiry";
import { and, eq, desc, asc, like as likeOp, sql, isNull } from "drizzle-orm";

export const qkSalesManifest: ModuleManifest = {
  id: "qk-sales",
  name: "Quickito: Sales Orders",
  version: "1.0.0",
  category: "vertical",
  dependsOn: [],
  navItems: [
    { id: "sales-orders", label: "Sales Orders", href: "/dashboard/sales-orders", icon: "shopping-cart", requiredRole: "sales" },
  ],
  settingsTabs: [],
  webhookEvents: ["qk.sales_order.created", "qk.sales_order.status_changed", "qk.sales_order.fulfilled"],
  dbTables: ["qk_sales_orders", "qk_so_items", "qk_so_fulfillments"],
};

export type SalesOrderStatus =
  | "draft" | "confirmed" | "in_production" | "ready" | "dispatched" | "closed" | "cancelled";

// ── Helpers ───────────────────────────────────────────────────────────────────
type AnyTx = { select: (...args: any[]) => any };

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

// Totals are always computed server-side from line items — never trusted from the client.
export interface SalesOrderLineInput {
  description: string;
  hsn?: string | null;
  qty: string | number;
  uom?: string | null;
  rate: string | number;
  taxRate?: string | number;
  itemId?: string | null;
}

function computeTotals(items: SalesOrderLineInput[]) {
  let subtotal = 0;
  let taxTotal = 0;
  for (const it of items) {
    const qty = Number(it.qty) || 0;
    const rate = Number(it.rate) || 0;
    const taxRate = Number(it.taxRate) || 0;
    const lineBase = qty * rate;
    subtotal += lineBase;
    taxTotal += lineBase * (taxRate / 100);
  }
  const round2 = (n: number) => Math.round(n * 100) / 100;
  const sub = round2(subtotal);
  const tax = round2(taxTotal);
  return { subtotal: sub, taxTotal: tax, grandTotal: round2(sub + tax) };
}

export async function nextSalesOrderNo(tx: AnyTx, tenantId: string): Promise<string> {
  const year = new Date().getFullYear();
  const prefix = `SO-${year}-`;
  const rows = await tx
    .select({ no: qkSalesOrders.soNo })
    .from(qkSalesOrders)
    .where(and(eq(qkSalesOrders.tenantId, tenantId), likeOp(qkSalesOrders.soNo, `${prefix}%`)))
    .orderBy(desc(qkSalesOrders.soNo))
    .limit(1);
  const last = rows[0]?.no as string | undefined;
  const seq = last ? Number(last.split("-")[2]) : 0;
  const next = (Number.isFinite(seq) ? seq : 0) + 1;
  return `${prefix}${String(next).padStart(3, "0")}`;
}

// ── Options ───────────────────────────────────────────────────────────────────
export interface PartyOption { id: string; name: string; stateCode: string | null; }
export async function listCustomerOptions(tenantId: string): Promise<PartyOption[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({ id: qkParties.id, name: qkParties.name, stateCode: qkParties.stateCode })
      .from(qkParties)
      .where(and(
        eq(qkParties.tenantId, tenantId),
        eq(qkParties.active, true),
        sql`${qkParties.kind} in ('customer','both')`
      ))
      .orderBy(asc(qkParties.name));
    const seen = new Set<string>();
    return rows.filter((r) => {
      const key = r.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
}

export interface ItemOption { id: string; code: string; name: string; sellingPrice: string | null; gstRate: string | null; hsn: string | null; }
export async function listItemOptions(tenantId: string): Promise<ItemOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkItems.id, code: qkItems.code, name: qkItems.name, sellingPrice: qkItems.sellingPrice, gstRate: qkItems.gstRate, hsn: qkItems.hsn })
      .from(qkItems)
      .where(and(eq(qkItems.tenantId, tenantId), eq(qkItems.active, true)))
      .orderBy(asc(qkItems.name));
  });
}

// Accepted quotations not yet converted into a sales order (for the convert picker).
export interface AcceptedQuotationOption { id: string; quotationNo: string; version: number; partyName: string | null; grandTotal: string; }
export async function listConvertibleQuotations(tenantId: string): Promise<AcceptedQuotationOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: qkQuotations.id,
        quotationNo: qkQuotations.quotationNo,
        version: qkQuotations.version,
        partyName: qkParties.name,
        grandTotal: qkQuotations.grandTotal,
      })
      .from(qkQuotations)
      .leftJoin(qkParties, eq(qkParties.id, qkQuotations.partyId))
      .leftJoin(qkSalesOrders, eq(qkSalesOrders.quotationId, qkQuotations.id))
      .where(and(
        eq(qkQuotations.tenantId, tenantId),
        sql`${qkQuotations.status} in ('sent','accepted')`,
        isNull(qkSalesOrders.id)
      ))
      .orderBy(desc(qkQuotations.createdAt));
  });
}

// ── Queries ───────────────────────────────────────────────────────────────────
export interface SalesOrderRow {
  id: string;
  soNo: string;
  status: string;
  partyName: string | null;
  orderDate: Date | string;
  expectedDispatchAt: Date | string | null;
  grandTotal: string;
  itemCount: number;
  fromQuotation: boolean;
}

export async function listSalesOrders(tenantId: string): Promise<SalesOrderRow[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: qkSalesOrders.id,
        soNo: qkSalesOrders.soNo,
        status: qkSalesOrders.status,
        partyName: qkParties.name,
        orderDate: qkSalesOrders.orderDate,
        expectedDispatchAt: qkSalesOrders.expectedDispatchAt,
        grandTotal: qkSalesOrders.grandTotal,
        quotationId: qkSalesOrders.quotationId,
        itemCount: sql<number>`(select count(*) from ${qkSoItems} where ${qkSoItems.soId} = ${qkSalesOrders.id})`,
      })
      .from(qkSalesOrders)
      .leftJoin(qkParties, eq(qkParties.id, qkSalesOrders.partyId))
      .where(eq(qkSalesOrders.tenantId, tenantId))
      .orderBy(desc(qkSalesOrders.createdAt));
    return rows.map((r: any) => ({
      id: r.id,
      soNo: r.soNo,
      status: r.status,
      partyName: r.partyName,
      orderDate: r.orderDate,
      expectedDispatchAt: r.expectedDispatchAt,
      grandTotal: r.grandTotal,
      itemCount: Number(r.itemCount),
      fromQuotation: r.quotationId != null,
    }));
  });
}

export async function getSalesOrder(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const so = await tx.query.qkSalesOrders.findFirst({
      where: and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.id, id)),
    });
    if (!so) return null;
    const [items, party, fulfillments] = await Promise.all([
      tx.query.qkSoItems.findMany({ where: eq(qkSoItems.soId, id), orderBy: asc(qkSoItems.position) }),
      so.partyId
        ? tx.query.qkParties.findFirst({ where: eq(qkParties.id, so.partyId) })
        : Promise.resolve(null),
      tx.query.qkSoFulfillments.findMany({ where: eq(qkSoFulfillments.soId, id), orderBy: desc(qkSoFulfillments.fulfilledAt) }),
    ]);
    return { so, items, party: party ?? null, fulfillments };
  });
}

// ── Mutations ───────────────────────────────────────────────────────────────
export interface CreateSalesOrderInput {
  partyId?: string | null;
  expectedDispatchAt?: string | Date | null;
  terms?: string | null;
  notes?: string | null;
  items: SalesOrderLineInput[];
}

async function insertSoItems(tx: any, tenantId: string, soId: string, lines: SalesOrderLineInput[]) {
  await tx.insert(qkSoItems).values(
    lines.map((it, i) => ({
      tenantId,
      soId,
      itemId: it.itemId ?? null,
      description: it.description.trim(),
      hsn: it.hsn ?? null,
      qty: toNumeric(it.qty, "1"),
      uom: it.uom ?? null,
      rate: toNumeric(it.rate, "0"),
      taxRate: toNumeric(it.taxRate, "0"),
      position: i,
    }))
  );
}

export async function createSalesOrder(tenantId: string, createdBy: string, input: CreateSalesOrderInput) {
  const lines = (input.items ?? []).filter((it) => it.description?.trim());
  if (lines.length === 0) throw new Error("At least one line item is required");
  return withTenant(tenantId, async (tx) => {
    const [soNo, profile] = await Promise.all([
      nextSalesOrderNo(tx, tenantId),
      input.terms ? Promise.resolve(null) : tx.query.qkCompanyProfile.findFirst({ where: eq(qkCompanyProfile.tenantId, tenantId) }),
    ]);
    const totals = computeTotals(lines);
    const [so] = await tx
      .insert(qkSalesOrders)
      .values({
        tenantId,
        soNo,
        partyId: input.partyId ?? null,
        status: "draft",
        expectedDispatchAt: toDate(input.expectedDispatchAt),
        subtotal: String(totals.subtotal),
        taxTotal: String(totals.taxTotal),
        grandTotal: String(totals.grandTotal),
        terms: input.terms ?? profile?.defaultTerms ?? null,
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!so) throw new Error("Failed to create sales order");
    await insertSoItems(tx, tenantId, so.id, lines);
    return so;
  });
}

export async function createSalesOrderFromQuotation(tenantId: string, createdBy: string, quotationId: string) {
  const data = await getQuotation(tenantId, quotationId);
  if (!data) throw new Error("Quotation not found");
  const { quotation, items } = data;

  // Guard: don't double-convert.
  const already = await withTenant(tenantId, async (tx) =>
    tx.query.qkSalesOrders.findFirst({
      where: and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.quotationId, quotationId)),
    })
  );
  if (already) throw new Error("This quotation has already been converted to a sales order");

  const lines: SalesOrderLineInput[] = items.map((it: any) => ({
    description: it.description,
    hsn: it.hsn,
    qty: it.qty,
    uom: it.uom,
    rate: it.rate,
    taxRate: it.taxRate,
    itemId: it.itemId ?? null,
  }));
  if (lines.length === 0) throw new Error("Quotation has no line items");

  const so = await withTenant(tenantId, async (tx) => {
    const soNo = await nextSalesOrderNo(tx, tenantId);
    const totals = computeTotals(lines);
    const [row] = await tx
      .insert(qkSalesOrders)
      .values({
        tenantId,
        soNo,
        partyId: quotation.partyId ?? null,
        quotationId,
        status: "confirmed",
        subtotal: String(totals.subtotal),
        taxTotal: String(totals.taxTotal),
        grandTotal: String(totals.grandTotal),
        terms: quotation.terms ?? null,
        notes: quotation.notes ?? null,
        createdBy,
      })
      .returning();
    if (!row) throw new Error("Failed to create sales order");
    await insertSoItems(tx, tenantId, row.id, lines);
    return row;
  });

  // Mark the source quotation accepted (idempotent if already accepted).
  if (quotation.status !== "accepted") {
    await updateQuotationStatus(tenantId, quotationId, "accepted");
  }
  return so;
}

// Allowed forward transitions in the fulfillment pipeline.
const STATUS_FLOW: Record<SalesOrderStatus, SalesOrderStatus[]> = {
  draft: ["confirmed", "cancelled"],
  confirmed: ["in_production", "cancelled"],
  in_production: ["ready", "cancelled"],
  ready: ["dispatched", "cancelled"],
  dispatched: ["closed"],
  closed: [],
  cancelled: [],
};

export async function updateSalesOrderStatus(tenantId: string, id: string, status: SalesOrderStatus) {
  return withTenant(tenantId, async (tx) => {
    const current = await tx.query.qkSalesOrders.findFirst({
      where: and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.id, id)),
    });
    if (!current) throw new Error("Sales order not found");
    const allowed = STATUS_FLOW[current.status as SalesOrderStatus] ?? [];
    if (!allowed.includes(status)) {
      throw new Error(`Cannot move a ${current.status} order to ${status}`);
    }
    const [row] = await tx
      .update(qkSalesOrders)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.id, id)))
      .returning();
    return row;
  });
}

export interface RecordFulfillmentInput {
  soItemId: string;
  qty: string | number;
  note?: string | null;
}

export async function recordFulfillment(tenantId: string, createdBy: string, soId: string, input: RecordFulfillmentInput) {
  const qty = Number(toNumeric(input.qty));
  if (!(qty > 0)) throw new Error("Fulfillment qty must be positive");
  return withTenant(tenantId, async (tx) => {
    const item = await tx.query.qkSoItems.findFirst({
      where: and(eq(qkSoItems.tenantId, tenantId), eq(qkSoItems.id, input.soItemId), eq(qkSoItems.soId, soId)),
    });
    if (!item) throw new Error("Line item not found on this order");
    const ordered = Number(item.qty);
    const already = Number(item.fulfilledQty);
    if (already + qty > ordered + 1e-9) {
      throw new Error(`Cannot fulfill ${qty}: only ${ordered - already} of ${ordered} remaining`);
    }
    const [row] = await tx
      .insert(qkSoFulfillments)
      .values({
        tenantId,
        soId,
        soItemId: input.soItemId,
        qty: String(qty),
        note: input.note ?? null,
        createdBy,
      })
      .returning();
    await tx
      .update(qkSoItems)
      .set({ fulfilledQty: String(already + qty) })
      .where(and(eq(qkSoItems.tenantId, tenantId), eq(qkSoItems.id, input.soItemId)));
    return row;
  });
}

// ── Embedded analytics ──────────────────────────────────────────────────────
export interface QkSalesMetrics {
  totalOrderValue: number;
  openOrders: number;
  byStage: Record<string, number>;
  topCustomers: { name: string; value: number }[];
}

const OPEN_STAGES = new Set(["draft", "confirmed", "in_production", "ready", "dispatched"]);

export async function getSalesMetrics(tenantId: string): Promise<QkSalesMetrics> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        status: qkSalesOrders.status,
        grandTotal: qkSalesOrders.grandTotal,
        partyName: qkParties.name,
      })
      .from(qkSalesOrders)
      .leftJoin(qkParties, eq(qkParties.id, qkSalesOrders.partyId))
      .where(eq(qkSalesOrders.tenantId, tenantId));

    let totalOrderValue = 0;
    let openOrders = 0;
    const byStage: Record<string, number> = {};
    const customerValue = new Map<string, number>();
    for (const r of rows as any[]) {
      if (r.status === "cancelled") {
        byStage[r.status] = (byStage[r.status] ?? 0) + 1;
        continue;
      }
      const v = Number(r.grandTotal) || 0;
      totalOrderValue += v;
      byStage[r.status] = (byStage[r.status] ?? 0) + 1;
      if (OPEN_STAGES.has(r.status)) openOrders += 1;
      const name = r.partyName ?? "—";
      customerValue.set(name, (customerValue.get(name) ?? 0) + v);
    }
    const topCustomers = Array.from(customerValue.entries())
      .map(([name, value]) => ({ name, value: Math.round(value * 100) / 100 }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    return {
      totalOrderValue: Math.round(totalOrderValue * 100) / 100,
      openOrders,
      byStage,
      topCustomers,
    };
  });
}


export interface EditLine { description: string; qty: string; uom: string; rate: string; taxRate: string; discountPct: string; itemId?: string | null; hsn?: string | null; meta?: Record<string, string> | null }

/** Replace the lines of a draft order. `rate` is stored net of discount. */
export async function replaceSalesOrderLines(tenantId: string, soId: string, input: EditLine[]) {
  const lines = input.filter((l) => l.description.trim()).map((l) => {
    const list = Number(l.rate) || 0, qty = Number(l.qty), disc = Number(l.discountPct) || 0, tax = Number(l.taxRate) || 0;
    if (!(qty > 0) || list < 0 || tax < 0 || disc < 0 || disc > 100) throw new Error("Check quantity, rate, tax and discount");
    return { ...l, listRate: list, discountPct: disc, rate: Math.round(list * (100 - disc)) / 100 };
  });
  if (!lines.length) throw new Error("At least one line item is required");
  return withTenant(tenantId, async (tx) => {
    const where = and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.id, soId));
    const so = await tx.query.qkSalesOrders.findFirst({ where });
    if (so?.status !== "draft") throw new Error("Only draft orders can be edited");
    await tx.delete(qkSoItems).where(and(eq(qkSoItems.tenantId, tenantId), eq(qkSoItems.soId, soId)));
    await tx.insert(qkSoItems).values(lines.map((l, position) => ({
      tenantId, soId, position, itemId: l.itemId ?? null, hsn: l.hsn ?? null, description: l.description.trim(), uom: l.uom || null,
      qty: String(l.qty), rate: l.rate.toFixed(2), taxRate: String(Number(l.taxRate) || 0),
      listRate: l.listRate.toFixed(2), discountPct: String(l.discountPct),
    })));
    const t = computeTotals(lines);
    await tx.update(qkSalesOrders).set({ subtotal: String(t.subtotal), taxTotal: String(t.taxTotal), grandTotal: String(t.grandTotal), updatedAt: new Date() }).where(where);
  });
}

export async function setSalesOrderHeader(tenantId: string, id: string, orderDate: string, quotationId: string | null, meta: Record<string, string>) {
  await withTenant(tenantId, (tx) => tx.update(qkSalesOrders).set({ ...(orderDate ? { orderDate: new Date(orderDate) } : {}), quotationId, meta }).where(and(eq(qkSalesOrders.tenantId, tenantId), eq(qkSalesOrders.id, id))));
}
