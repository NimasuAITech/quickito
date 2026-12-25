import { uuid, text, timestamp, boolean, numeric, unique } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants } from "@nimasu/db-core/schema";

// Unit of measure master (e.g. NOS, KG, MTR).
export const qkUom = learnity.table("qk_uom", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
}, (t) => [
  unique("qk_uom_tenant_code_unique").on(t.tenantId, t.code),
]);

export const qkItemTypeEnum = learnity.enum("qk_item_type", [
  "raw_material",
  "wip",
  "finished_good",
  "consumable",
]);

// Item master — shared by inventory, BoM, sales, purchase, production.
export const qkItems = learnity.table("qk_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  type: qkItemTypeEnum("type").notNull().default("finished_good"),
  uomId: uuid("uom_id").references(() => qkUom.id),
  hsn: text("hsn"),
  gstRate: numeric("gst_rate", { precision: 5, scale: 2 }),
  standardCost: numeric("standard_cost", { precision: 14, scale: 2 }),
  sellingPrice: numeric("selling_price", { precision: 14, scale: 2 }),
  reorderLevel: numeric("reorder_level", { precision: 14, scale: 3 }),
  // True for items owned by the customer (job-work / customer-supplied accounting).
  customerSupplied: boolean("customer_supplied").notNull().default(false),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_items_tenant_code_unique").on(t.tenantId, t.code),
]);

