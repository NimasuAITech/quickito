import type { ModuleManifest } from "@nimasu/types";
import { withTenant } from "@nimasu/qk-db";
import {
  qkStockLedger,
  qkStockBalances,
  qkMovementReasons,
  qkItems,
  qkUom,
  qkWarehouses,
} from "@nimasu/qk-db";
import { and, eq, desc, asc, sql } from "drizzle-orm";

export const qkInventoryManifest: ModuleManifest = {
  id: "qk-inventory",
  name: "Quickito: Inventory",
  version: "1.0.0",
  category: "vertical",
  dependsOn: [],
  navItems: [
    { id: "inventory", label: "Stock", href: "/dashboard/inventory", icon: "boxes", requiredRole: "store_keeper" },
    { id: "movements", label: "Movements", href: "/dashboard/inventory/movements", icon: "history", requiredRole: "store_keeper" },
  ],
  settingsTabs: [],
  webhookEvents: ["qk.stock.posted", "qk.stock.adjusted", "qk.stock.transferred", "qk.stock.below_reorder"],
  dbTables: ["qk_stock_ledger", "qk_stock_balances", "qk_stock_batches", "qk_movement_reasons"],
};

// ── Shared helpers ────────────────────────────────────────────────────────────
type MovementType = "in" | "out" | "adjust" | "transfer";

function toNumeric(v: string | number | null | undefined): string | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? String(n) : null;
}

// ── Options (form pickers) ──────────────────────────────────────────────────
export interface WarehouseOption { id: string; code: string; name: string; isDefault: boolean; }
export interface ItemOption { id: string; code: string; name: string; }

export async function listWarehouseOptions(tenantId: string): Promise<WarehouseOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkWarehouses.id, code: qkWarehouses.code, name: qkWarehouses.name, isDefault: qkWarehouses.isDefault })
      .from(qkWarehouses)
      .where(eq(qkWarehouses.tenantId, tenantId))
      .orderBy(desc(qkWarehouses.isDefault), asc(qkWarehouses.name));
  });
}

export interface CatalogItemOption {
  id: string;
  code: string;
  name: string;
  type: string;
  uomCode: string;
  hsn: string | null;
  gstRate: string | null;
  standardCost: string | null;
  sellingPrice: string | null;
  reorderLevel: string | null;
}

export interface UomOption { id: string; code: string; name: string; }

export async function listUomOptions(tenantId: string): Promise<UomOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkUom.id, code: qkUom.code, name: qkUom.name })
      .from(qkUom)
      .where(eq(qkUom.tenantId, tenantId))
      .orderBy(asc(qkUom.code));
  });
}

export async function listCatalogItems(tenantId: string): Promise<CatalogItemOption[]> {
  return withTenant(tenantId, async (tx) => {
    const rows = await tx
      .select({
        id: qkItems.id,
        code: qkItems.code,
        name: qkItems.name,
        type: qkItems.type,
        uomCode: qkUom.code,
        hsn: qkItems.hsn,
        gstRate: qkItems.gstRate,
        standardCost: qkItems.standardCost,
        sellingPrice: qkItems.sellingPrice,
        reorderLevel: qkItems.reorderLevel,
      })
      .from(qkItems)
      .leftJoin(qkUom, eq(qkUom.id, qkItems.uomId))
      .where(and(eq(qkItems.tenantId, tenantId), eq(qkItems.active, true)))
      .orderBy(asc(qkItems.name));
    return rows.map((r) => ({ ...r, uomCode: r.uomCode ?? "pcs" }));
  });
}

export interface CreateInventoryItemInput {
  code: string;
  name: string;
  type: "raw_material" | "wip" | "finished_good" | "consumable";
  uomCode?: string;
  hsn?: string;
  gstRate?: string | number | null;
  standardCost?: string | number | null;
  sellingPrice?: string | number | null;
  reorderLevel?: string | number | null;
  openingQty?: string | number | null;
  warehouseId?: string | null;
  note?: string | null;
}

