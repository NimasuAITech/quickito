import type { ModuleManifest } from "@nimasu/types";
import { withTenant } from "@nimasu/qk-db";
import {
  qkPurchaseRequests,
  qkPrItems,
  qkPurchaseOrders,
  qkPoItems,
  qkPoApprovals,
  qkGrn,
  qkGrnItems,
  qkParties,
  qkCompanyProfile,
  qkItems,
  qkUom,
  qkWarehouses,
  qkStockBalances,
} from "@nimasu/qk-db";
import { postMovement } from "@nimasu/qk-inventory";
import { and, eq, desc, asc, like as likeOp, sql, inArray } from "drizzle-orm";

export const qkPurchaseManifest: ModuleManifest = {
  id: "qk-purchase",
  name: "Quickito: Purchase",
  version: "1.0.0",
  category: "vertical",
  // GRN posts into the stock ledger, so inventory must be installed.
  dependsOn: ["qk-inventory"],
  navItems: [
    { id: "purchase-requests", label: "Purchase Requests", href: "/dashboard/purchase/requests", icon: "clipboard-list", requiredRole: "purchase" },
    { id: "purchase-orders", label: "Purchase Orders", href: "/dashboard/purchase/orders", icon: "shopping-bag", requiredRole: "purchase" },
    { id: "approvals", label: "PO Approvals", href: "/dashboard/purchase/approvals", icon: "check-circle", requiredRole: "purchase" },
    { id: "grn", label: "Goods Receipt", href: "/dashboard/purchase/grn", icon: "package-check", requiredRole: "purchase" },
  ],
  settingsTabs: [],
  webhookEvents: [
    "qk.purchase_request.created",
    "qk.purchase_order.created",
    "qk.purchase_order.submitted",
    "qk.purchase_order.approved",
    "qk.purchase_order.rejected",
    "qk.grn.received",
  ],
  dbTables: [
    "qk_purchase_requests", "qk_pr_items",
    "qk_purchase_orders", "qk_po_items", "qk_po_approvals",
    "qk_grn", "qk_grn_items",
  ],
};

// ── Shared helpers ────────────────────────────────────────────────────────────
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

const round2 = (n: number) => Math.round(n * 100) / 100;

// PO totals are always computed server-side from line items.
export interface PurchaseLineInput {
  description: string;
  hsn?: string | null;
  qty: string | number;
  uom?: string | null;
  rate?: string | number;
  taxRate?: string | number;
  itemId?: string | null;
}

function computePoTotals(items: PurchaseLineInput[]) {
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
  const sub = round2(subtotal);
  const tax = round2(taxTotal);
  return { subtotal: sub, taxTotal: tax, grandTotal: round2(sub + tax) };
}

// Per-tenant per-year sequential document numbers (PR-2026-001, PO-2026-001, GRN-2026-001).
async function nextDocNo(tx: AnyTx, tenantId: string, prefix: string, column: any, table: any): Promise<string> {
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

// ── Options (form pickers) ────────────────────────────────────────────────────
export interface SupplierOption { id: string; name: string; stateCode: string | null; gstin: string | null; }
export async function listSupplierOptions(tenantId: string): Promise<SupplierOption[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({ id: qkParties.id, name: qkParties.name, stateCode: qkParties.stateCode, gstin: qkParties.gstin })
      .from(qkParties)
      .where(and(
        eq(qkParties.tenantId, tenantId),
        eq(qkParties.active, true),
        sql`${qkParties.kind} in ('supplier','both')`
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

export interface ItemOption { id: string; code: string; name: string; standardCost: string | null; gstRate: string | null; hsn: string | null; uom: string | null; }
export async function listItemOptions(tenantId: string): Promise<ItemOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: qkItems.id, code: qkItems.code, name: qkItems.name,
        standardCost: qkItems.standardCost, gstRate: qkItems.gstRate, hsn: qkItems.hsn,
        uom: qkUom.code,
      })
      .from(qkItems)
      .leftJoin(qkUom, eq(qkUom.id, qkItems.uomId))
      .where(and(eq(qkItems.tenantId, tenantId), eq(qkItems.active, true)))
      .orderBy(asc(qkItems.name));
  });
}

