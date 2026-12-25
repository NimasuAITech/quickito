import { uuid, text, timestamp, numeric, integer, unique, index } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants, users } from "@nimasu/db-core/schema";
import { qkParties } from "./parties";
import { qkItems } from "./items";
import { qkWarehouses } from "./warehouses";

// ── Purchase requests (indent) — can be auto-drafted from low stock ───────────
export const qkPurchaseRequestStatusEnum = learnity.enum("qk_purchase_request_status", [
  "draft",
  "submitted",
  "ordered",
  "cancelled",
]);

export const qkPurchaseRequests = learnity.table("qk_purchase_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  prNo: text("pr_no").notNull(),
  status: qkPurchaseRequestStatusEnum("status").notNull().default("draft"),
  // auto | manual — auto rows are drafted by the reorder-scan rule.
  source: text("source").notNull().default("manual"),
  neededBy: timestamp("needed_by", { withTimezone: true }),
  notes: text("notes"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_purchase_requests_tenant_no_unique").on(t.tenantId, t.prNo),
]);

export const qkPrItems = learnity.table("qk_pr_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  prId: uuid("pr_id").notNull().references(() => qkPurchaseRequests.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").references(() => qkItems.id),
  description: text("description").notNull(),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull().default("1"),
  uom: text("uom"),
  position: integer("position").notNull().default(0),
});

// ── Purchase orders (supplier from parties, seller from company profile) ──────
export const qkPurchaseOrderStatusEnum = learnity.enum("qk_purchase_order_status", [
  "draft",
  "pending",
  "approved",
  "rejected",
  "partially_received",
  "received",
  "cancelled",
]);

export const qkPurchaseOrders = learnity.table("qk_purchase_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  poNo: text("po_no").notNull(),
  supplierId: uuid("supplier_id").references(() => qkParties.id),
  // Source PR when raised from an indent (null for direct POs).
  prId: uuid("pr_id").references(() => qkPurchaseRequests.id, { onDelete: "set null" }),
  status: qkPurchaseOrderStatusEnum("status").notNull().default("draft"),
  orderDate: timestamp("order_date", { withTimezone: true }).notNull().defaultNow(),
  expectedBy: timestamp("expected_by", { withTimezone: true }),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 14, scale: 2 }).notNull().default("0"),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull().default("0"),
  terms: text("terms"),
  notes: text("notes"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_purchase_orders_tenant_no_unique").on(t.tenantId, t.poNo),
]);

export const qkPoItems = learnity.table("qk_po_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  poId: uuid("po_id").notNull().references(() => qkPurchaseOrders.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").references(() => qkItems.id),
  description: text("description").notNull(),
  hsn: text("hsn"),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull().default("1"),
  uom: text("uom"),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull().default("0"),
  taxRate: numeric("tax_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  // Running total of received qty across GRNs (<= qty).
  receivedQty: numeric("received_qty", { precision: 14, scale: 3 }).notNull().default("0"),
  position: integer("position").notNull().default(0),
});

// ── Approval events (multi-level state machine audit) ─────────────────────────
export const qkPoApprovalDecisionEnum = learnity.enum("qk_po_approval_decision", [
  "submitted",
  "approved",
  "rejected",
]);

export const qkPoApprovals = learnity.table("qk_po_approvals", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  poId: uuid("po_id").notNull().references(() => qkPurchaseOrders.id, { onDelete: "cascade" }),
  decision: qkPoApprovalDecisionEnum("decision").notNull(),
  level: integer("level").notNull().default(1),
  note: text("note"),
  decidedBy: text("decided_by").references(() => users.id),
  decidedAt: timestamp("decided_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Goods receipt notes — posting here writes into the stock ledger ───────────
export const qkGrn = learnity.table("qk_grn", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  grnNo: text("grn_no").notNull(),
  poId: uuid("po_id").references(() => qkPurchaseOrders.id, { onDelete: "set null" }),
  supplierId: uuid("supplier_id").references(() => qkParties.id),
  warehouseId: uuid("warehouse_id").notNull().references(() => qkWarehouses.id),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  supplierInvoiceNo: text("supplier_invoice_no"),
  notes: text("notes"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_grn_tenant_no_unique").on(t.tenantId, t.grnNo),
  index("qk_grn_tenant_po_idx").on(t.tenantId, t.poId),
]);

export const qkGrnItems = learnity.table("qk_grn_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  grnId: uuid("grn_id").notNull().references(() => qkGrn.id, { onDelete: "cascade" }),
  // Links back to the PO line so received-qty roll-up is exact.
  poItemId: uuid("po_item_id").references(() => qkPoItems.id, { onDelete: "set null" }),
  itemId: uuid("item_id").references(() => qkItems.id),
  description: text("description").notNull(),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull(),
  uom: text("uom"),
  position: integer("position").notNull().default(0),
});

