import { uuid, text, timestamp, boolean } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants } from "@nimasu/db-core/schema";

// Customers + suppliers share one master (a party can be both).
export const qkPartyKindEnum = learnity.enum("qk_party_kind", [
  "customer",
  "supplier",
  "both",
]);

export const qkParties = learnity.table("qk_parties", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  kind: qkPartyKindEnum("kind").notNull().default("customer"),
  name: text("name").notNull(),
  contactPerson: text("contact_person"),
  email: text("email"),
  phone: text("phone"),
  billingAddress: text("billing_address"),
  shippingAddress: text("shipping_address"),
  city: text("city"),
  state: text("state"),
  // Two-digit GST state code — drives CGST/SGST vs IGST on documents.
  stateCode: text("state_code"),
  pincode: text("pincode"),
  gstin: text("gstin"),
  pan: text("pan"),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

