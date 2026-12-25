import { uuid, text, timestamp, unique, index, jsonb } from "drizzle-orm/pg-core";
import { learnity } from "@nimasu/db-core/schema";
import { tenants } from "@nimasu/db-core/schema";
import { qkInvoices } from "./billing";

// ── E-invoice request/response audit log ──────────────────────────────────────
// One row per IRP/GSP API call (generate IRN, cancel, generate e-way bill, etc.)
// Provides a full trace for debugging + compliance audit.

export const qkEinvoiceActionEnum = learnity.enum("qk_einvoice_action", [
  "generate_irn",
  "cancel_irn",
  "generate_eway",
  "cancel_eway",
  "get_einvoice",
]);

export const qkEinvoiceStatusEnum = learnity.enum("qk_einvoice_status", [
  "pending",
  "success",
  "failed",
]);

export const qkEinvoiceLog = learnity.table("qk_einvoice_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  invoiceId: uuid("invoice_id").notNull().references(() => qkInvoices.id, { onDelete: "cascade" }),
  action: qkEinvoiceActionEnum("action").notNull(),
  provider: text("provider").notNull().default("sandbox"),
  // Serialised request payload sent to the IRP (no credentials — scrubbed before insert).
  requestPayload: jsonb("request_payload"),
  // Serialised IRP response (IRN, ACK, signed QR, errors).
  responsePayload: jsonb("response_payload"),
  status: qkEinvoiceStatusEnum("status").notNull().default("pending"),
  errorCode: text("error_code"),
  errorMessage: text("error_message"),
  irn: text("irn"),
  ackNo: text("ack_no"),
  ewayBillNo: text("eway_bill_no"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  index("qk_einvoice_log_invoice_idx").on(t.tenantId, t.invoiceId),
  index("qk_einvoice_log_tenant_idx").on(t.tenantId),
]);

// ── GSP / IRP credentials (per-tenant) ───────────────────────────────────────
// Stores the tenant's IRP portal username + encrypted password + GSTIN used
// to authenticate against the IRP (NIC sandbox or live).
// `encryptedSecret` holds the password/OTP encrypted via platform-file-service
// or a similar secret store — never stored in plaintext.
// `mode` switches between sandbox (default) and live.

export const qkGspModeEnum = learnity.enum("qk_gsp_mode", ["sandbox", "live"]);

export const qkGspCredentials = learnity.table("qk_gsp_credentials", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id").notNull().references(() => tenants.id, { onDelete: "cascade" }),
  // GSP/IRP provider identifier (e.g. "nic", "karvy", "cygnet").
  provider: text("provider").notNull().default("nic"),
  mode: qkGspModeEnum("mode").notNull().default("sandbox"),
  // IRP portal credentials.
  irpUsername: text("irp_username").notNull(),
  // AES-256 encrypted password — key stored outside DB (env / KMS).
  encryptedPassword: text("encrypted_password").notNull(),
  // GSTIN used to authenticate (seller GSTIN from company profile).
  gstin: text("gstin").notNull(),
  // Client ID + secret for GSP OAuth (provider-specific; nullable for NIC direct).
  clientId: text("client_id"),
  encryptedClientSecret: text("encrypted_client_secret"),
  // Cached auth token + expiry — refreshed automatically before each call.
  authToken: text("auth_token"),
  authTokenExpiresAt: timestamp("auth_token_expires_at", { withTimezone: true }),
  lastTestedAt: timestamp("last_tested_at", { withTimezone: true }),
  lastTestPassed: text("last_test_passed"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [
  unique("qk_gsp_credentials_tenant_provider_unique").on(t.tenantId, t.provider),
]);

