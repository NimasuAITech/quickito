import { jsonb, uuid, text, timestamp, numeric, integer, unique } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants, users } from "@nimasu/db-core/schema";
import { qkParties } from "./parties";
import { qkItems } from "./items";
import { qkQuotations } from "./enquiry";

// ── Sales orders (direct or converted-from-quotation) ─────────────────────────
export const qkSalesOrderStatusEnum = learnity.enum("qk_sales_order_status", [
  "draft",
  "confirmed",
  "in_production",
  "ready",
  "dispatched",
  "closed",
  "cancelled",
]);

export const qkSalesOrders = learnity.table("qk_sales_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  soNo: text("so_no").notNull(),
  partyId: uuid("party_id").references(() => qkParties.id),
  // Source quotation when converted (null for direct orders).
  quotationId: uuid("quotation_id").references(() => qkQuotations.id, { onDelete: "set null" }),
  status: qkSalesOrderStatusEnum("status").notNull().default("draft"),
  orderDate: timestamp("order_date", { withTimezone: true }).notNull().defaultNow(),
  expectedDispatchAt: timestamp("expected_dispatch_at", { withTimezone: true }),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 14, scale: 2 }).notNull().default("0"),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull().default("0"),
  terms: text("terms"),
  notes: text("notes"),
  meta: jsonb("meta").$type<Record<string, string>>(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_sales_orders_tenant_no_unique").on(t.tenantId, t.soNo),
]);

export const qkSoItems = learnity.table("qk_so_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  soId: uuid("so_id").notNull().references(() => qkSalesOrders.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").references(() => qkItems.id),
  description: text("description").notNull(),
  hsn: text("hsn"),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull().default("1"),
  uom: text("uom"),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull().default("0"),
  taxRate: numeric("tax_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  // Running total of fulfilled qty across fulfillment events (<= qty).
  listRate: numeric("list_rate", { precision: 14, scale: 2 }),
  discountPct: numeric("discount_pct", { precision: 5, scale: 2 }).notNull().default("0"),
  fulfilledQty: numeric("fulfilled_qty", { precision: 14, scale: 3 }).notNull().default("0"),
  position: integer("position").notNull().default(0),
});

// ── Partial-fulfillment event log ─────────────────────────────────────────────
export const qkSoFulfillments = learnity.table("qk_so_fulfillments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  soId: uuid("so_id").notNull().references(() => qkSalesOrders.id, { onDelete: "cascade" }),
  soItemId: uuid("so_item_id").references(() => qkSoItems.id, { onDelete: "cascade" }),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull(),
  note: text("note"),
  fulfilledAt: timestamp("fulfilled_at", { withTimezone: true }).notNull().defaultNow(),
  createdBy: text("created_by").references(() => users.id),
});

