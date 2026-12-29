import { jsonb, uuid, text, timestamp, numeric, integer, boolean, unique, index } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants, users } from "@nimasu/db-core/schema";
import { qkParties } from "./parties";
import { qkSalesOrders, qkSoItems } from "./sales";

// ── Invoices ──────────────────────────────────────────────────────────────────

export const qkInvoiceStatusEnum = learnity.enum("qk_invoice_status", [
  "draft",
  "finalised",
  "cancelled",
]);

export const qkInvoices = learnity.table("qk_invoices", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  invoiceNo: text("invoice_no").notNull(),
  // Source SO when converted (null for standalone invoices).
  soId: uuid("so_id").references(() => qkSalesOrders.id, { onDelete: "set null" }),
  partyId: uuid("party_id").references(() => qkParties.id),
  status: qkInvoiceStatusEnum("status").notNull().default("draft"),
  invoiceDate: timestamp("invoice_date", { withTimezone: true }).notNull().defaultNow(),
  dueDate: timestamp("due_date", { withTimezone: true }),
  // GST: CGST+SGST when buyer and seller are in the same state; IGST otherwise.
  cgstTotal: numeric("cgst_total", { precision: 14, scale: 2 }).notNull().default("0"),
  sgstTotal: numeric("sgst_total", { precision: 14, scale: 2 }).notNull().default("0"),
  igstTotal: numeric("igst_total", { precision: 14, scale: 2 }).notNull().default("0"),
  subtotal: numeric("subtotal", { precision: 14, scale: 2 }).notNull().default("0"),
  taxTotal: numeric("tax_total", { precision: 14, scale: 2 }).notNull().default("0"),
  grandTotal: numeric("grand_total", { precision: 14, scale: 2 }).notNull().default("0"),
  // Outstanding amount reduces when payment is marked against this invoice.
  amountPaid: numeric("amount_paid", { precision: 14, scale: 2 }).notNull().default("0"),
  terms: text("terms"),
  notes: text("notes"),
  // P8 compliance fields — nullable here, populated by qk-compliance (Phase 8).
  irn: text("irn"),
  ackNo: text("ack_no"),
  ackDate: timestamp("ack_date", { withTimezone: true }),
  ewayBillNo: text("eway_bill_no"),
  ewayValidUpto: timestamp("eway_valid_upto", { withTimezone: true }),
  cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  cancelReason: text("cancel_reason"),
  meta: jsonb("meta").$type<Record<string, string>>(),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_invoices_tenant_no_unique").on(t.tenantId, t.invoiceNo),
  index("qk_invoices_tenant_idx").on(t.tenantId),
  index("qk_invoices_party_idx").on(t.tenantId, t.partyId),
  index("qk_invoices_so_idx").on(t.tenantId, t.soId),
]);

export const qkInvoiceItems = learnity.table("qk_invoice_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => qkInvoices.id, { onDelete: "cascade" }),
  soItemId: uuid("so_item_id").references(() => qkSoItems.id, { onDelete: "set null" }),
  description: text("description").notNull(),
  hsn: text("hsn"),
  qty: numeric("qty", { precision: 14, scale: 3 }).notNull().default("1"),
  uom: text("uom"),
  rate: numeric("rate", { precision: 14, scale: 2 }).notNull().default("0"),
  // Full GST rate (e.g. 18 = 18%). Split into CGST/SGST (9% each) or IGST (18%) by invoice header flag.
  taxRate: numeric("tax_rate", { precision: 5, scale: 2 }).notNull().default("0"),
  cgst: numeric("cgst", { precision: 14, scale: 2 }).notNull().default("0"),
  sgst: numeric("sgst", { precision: 14, scale: 2 }).notNull().default("0"),
  igst: numeric("igst", { precision: 14, scale: 2 }).notNull().default("0"),
  lineTotal: numeric("line_total", { precision: 14, scale: 2 }).notNull().default("0"),
  position: integer("position").notNull().default(0),
});

// ── Deliveries ────────────────────────────────────────────────────────────────

export const qkDeliveryStatusEnum = learnity.enum("qk_delivery_status", [
  "pending",
  "dispatched",
  "delivered",
  "cancelled",
]);

export const qkDeliveries = learnity.table("qk_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  deliveryNo: text("delivery_no").notNull(),
  soId: uuid("so_id").references(() => qkSalesOrders.id, { onDelete: "set null" }),
  invoiceId: uuid("invoice_id").references(() => qkInvoices.id, { onDelete: "set null" }),
  partyId: uuid("party_id").references(() => qkParties.id),
  status: qkDeliveryStatusEnum("status").notNull().default("pending"),
  deliveryDate: timestamp("delivery_date", { withTimezone: true }).notNull().defaultNow(),
  expectedDeliveryAt: timestamp("expected_delivery_at", { withTimezone: true }),
  deliveryAddress: text("delivery_address"),
  notes: text("notes"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_deliveries_tenant_no_unique").on(t.tenantId, t.deliveryNo),
  index("qk_deliveries_tenant_idx").on(t.tenantId),
  index("qk_deliveries_so_idx").on(t.tenantId, t.soId),
]);

// ── Dispatches ────────────────────────────────────────────────────────────────

export const qkDispatches = learnity.table("qk_dispatches", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  dispatchNo: text("dispatch_no").notNull(),
  deliveryId: uuid("delivery_id").references(() => qkDeliveries.id, { onDelete: "set null" }),
  vehicleNo: text("vehicle_no"),
  lrNo: text("lr_no"),
  transporterName: text("transporter_name"),
  dispatchedAt: timestamp("dispatched_at", { withTimezone: true }).notNull().defaultNow(),
  estimatedArrivalAt: timestamp("estimated_arrival_at", { withTimezone: true }),
  actualArrivalAt: timestamp("actual_arrival_at", { withTimezone: true }),
  notes: text("notes"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_dispatches_tenant_no_unique").on(t.tenantId, t.dispatchNo),
  index("qk_dispatches_tenant_idx").on(t.tenantId),
]);

// Join table allowing multiple deliveries in a single dispatch.
export const qkDispatchDeliveries = learnity.table("qk_dispatch_deliveries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  dispatchId: uuid("dispatch_id").notNull().references(() => qkDispatches.id, { onDelete: "cascade" }),
  deliveryId: uuid("delivery_id").notNull().references(() => qkDeliveries.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_dispatch_deliveries_unique").on(t.dispatchId, t.deliveryId),
  index("qk_dispatch_deliveries_tenant_idx").on(t.tenantId),
  index("qk_dispatch_deliveries_dispatch_idx").on(t.dispatchId),
  index("qk_dispatch_deliveries_delivery_idx").on(t.deliveryId),
]);

// ── Delivery notes (printed document accompanying dispatch) ───────────────────

export const qkDeliveryNotes = learnity.table("qk_delivery_notes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  dnNo: text("dn_no").notNull(),
  dispatchId: uuid("dispatch_id").references(() => qkDispatches.id, { onDelete: "set null" }),
  deliveryId: uuid("delivery_id").references(() => qkDeliveries.id, { onDelete: "set null" }),
  invoiceId: uuid("invoice_id").references(() => qkInvoices.id, { onDelete: "set null" }),
  printedAt: timestamp("printed_at", { withTimezone: true }),
  notes: text("notes"),
  createdBy: text("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_delivery_notes_tenant_no_unique").on(t.tenantId, t.dnNo),
]);