export interface WarehouseOption { id: string; code: string; name: string; isDefault: boolean; }
export async function listWarehouseOptions(tenantId: string): Promise<WarehouseOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkWarehouses.id, code: qkWarehouses.code, name: qkWarehouses.name, isDefault: qkWarehouses.isDefault })
      .from(qkWarehouses)
      .where(eq(qkWarehouses.tenantId, tenantId))
      .orderBy(desc(qkWarehouses.isDefault), asc(qkWarehouses.name));
  });
}

// ── Purchase requests ─────────────────────────────────────────────────────────
export interface PurchaseRequestRow {
  id: string;
  prNo: string;
  status: string;
  source: string;
  neededBy: Date | string | null;
  itemCount: number;
  createdAt: Date | string;
}

export async function listPurchaseRequests(tenantId: string): Promise<PurchaseRequestRow[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: qkPurchaseRequests.id,
        prNo: qkPurchaseRequests.prNo,
        status: qkPurchaseRequests.status,
        source: qkPurchaseRequests.source,
        neededBy: qkPurchaseRequests.neededBy,
        createdAt: qkPurchaseRequests.createdAt,
        itemCount: sql<number>`(select count(*) from ${qkPrItems} where ${qkPrItems.prId} = ${qkPurchaseRequests.id})`,
      })
      .from(qkPurchaseRequests)
      .where(eq(qkPurchaseRequests.tenantId, tenantId))
      .orderBy(desc(qkPurchaseRequests.createdAt));
    return rows.map((r: any) => ({ ...r, itemCount: Number(r.itemCount) }));
  });
}

export async function getPurchaseRequest(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const pr = await tx.query.qkPurchaseRequests.findFirst({
      where: and(eq(qkPurchaseRequests.tenantId, tenantId), eq(qkPurchaseRequests.id, id)),
    });
    if (!pr) return null;
    const items = await tx.query.qkPrItems.findMany({ where: eq(qkPrItems.prId, id), orderBy: asc(qkPrItems.position) });
    return { pr, items };
  });
}

export interface PrLineInput { description: string; qty: string | number; uom?: string | null; itemId?: string | null; }
export interface CreatePurchaseRequestInput {
  neededBy?: string | Date | null;
  notes?: string | null;
  source?: "manual" | "auto";
  items: PrLineInput[];
}

export async function createPurchaseRequest(tenantId: string, createdBy: string, input: CreatePurchaseRequestInput) {
  const lines = (input.items ?? []).filter((it) => it.description?.trim());
  if (lines.length === 0) throw new Error("At least one line item is required");
  return withTenant(tenantId, async (tx) => {
    const prNo = await nextDocNo(tx, tenantId, "PR", qkPurchaseRequests.prNo, qkPurchaseRequests);
    const [pr] = await tx
      .insert(qkPurchaseRequests)
      .values({
        tenantId,
        prNo,
        status: "draft",
        source: input.source ?? "manual",
        neededBy: toDate(input.neededBy),
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!pr) throw new Error("Failed to create purchase request");
    await tx.insert(qkPrItems).values(
      lines.map((it, i) => ({
        tenantId,
        prId: pr.id,
        itemId: it.itemId ?? null,
        description: it.description.trim(),
        qty: toNumeric(it.qty, "1"),
        uom: it.uom ?? null,
        position: i,
      }))
    );
    return pr;
  });
}

export async function submitPurchaseRequest(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .update(qkPurchaseRequests)
      .set({ status: "submitted", updatedAt: new Date() })
      .where(and(
        eq(qkPurchaseRequests.tenantId, tenantId),
        eq(qkPurchaseRequests.id, id),
        eq(qkPurchaseRequests.status, "draft"),
      ))
      .returning();
    if (!row) throw new Error("Only a draft purchase request can be submitted");
    return row;
  });
}

