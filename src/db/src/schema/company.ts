import { uuid, text, timestamp, unique } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants } from "@nimasu/db-core/schema";

// Manufacturer / seller identity. One row per tenant. Rendered as the seller
// block on every quotation, PO, invoice, delivery note, and e-way bill.
export const qkCompanyProfile = learnity.table("qk_company_profile", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  legalName: text("legal_name").notNull(),
  tradeName: text("trade_name"),
  plantName: text("plant_name"),
  addressLine1: text("address_line1"),
  addressLine2: text("address_line2"),
  city: text("city"),
  state: text("state"),
  // Two-digit GST state code — decides CGST/SGST (intra) vs IGST (inter).
  stateCode: text("state_code"),
  pincode: text("pincode"),
  country: text("country").notNull().default("India"),
  gstin: text("gstin"),
  pan: text("pan"),
  phone: text("phone"),
  email: text("email"),
  website: text("website"),
  bankName: text("bank_name"),
  bankAccountNo: text("bank_account_no"),
  bankIfsc: text("bank_ifsc"),
  bankBranch: text("bank_branch"),
  // Default terms rendered at the foot of documents.
  defaultTerms: text("default_terms"),
  policies: text("policies"),
  // File-service ref to the uploaded logo (see platform-file-service).
  logoFileId: uuid("logo_file_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_company_profile_tenant_unique").on(t.tenantId),
]);

export const DEFAULT_COMPANY_TERMS = `1. Prices are valid for 30 days from the quotation date.
2. Taxes are charged as applicable.
3. Payment: 50% advance, balance before dispatch.
4. Delivery timelines start from order confirmation and advance receipt.
5. Freight and insurance are extra unless stated.
6. Payment due within 30 days.
7. Goods once sold will not be taken back.`;