export async function createInventoryItem(
  tenantId: string,
  createdBy: string,
  input: CreateInventoryItemInput
) {
  const code = input.code.trim().toUpperCase();
  const name = input.name.trim();
  if (!code || !name) throw new Error("SKU code and item name are required");
  const uomCode = (input.uomCode?.trim() || "PCS").toUpperCase();
  const openingQty = toNumeric(input.openingQty);

  return withTenant(tenantId, async (tx) => {
    let uom = await tx.query.qkUom.findFirst({
      where: and(eq(qkUom.tenantId, tenantId), eq(qkUom.code, uomCode)),
    });
    if (!uom) {
      const [createdUom] = await tx
        .insert(qkUom)
        .values({ tenantId, code: uomCode, name: uomCode })
        .onConflictDoNothing()
        .returning();
      uom =
        createdUom ??
        (await tx.query.qkUom.findFirst({
          where: and(eq(qkUom.tenantId, tenantId), eq(qkUom.code, uomCode)),
        }));
    }

    const [item] = await tx
      .insert(qkItems)
      .values({
        tenantId,
        code,
        name,
        type: input.type,
        uomId: uom?.id ?? null,
        hsn: input.hsn?.trim() || null,
        gstRate: toNumeric(input.gstRate),
        standardCost: toNumeric(input.standardCost),
        sellingPrice: toNumeric(input.sellingPrice),
        reorderLevel: toNumeric(input.reorderLevel),
        active: true,
      })
      .returning();

    if (item && openingQty !== null && Number(openingQty) > 0) {
      let targetWarehouseId = input.warehouseId || null;
      if (!targetWarehouseId) {
        const defaultWh = await tx.query.qkWarehouses.findFirst({
          where: eq(qkWarehouses.tenantId, tenantId),
          orderBy: [desc(qkWarehouses.isDefault), asc(qkWarehouses.name)],
        });
        targetWarehouseId = defaultWh?.id ?? null;
      }
      if (!targetWarehouseId) {
        throw new Error("Please select a warehouse for opening stock");
      }

      let openingReason = await tx.query.qkMovementReasons.findFirst({
        where: and(eq(qkMovementReasons.tenantId, tenantId), eq(qkMovementReasons.code, "OPENING")),
      });
      if (!openingReason) {
        await tx
          .insert(qkMovementReasons)
          .values(DEFAULT_MOVEMENT_REASONS.map((r) => ({ tenantId, ...r })))
          .onConflictDoNothing();
        openingReason = await tx.query.qkMovementReasons.findFirst({
          where: and(eq(qkMovementReasons.tenantId, tenantId), eq(qkMovementReasons.code, "OPENING")),
        });
      }

      await tx.insert(qkStockLedger).values({
        tenantId,
        itemId: item.id,
        warehouseId: targetWarehouseId,
        movementType: "in",
        reasonId: openingReason?.id ?? null,
        quantityChange: openingQty,
        referenceType: "opening_stock",
        note: input.note?.trim() || "Initial opening stock",
        createdBy,
      });
    }

    return item;
  });
}

export async function listItemOptions(tenantId: string): Promise<ItemOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkItems.id, code: qkItems.code, name: qkItems.name })
      .from(qkItems)
      .where(and(eq(qkItems.tenantId, tenantId), eq(qkItems.active, true)))
      .orderBy(asc(qkItems.name));
  });
}

export interface ReasonOption { id: string; code: string; description: string | null; movementType: string; }

export async function listMovementReasons(tenantId: string): Promise<ReasonOption[]> {
  return withTenant(tenantId, async (tx) => {
    return tx
      .select({ id: qkMovementReasons.id, code: qkMovementReasons.code, description: qkMovementReasons.description, movementType: qkMovementReasons.movementType })
      .from(qkMovementReasons)
      .where(eq(qkMovementReasons.tenantId, tenantId))
      .orderBy(asc(qkMovementReasons.code));
  });
}

// ── Balances / stock views ──────────────────────────────────────────────────
export interface StockBalanceRow {
  itemId: string;
  itemCode: string;
  itemName: string;
  warehouseId: string;
  warehouseName: string;
  availableQty: string;
  reservedQty: string;
  reorderLevel: string | null;
  standardCost: string | null;
  belowReorder: boolean;
}

export async function listStockBalances(tenantId: string, opts?: { warehouseId?: string }): Promise<StockBalanceRow[]> {
  return withTenant(tenantId, async (tx) => {
    const where = [eq(qkStockBalances.tenantId, tenantId)];
    if (opts?.warehouseId) where.push(eq(qkStockBalances.warehouseId, opts.warehouseId));

    const rows = await tx
      .select({
        itemId: qkStockBalances.itemId,
        itemCode: qkItems.code,
        itemName: qkItems.name,
        warehouseId: qkStockBalances.warehouseId,
        warehouseName: qkWarehouses.name,
        availableQty: qkStockBalances.availableQty,
        reservedQty: qkStockBalances.reservedQty,
        reorderLevel: qkItems.reorderLevel,
        standardCost: qkItems.standardCost,
      })
      .from(qkStockBalances)
      .innerJoin(qkItems, eq(qkItems.id, qkStockBalances.itemId))
      .innerJoin(qkWarehouses, eq(qkWarehouses.id, qkStockBalances.warehouseId))
      .where(and(...where))
      .orderBy(asc(qkItems.name), asc(qkWarehouses.name));

    return rows.map((r) => ({
      ...r,
      belowReorder: r.reorderLevel != null && Number(r.availableQty) < Number(r.reorderLevel),
    }));
  });
}

