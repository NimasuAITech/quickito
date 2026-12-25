import { uuid, text, timestamp, boolean, unique } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants } from "@nimasu/db-core/schema";

// Stock-holding locations (stores, shop floor, dispatch bay, etc.).
export const qkWarehouses = learnity.table("qk_warehouses", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  code: text("code").notNull(),
  name: text("name").notNull(),
  location: text("location"),
  isDefault: boolean("is_default").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_warehouses_tenant_code_unique").on(t.tenantId, t.code),
]);

