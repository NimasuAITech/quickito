import { uuid, text, timestamp, unique } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants, users } from "@nimasu/db-core/schema";

export const qkRoleEnum = learnity.enum("qk_role", [
  "factory_admin",
  "production_manager",
  "sales",
  "purchase",
  "store_keeper",
  "quality_inspector",
  "operator",
]);

export const qkRoleAssignments = learnity.table("qk_role_assignments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  qkRole: qkRoleEnum("qk_role").notNull(),
  grantedBy: text("granted_by").references(() => users.id),
  grantedAt: timestamp("granted_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_role_assignments_tenant_user_role_unique").on(t.tenantId, t.userId, t.qkRole),
]);

