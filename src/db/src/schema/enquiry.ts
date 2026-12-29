import { jsonb, uuid, text, timestamp, numeric, integer, unique } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants, users } from "@nimasu/db-core/schema";
import { qkParties } from "./parties";
import { qkItems } from "./items";

// ── Enquiries ─────────────────────────────────────────────────────────────────
export const qkEnquiryStatusEnum = learnity.enum("qk_enquiry_status", [
  "new",
  "in_progress",
  "quoted",
  "won",
  "lost",
]);

export const qkEnquiries = learnity.table("qk_enquiries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  enquiryNo: text("enquiry_no").notNull(),
  partyId: uuid("party_id").references(() => qkParties.id),
  contactName: text("contact_name"),
  subject: text("subject").notNull(),
  details: text("details"),
  status: qkEnquiryStatusEnum("status").notNull().default("new"),
  source: text("source"),
  expectedValue: numeric("expected_value", { precision: 14, scale: 2 }),
  nextFollowUpAt: timestamp("next_follow_up_at", { withTimezone: true }),
  meta: jsonb("meta").$type<Record<string, string>>(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_enquiries_tenant_no_unique").on(t.tenantId, t.enquiryNo),
]);

export const qkEnquiryItems = learnity.table("qk_enquiry_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  enquiryId: uuid("enquiry_id").notNull().references(() => qkEnquiries.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").references(() => qkItems.id),
  description: text("description").notNull(),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull().default("1"),
  uom: text("uom"),
  meta: jsonb("meta").$type<Record<string, string>>(),
  position: integer("position").notNull().default(0),
});

// ── Follow-ups ──────────────────────────────────────────────────────────────
export const qkFollowups = learnity.table("qk_followups", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  enquiryId: uuid("enquiry_id").notNull().references(() => qkEnquiries.id, { onDelete: "cascade" }),
  note: text("note").notNull(),
  dueAt: timestamp("due_at", { withTimezone: true }),
  doneAt: timestamp("done_at", { withTimezone: true }),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ── Quotations ────────────────────────────────────────────────────────────────
export const qkQuotationStatusEnum = learnity.enum("qk_quotation_status", [
  "draft",
  "sent",
  "accepted",
  "rejected",
  "expired",
]);

export const qkQuotations = learnity.table("qk_quotations", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  quotationNo: text("quotation_no").notNull(),
  version: integer("version").notNull().default(1),
  enquiryId: uuid("enquiry_id").references(() => qkEnquiries.id, { onDelete: "set null" }),
  partyId: uuid("party_id").references(() => qkParties.id),
  status: qkQuotationStatusEnum("status").notNull().default("draft"),
  quoteDate: timestamp("quote_date", { withTimezone: true }).notNull().defaultNow(),
  validTill: timestamp("valid_till", { withTimezone: true }),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 14, scale: 2 }).notNull().default("0"),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull().default("0"),
  terms: text("terms"),
  notes: text("notes"),
  approvedBy: text("approved_by"),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  meta: jsonb("meta").$type<Record<string, string>>(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_quotations_tenant_no_ver_unique").on(t.tenantId, t.quotationNo, t.version),
]);

export const qkQuotationItems = learnity.table("qk_quotation_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  quotationId: uuid("quotation_id").notNull().references(() => qkQuotations.id, { onDelete: "cascade" }),
  itemId: uuid("item_id").references(() => qkItems.id),
  description: text("description").notNull(),
  hsn: text("hsn"),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull().default("1"),
  uom: text("uom"),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull().default("0"),
  taxRate: numeric("tax_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  position: integer("position").notNull().default(0),
});

