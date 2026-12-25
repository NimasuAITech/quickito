import { uuid, text, timestamp, numeric, date, jsonb, unique, index } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants, users } from "@nimasu/db-core/schema";
import { qkItems } from "./items";
import { qkWarehouses } from "./warehouses";

// ── Movement reason codes (master data) ──────────────────────────────────────
export const qkMovementReasons = learnity.table("qk_movement_reasons", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  description: text("description"),
  // Maps to one of the ledger movement types: in | out | adjust | transfer.
  movementType: text("movement_type").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_movement_reasons_tenant_code_unique").on(t.tenantId, t.code),
]);

// ── Batches (optional lot/serial; table present, logic deferred) ──────────────
export const qkStockBatches = learnity.table("qk_stock_batches", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  warehouseId: uuid("warehouse_id").notNull().references(() => qkWarehouses.id),
  itemId: uuid("item_id").notNull().references(() => qkItems.id),
  batchNumber: text("batch_number").notNull(),
  quantityAvailable: numeric("quantity_available", { precision: 14, scale: 3 }).notNull().default("0"),
  inboundDate: date("inbound_date"),
  expiryDate: date("expiry_date"),
  metadata: jsonb("metadata").notNull().default({}),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_stock_batches_tenant_wh_item_batch_unique").on(t.tenantId, t.warehouseId, t.itemId, t.batchNumber),
]);

// ── Stock ledger (immutable event log; single write path) ─────────────────────
export const qkStockLedger = learnity.table("qk_stock_ledger", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  warehouseId: uuid("warehouse_id").notNull().references(() => qkWarehouses.id),
  itemId: uuid("item_id").notNull().references(() => qkItems.id),
  batchId: uuid("batch_id").references(() => qkStockBatches.id),
  // in | out | adjust | transfer
  movementType: text("movement_type").notNull(),
  reasonId: uuid("reason_id").references(() => qkMovementReasons.id),
  // Signed: +ve increases stock, -ve decreases. The trigger sums this into balances.
  quantityChange: numeric("quantity_change", { precision: 14, scale: 3 }).notNull(),
  // Source document: grn | sales_order | adjustment | transfer | production_order | job_work_receipt | opening
  referenceType: text("reference_type"),
  referenceId: uuid("reference_id"),
  note: text("note"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("qk_stock_ledger_tenant_wh_item_idx").on(t.tenantId, t.warehouseId, t.itemId, t.createdAt.desc()),
]);

// ── Stock balances (materialized per item+warehouse; trigger-maintained) ──────
export const qkStockBalances = learnity.table("qk_stock_balances", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  warehouseId: uuid("warehouse_id").notNull().references(() => qkWarehouses.id),
  itemId: uuid("item_id").notNull().references(() => qkItems.id),
  availableQty: numeric("available_qty", { precision: 14, scale: 3 }).notNull().default("0"),
  reservedQty: numeric("reserved_qty", { precision: 14, scale: 3 }).notNull().default("0"),
  damagedQty: numeric("damaged_qty", { precision: 14, scale: 3 }).notNull().default("0"),
  lastUpdatedAt: timestamp("last_updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_stock_balances_tenant_wh_item_unique").on(t.tenantId, t.warehouseId, t.itemId),
]);