export interface MovementRow {
  id: string;
  itemId: string;
  itemName: string;
  itemCode: string;
  warehouseId: string;
  warehouseName: string;
  movementType: string;
  quantityChange: string;
  reasonCode: string | null;
  referenceType: string | null;
  note: string | null;
  createdAt: Date | string;
}

export async function listMovements(
  tenantId: string,
  opts?: { warehouseId?: string; itemId?: string; movementType?: MovementType; limit?: number }
): Promise<MovementRow[]> {
  return withTenant(tenantId, async (tx) => {
    const where = [eq(qkStockLedger.tenantId, tenantId)];
    if (opts?.warehouseId) where.push(eq(qkStockLedger.warehouseId, opts.warehouseId));
    if (opts?.itemId) where.push(eq(qkStockLedger.itemId, opts.itemId));
    if (opts?.movementType) where.push(eq(qkStockLedger.movementType, opts.movementType));

    return tx
      .select({
        id: qkStockLedger.id,
        itemId: qkStockLedger.itemId,
        itemName: qkItems.name,
        itemCode: qkItems.code,
        warehouseId: qkStockLedger.warehouseId,
        warehouseName: qkWarehouses.name,
        movementType: qkStockLedger.movementType,
        quantityChange: qkStockLedger.quantityChange,
        reasonCode: qkMovementReasons.code,
        referenceType: qkStockLedger.referenceType,
        note: qkStockLedger.note,
        createdAt: qkStockLedger.createdAt,
      })
      .from(qkStockLedger)
      .innerJoin(qkItems, eq(qkItems.id, qkStockLedger.itemId))
      .innerJoin(qkWarehouses, eq(qkWarehouses.id, qkStockLedger.warehouseId))
      .leftJoin(qkMovementReasons, eq(qkMovementReasons.id, qkStockLedger.reasonId))
      .where(and(...where))
      .orderBy(desc(qkStockLedger.createdAt))
      .limit(opts?.limit ?? 200);
  });
}

export async function getItemStock(tenantId: string, itemId: string) {
  return withTenant(tenantId, async (tx) => {
    const item = await tx.query.qkItems.findFirst({
      where: and(eq(qkItems.tenantId, tenantId), eq(qkItems.id, itemId)),
    });
    if (!item) return null;
    const balances = await tx
      .select({
        warehouseId: qkStockBalances.warehouseId,
        warehouseName: qkWarehouses.name,
        availableQty: qkStockBalances.availableQty,
        reservedQty: qkStockBalances.reservedQty,
      })
      .from(qkStockBalances)
      .innerJoin(qkWarehouses, eq(qkWarehouses.id, qkStockBalances.warehouseId))
      .where(and(eq(qkStockBalances.tenantId, tenantId), eq(qkStockBalances.itemId, itemId)))
      .orderBy(asc(qkWarehouses.name));
    const movements = await listMovements(tenantId, { itemId, limit: 20 });
    return { item, balances, movements };
  });
}

// ── Mutations (insert into ledger only; the DB trigger updates balances) ──────
export interface PostMovementInput {
  warehouseId: string;
  itemId: string;
  movementType: MovementType;
  quantityChange: string | number; // signed
  reasonId?: string | null;
  note?: string | null;
  referenceType?: string | null;
  referenceId?: string | null;
}

export async function postMovement(tenantId: string, createdBy: string, input: PostMovementInput) {
  const qty = toNumeric(input.quantityChange);
  if (qty === null || Number(qty) === 0) throw new Error("quantityChange must be a non-zero number");
  return withTenant(tenantId, async (tx) => {
    const [row] = await tx
      .insert(qkStockLedger)
      .values({
        tenantId,
        warehouseId: input.warehouseId,
        itemId: input.itemId,
        movementType: input.movementType,
        reasonId: input.reasonId ?? null,
        quantityChange: qty,
        referenceType: input.referenceType ?? null,
        referenceId: input.referenceId ?? null,
        note: input.note ?? null,
        createdBy,
      })
      .returning();
    if (!row) throw new Error("Failed to post stock movement");
    return row;
  });
}

export interface AdjustStockInput {
  warehouseId: string;
  itemId: string;
  quantityChange: string | number; // signed delta
  reasonId?: string | null;
  note?: string | null;
}

export async function adjustStock(tenantId: string, createdBy: string, input: AdjustStockInput) {
  return postMovement(tenantId, createdBy, {
    ...input,
    movementType: "adjust",
    referenceType: "adjustment",
  });
}

export interface TransferStockInput {
  itemId: string;
  fromWarehouseId: string;
  toWarehouseId: string;
  qty: string | number; // positive
  reasonId?: string | null;
  note?: string | null;
}

