import { uuid, text, timestamp, index, unique } from "drizzle-orm/pg-core";
import { learnity, tenants, users } from "@nimasu/db-core/schema";

export const qkSupportStatusEnum = learnity.enum("qk_support_status", [
  "open",
  "in_progress",
  "resolved",
  "closed",
]);

export const qkSupportTickets = learnity.table("qk_support_tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  ticketNo: text("ticket_no").notNull(),
  userId: text("user_id").references(() => users.id, { onDelete: "set null" }),
  userName: text("user_name"),
  userEmail: text("user_email"),
  screen: text("screen").notNull(),
  subject: text("subject").notNull(),
  details: text("details").notNull(),
  screenshotData: text("screenshot_data"),
  status: qkSupportStatusEnum("status").notNull().default("open"),
  adminResponse: text("admin_response"),
  respondedBy: text("responded_by"),
  respondedAt: timestamp("responded_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_support_tickets_tenant_no_unique").on(t.tenantId, t.ticketNo),
  index("qk_support_tickets_tenant_idx").on(t.tenantId),
  index("qk_support_tickets_status_idx").on(t.status),
]);