// Auto-PR rule: scan balances vs each item's reorder level and draft a single PR
// covering every short item. Returns null when nothing is below reorder.
export async function autoDraftReorderPr(tenantId: string, createdBy: string) {
  const shortfalls = await withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        itemId: qkItems.id,
        name: qkItems.name,
        uom: qkUom.code,
        reorderLevel: qkItems.reorderLevel,
        available: sql<string>`coalesce(sum(${qkStockBalances.availableQty}), 0)`,
      })
      .from(qkItems)
      .leftJoin(qkUom, eq(qkUom.id, qkItems.uomId))
      .leftJoin(qkStockBalances, eq(qkStockBalances.itemId, qkItems.id))
      .where(and(eq(qkItems.tenantId, tenantId), eq(qkItems.active, true), sql`${qkItems.reorderLevel} is not null`))
      .groupBy(qkItems.id, qkItems.name, qkUom.code, qkItems.reorderLevel);
    return rows
      .map((r: any) => ({ ...r, available: Number(r.available), reorder: Number(r.reorderLevel) }))
      .filter((r: any) => r.available < r.reorder);
  });

  if (shortfalls.length === 0) return null;

  return createPurchaseRequest(tenantId, createdBy, {
    source: "auto",
    notes: "Auto-drafted from items below reorder level",
    items: shortfalls.map((s: any) => ({
      description: s.name,
      itemId: s.itemId,
      uom: s.uom,
      // Suggest ordering back up to the reorder level (minimum 1).
      qty: Math.max(1, round2(s.reorder - s.available)),
    })),
  });
}

// ── Purchase orders ───────────────────────────────────────────────────────────
export type PurchaseOrderStatus =
  | "draft" | "pending" | "approved" | "rejected" | "partially_received" | "received" | "cancelled";

export interface PurchaseOrderRow {
  id: string;
  poNo: string;
  status: string;
  supplierName: string | null;
  orderDate: Date | string;
  expectedBy: Date | string | null;
  grandTotal: string;
  itemCount: number;
  fromPr: boolean;
}

export async function listPurchaseOrders(tenantId: string, opts?: { status?: PurchaseOrderStatus }): Promise<PurchaseOrderRow[]> {
  return withTenant(tenantId, async (tx) => {
    const where = [eq(qkPurchaseOrders.tenantId, tenantId)];
    if (opts?.status) where.push(eq(qkPurchaseOrders.status, opts.status));
    const rows = await tx
      .select({
        id: qkPurchaseOrders.id,
        poNo: qkPurchaseOrders.poNo,
        status: qkPurchaseOrders.status,
        supplierName: qkParties.name,
        orderDate: qkPurchaseOrders.orderDate,
        expectedBy: qkPurchaseOrders.expectedBy,
        grandTotal: qkPurchaseOrders.grandTotal,
        prId: qkPurchaseOrders.prId,
        itemCount: sql<number>`(select count(*) from ${qkPoItems} where ${qkPoItems.poId} = ${qkPurchaseOrders.id})`,
      })
      .from(qkPurchaseOrders)
      .leftJoin(qkParties, eq(qkParties.id, qkPurchaseOrders.supplierId))
      .where(and(...where))
      .orderBy(desc(qkPurchaseOrders.createdAt));
    return rows.map((r: any) => ({
      id: r.id, poNo: r.poNo, status: r.status, supplierName: r.supplierName,
      orderDate: r.orderDate, expectedBy: r.expectedBy, grandTotal: r.grandTotal,
      itemCount: Number(r.itemCount), fromPr: r.prId != null,
    }));
  });
}