export async function transferStock(tenantId: string, createdBy: string, input: TransferStockInput) {
  const qty = toNumeric(input.qty);
  if (qty === null || Number(qty) <= 0) throw new Error("Transfer qty must be positive");
  if (input.fromWarehouseId === input.toWarehouseId) throw new Error("Source and destination must differ");
  return withTenant(tenantId, async (tx) => {
    // Two ledger rows in one transaction: out of source, in to destination.
    const rows = await tx
      .insert(qkStockLedger)
      .values([
        {
          tenantId, itemId: input.itemId, warehouseId: input.fromWarehouseId,
          movementType: "transfer", reasonId: input.reasonId ?? null,
          quantityChange: String(-Math.abs(Number(qty))),
          referenceType: "transfer", note: input.note ?? null, createdBy,
        },
        {
          tenantId, itemId: input.itemId, warehouseId: input.toWarehouseId,
          movementType: "transfer", reasonId: input.reasonId ?? null,
          quantityChange: String(Math.abs(Number(qty))),
          referenceType: "transfer", note: input.note ?? null, createdBy,
        },
      ])
      .returning();
    return rows;
  });
}

// Idempotent seed of the standard reason codes for a tenant.
export const DEFAULT_MOVEMENT_REASONS: { code: string; description: string; movementType: MovementType }[] = [
  { code: "OPENING", description: "Opening stock", movementType: "in" },
  { code: "GRN", description: "Goods received", movementType: "in" },
  { code: "ISSUE", description: "Stock issued", movementType: "out" },
  { code: "COUNT", description: "Physical count adjustment", movementType: "adjust" },
  { code: "SCRAP", description: "Scrap / loss", movementType: "adjust" },
  { code: "TRANSFER", description: "Inter-warehouse transfer", movementType: "transfer" },
];

export async function ensureDefaultReasons(tenantId: string) {
  return withTenant(tenantId, async (tx) => {
    await tx
      .insert(qkMovementReasons)
      .values(DEFAULT_MOVEMENT_REASONS.map((r) => ({ tenantId, ...r })))
      .onConflictDoNothing();
  });
}

// ── Embedded analytics ────────────────────────────────────────────────────────
export interface QkInventoryMetrics {
  stockValue: number;
  belowReorderCount: number;
  totalSkusInStock: number;
  topMovers: { itemName: string; movement: number }[];
}

export async function getInventoryMetrics(tenantId: string): Promise<QkInventoryMetrics> {
  return withTenant(tenantId, async (tx) => {
    // Stock value = Σ availableQty × standardCost across all balances.
    const balances = await tx
      .select({
        itemId: qkStockBalances.itemId,
        availableQty: qkStockBalances.availableQty,
        reorderLevel: qkItems.reorderLevel,
        standardCost: qkItems.standardCost,
      })
      .from(qkStockBalances)
      .innerJoin(qkItems, eq(qkItems.id, qkStockBalances.itemId))
      .where(eq(qkStockBalances.tenantId, tenantId));

    let stockValue = 0;
    let totalSkusInStock = 0;
    // Aggregate available per item across warehouses to judge reorder at item level.
    const perItem = new Map<string, { available: number; reorder: number | null }>();
    for (const b of balances) {
      const avail = Number(b.availableQty);
      const cost = b.standardCost != null ? Number(b.standardCost) : 0;
      stockValue += avail * cost;
      if (avail > 0) totalSkusInStock += 1;
      const cur = perItem.get(b.itemId) ?? { available: 0, reorder: b.reorderLevel != null ? Number(b.reorderLevel) : null };
      cur.available += avail;
      perItem.set(b.itemId, cur);
    }
    let belowReorderCount = 0;
    for (const v of perItem.values()) {
      if (v.reorder != null && v.available < v.reorder) belowReorderCount += 1;
    }

    // Top movers: sum of absolute quantity change in last 30 days.
    const moverRows = await tx
      .select({
        itemName: qkItems.name,
        movement: sql<number>`sum(abs(${qkStockLedger.quantityChange}))`.as("movement"),
      })
      .from(qkStockLedger)
      .innerJoin(qkItems, eq(qkItems.id, qkStockLedger.itemId))
      .where(and(
        eq(qkStockLedger.tenantId, tenantId),
        sql`${qkStockLedger.createdAt} > now() - interval '30 days'`
      ))
      .groupBy(qkItems.name)
      .orderBy(desc(sql`sum(abs(${qkStockLedger.quantityChange}))`))
      .limit(5);

    return {
      stockValue: Math.round(stockValue * 100) / 100,
      belowReorderCount,
      totalSkusInStock,
      topMovers: moverRows.map((m) => ({ itemName: m.itemName, movement: Number(m.movement) })),
    };
  });
}