export async function getPurchaseOrder(tenantId: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const po = await tx.query.qkPurchaseOrders.findFirst({
      where: and(eq(qkPurchaseOrders.tenantId, tenantId), eq(qkPurchaseOrders.id, id)),
    });
    if (!po) return null;
    const [items, supplier, approvals] = await Promise.all([
      tx.query.qkPoItems.findMany({ where: eq(qkPoItems.poId, id), orderBy: asc(qkPoItems.position) }),
      po.supplierId ? tx.query.qkParties.findFirst({ where: eq(qkParties.id, po.supplierId) }) : Promise.resolve(null),
      tx.query.qkPoApprovals.findMany({ where: eq(qkPoApprovals.poId, id), orderBy: desc(qkPoApprovals.decidedAt) }),
    ]);
    return { po, items, supplier: supplier ?? null, approvals };
  });
}

export interface CreatePurchaseOrderInput {
  supplierId?: string | null;
  prId?: string | null;
  expectedBy?: string | Date | null;
  terms?: string | null;
  notes?: string | null;
  items: PurchaseLineInput[];
}

async function insertPoItems(tx: any, tenantId: string, poId: string, lines: PurchaseLineInput[]) {
  await tx.insert(qkPoItems).values(
    lines.map((it, i) => ({
      tenantId,
      poId,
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

export async function createPurchaseOrder(tenantId: string, createdBy: string, input: CreatePurchaseOrderInput) {
  const lines = (input.items ?? []).filter((it) => it.description?.trim());
  if (lines.length === 0) throw new Error("At least one line item is required");
  return withTenant(tenantId, async (tx) => {
    const [poNo, profile] = await Promise.all([
      nextDocNo(tx, tenantId, "PO", qkPurchaseOrders.poNo, qkPurchaseOrders),
      input.terms ? Promise.resolve(null) : tx.query.qkCompanyProfile.findFirst({ where: eq(qkCompanyProfile.tenantId, tenantId) }),
    ]);
    const totals = computePoTotals(lines);
    const [po] = await tx
      .insert(qkPurchaseOrders)
      .values({
        tenantId,
        poNo,
        supplierId: input.supplierId ?? null,
        prId: input.prId ?? null,
        status: "draft",
        expectedBy: toDate(input.expectedBy),
        subtotal: String(totals.subtotal),
        taxTotal: String(totals.taxTotal),
        grandTotal: String(totals.grandTotal),
        terms: input.terms ?? profile?.defaultTerms ?? null,
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!po) throw new Error("Failed to create purchase order");
    await insertPoItems(tx, tenantId, po.id, lines);
    // Mark the source PR ordered so it leaves the open queue.
    if (input.prId) {
      await tx
        .update(qkPurchaseRequests)
        .set({ status: "ordered", updatedAt: new Date() })
        .where(and(eq(qkPurchaseRequests.tenantId, tenantId), eq(qkPurchaseRequests.id, input.prId)));
    }
    return po;
  });
}

export async function createPurchaseOrderFromRequest(tenantId: string, createdBy: string, prId: string, supplierId?: string | null) {
  const data = await getPurchaseRequest(tenantId, prId);
  if (!data) throw new Error("Purchase request not found");
  if (data.pr.status === "ordered") throw new Error("This purchase request has already been ordered");
  const lines: PurchaseLineInput[] = data.items.map((it: any) => ({
    description: it.description,
    qty: it.qty,
    uom: it.uom,
    itemId: it.itemId ?? null,
  }));
  if (lines.length === 0) throw new Error("Purchase request has no line items");
  return createPurchaseOrder(tenantId, createdBy, { prId, supplierId: supplierId ?? null, items: lines });
}

// ── Approval state machine ────────────────────────────────────────────────────
// draft → (submit) → pending → (approve|reject) → approved|rejected.
// A rejected PO can be re-submitted (back to pending) after edits.
export async function submitPurchaseOrder(tenantId: string, createdBy: string, id: string) {
  return withTenant(tenantId, async (tx) => {
    const current = await tx.query.qkPurchaseOrders.findFirst({
      where: and(eq(qkPurchaseOrders.tenantId, tenantId), eq(qkPurchaseOrders.id, id)),
    });
    if (!current) throw new Error("Purchase order not found");
    if (current.status !== "draft" && current.status !== "rejected") {
      throw new Error(`Cannot submit a ${current.status} purchase order`);
    }
    const [row] = await tx
      .update(qkPurchaseOrders)
      .set({ status: "pending", updatedAt: new Date() })
      .where(and(eq(qkPurchaseOrders.tenantId, tenantId), eq(qkPurchaseOrders.id, id)))
      .returning();
    await tx.insert(qkPoApprovals).values({ tenantId, poId: id, decision: "submitted", level: 1, decidedBy: createdBy });
    return row;
  });
}

export async function decidePurchaseOrder(
  tenantId: string,
  decidedBy: string,
  id: string,
  decision: "approved" | "rejected",
  note?: string | null,
) {
  return withTenant(tenantId, async (tx) => {
    const current = await tx.query.qkPurchaseOrders.findFirst({
      where: and(eq(qkPurchaseOrders.tenantId, tenantId), eq(qkPurchaseOrders.id, id)),
    });
    if (!current) throw new Error("Purchase order not found");
    if (current.status !== "pending") {
      throw new Error(`Only a pending purchase order can be ${decision}`);
    }
    const [row] = await tx
      .update(qkPurchaseOrders)
      .set({ status: decision, updatedAt: new Date() })
      .where(and(eq(qkPurchaseOrders.tenantId, tenantId), eq(qkPurchaseOrders.id, id)))
      .returning();
    await tx.insert(qkPoApprovals).values({
      tenantId, poId: id, decision: decision === "approved" ? "approved" : "rejected",
      level: 1, note: note ?? null, decidedBy,
    });
    return row;
  });
}

// ── GRN — goods receipt posts into the stock ledger ───────────────────────────

// POs eligible to receive against: approved or partially received, with any
// outstanding (ordered > received) line. Shape matches the GRN form's picker.
export interface ReceivablePoLine { poItemId: string; itemId: string | null; description: string; uom: string | null; remaining: number; }
export interface ReceivablePo { id: string; poNo: string; supplierId: string | null; supplierName: string | null; lines: ReceivablePoLine[]; }

export async function listReceivablePurchaseOrders(tenantId: string): Promise<ReceivablePo[]> {
  return withTenant(tenantId, async (tx) => {
    const pos = await tx
      .select({
        id: qkPurchaseOrders.id,
        poNo: qkPurchaseOrders.poNo,
        supplierId: qkPurchaseOrders.supplierId,
        supplierName: qkParties.name,
      })
      .from(qkPurchaseOrders)
      .leftJoin(qkParties, eq(qkParties.id, qkPurchaseOrders.supplierId))
      .where(and(
        eq(qkPurchaseOrders.tenantId, tenantId),
        sql`${qkPurchaseOrders.status} in ('approved','partially_received')`,
      ))
      .orderBy(desc(qkPurchaseOrders.createdAt));
    if (pos.length === 0) return [];

    const poIds = pos.map((p: any) => p.id);
    const allItems = await tx.query.qkPoItems.findMany({
      where: inArray(qkPoItems.poId, poIds),
      orderBy: asc(qkPoItems.position),
    });
    const byPo = new Map<string, ReceivablePoLine[]>();
    for (const it of allItems as any[]) {
      const remaining = Number(it.qty) - Number(it.receivedQty);
      if (remaining <= 1e-9) continue;
      const list = byPo.get(it.poId) ?? [];
      list.push({ poItemId: it.id, itemId: it.itemId ?? null, description: it.description, uom: it.uom ?? null, remaining: round2(remaining) });
      byPo.set(it.poId, list);
    }
    return pos
      .map((p: any) => ({ id: p.id, poNo: p.poNo, supplierId: p.supplierId ?? null, supplierName: p.supplierName ?? null, lines: byPo.get(p.id) ?? [] }))
      .filter((p: ReceivablePo) => p.lines.length > 0);
  });
}

export interface GrnLineInput {
  poItemId?: string | null;
  itemId?: string | null;
  description: string;
  qty: string | number;
  uom?: string | null;
}
export interface CreateGrnInput {
  poId?: string | null;
  supplierId?: string | null;
  warehouseId: string;
  supplierInvoiceNo?: string | null;
  notes?: string | null;
  items: GrnLineInput[];
}

export async function listGrns(tenantId: string) {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({
        id: qkGrn.id,
        grnNo: qkGrn.grnNo,
        poNo: qkPurchaseOrders.poNo,
        supplierName: qkParties.name,
        warehouseName: qkWarehouses.name,
        receivedAt: qkGrn.receivedAt,
        supplierInvoiceNo: qkGrn.supplierInvoiceNo,
      })
      .from(qkGrn)
      .leftJoin(qkPurchaseOrders, eq(qkPurchaseOrders.id, qkGrn.poId))
      .leftJoin(qkParties, eq(qkParties.id, qkGrn.supplierId))
      .innerJoin(qkWarehouses, eq(qkWarehouses.id, qkGrn.warehouseId))
      .where(eq(qkGrn.tenantId, tenantId))
      .orderBy(desc(qkGrn.receivedAt));
  });
}

// Recompute a PO's status from its line received-vs-ordered roll-up.
async function reconcilePoReceiptStatus(tx: any, tenantId: string, poId: string) {
  const items = await tx.query.qkPoItems.findMany({ where: eq(qkPoItems.poId, poId) });
  if (items.length === 0) return;
  const fullyReceived = items.every((i: any) => Number(i.receivedQty) >= Number(i.qty) - 1e-9);
  const anyReceived = items.some((i: any) => Number(i.receivedQty) > 0);
  const status = fullyReceived ? "received" : anyReceived ? "partially_received" : undefined;
  if (status) {
    await tx
      .update(qkPurchaseOrders)
      .set({ status, updatedAt: new Date() })
      .where(and(eq(qkPurchaseOrders.tenantId, tenantId), eq(qkPurchaseOrders.id, poId)));
  }
}

export async function createGrn(tenantId: string, createdBy: string, input: CreateGrnInput) {
  const lines = (input.items ?? []).filter((it) => it.description?.trim() && Number(it.qty) > 0);
  if (lines.length === 0) throw new Error("At least one received line with positive qty is required");
  if (!input.warehouseId) throw new Error("A receiving warehouse is required");

  // Resolve itemIds for ledger posting: prefer the explicit itemId, else inherit from the PO line.
  const grn = await withTenant(tenantId, async (tx) => {
    const grnNo = await nextDocNo(tx, tenantId, "GRN", qkGrn.grnNo, qkGrn);

    const poItemIds = lines.map((l) => l.poItemId).filter(Boolean) as string[];
    const poItemMap = new Map<string, any>();
    if (poItemIds.length > 0) {
      const poItems = await tx.query.qkPoItems.findMany({ where: inArray(qkPoItems.id, poItemIds) });
      for (const pi of poItems) poItemMap.set(pi.id, pi);
    }

    const [header] = await tx
      .insert(qkGrn)
      .values({
        tenantId,
        grnNo,
        poId: input.poId ?? null,
        supplierId: input.supplierId ?? null,
        warehouseId: input.warehouseId,
        supplierInvoiceNo: input.supplierInvoiceNo ?? null,
        notes: input.notes ?? null,
        createdBy,
      })
      .returning();
    if (!header) throw new Error("Failed to create GRN");

    await tx.insert(qkGrnItems).values(
      lines.map((it, i) => ({
        tenantId,
        grnId: header.id,
        poItemId: it.poItemId ?? null,
        itemId: it.itemId ?? (it.poItemId ? poItemMap.get(it.poItemId)?.itemId ?? null : null),
        description: it.description.trim(),
        qty: toNumeric(it.qty),
        uom: it.uom ?? null,
        position: i,
      }))
    );

    // Roll received qty back onto the PO lines.
    for (const it of lines) {
      if (!it.poItemId) continue;
      const pi = poItemMap.get(it.poItemId);
      if (!pi) continue;
      await tx
        .update(qkPoItems)
        .set({ receivedQty: String(Number(pi.receivedQty) + Number(it.qty)) })
        .where(and(eq(qkPoItems.tenantId, tenantId), eq(qkPoItems.id, it.poItemId)));
    }

    if (input.poId) await reconcilePoReceiptStatus(tx, tenantId, input.poId);
    return { header, resolvedItems: lines.map((it) => ({ ...it, itemId: it.itemId ?? (it.poItemId ? poItemMap.get(it.poItemId)?.itemId ?? null : null) })) };
  });

  // Post each received line into the stock ledger (the balance trigger does the rest).
  // Done after the GRN transaction so a ledger failure can't orphan the receipt silently —
  // postMovement runs its own withTenant transaction.
  for (const it of grn.resolvedItems) {
    if (!it.itemId) continue;
    await postMovement(tenantId, createdBy, {
      warehouseId: input.warehouseId,
      itemId: it.itemId,
      movementType: "in",
      quantityChange: Number(it.qty),
      referenceType: "grn",
      referenceId: grn.header.id,
      note: `GRN ${grn.header.grnNo}`,
    });
  }

  return grn.header;
}

// ── Embedded analytics ────────────────────────────────────────────────────────
export interface QkPurchaseMetrics {
  openPrCount: number;
  pendingApprovalValue: number;
  pendingApprovalCount: number;
  poValueByStatus: Record<string, number>;
  topSuppliers: { name: string; value: number }[];
}

export async function getPurchaseMetrics(tenantId: string): Promise<QkPurchaseMetrics> {
  return withTenant(tenantId, async (tx) => {
    const [prRows, poRows] = await Promise.all([
      tx
        .select({ status: qkPurchaseRequests.status })
        .from(qkPurchaseRequests)
        .where(eq(qkPurchaseRequests.tenantId, tenantId)),
      tx
        .select({
          status: qkPurchaseOrders.status,
          grandTotal: qkPurchaseOrders.grandTotal,
          supplierName: qkParties.name,
        })
        .from(qkPurchaseOrders)
        .leftJoin(qkParties, eq(qkParties.id, qkPurchaseOrders.supplierId))
        .where(eq(qkPurchaseOrders.tenantId, tenantId)),
    ]);

    const openPrCount = (prRows as any[]).filter((r) => r.status === "draft" || r.status === "submitted").length;

    let pendingApprovalValue = 0;
    let pendingApprovalCount = 0;
    const poValueByStatus: Record<string, number> = {};
    const supplierValue = new Map<string, number>();
    for (const r of poRows as any[]) {
      const v = Number(r.grandTotal) || 0;
      poValueByStatus[r.status] = round2((poValueByStatus[r.status] ?? 0) + v);
      if (r.status === "pending") {
        pendingApprovalValue += v;
        pendingApprovalCount += 1;
      }
      if (r.status !== "cancelled" && r.status !== "rejected") {
        const name = r.supplierName ?? "—";
        supplierValue.set(name, (supplierValue.get(name) ?? 0) + v);
      }
    }
    const topSuppliers = Array.from(supplierValue.entries())
      .map(([name, value]) => ({ name, value: round2(value) }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    return {
      openPrCount,
      pendingApprovalValue: round2(pendingApprovalValue),
      pendingApprovalCount,
      poValueByStatus,
      topSuppliers,
    };
  });
}

