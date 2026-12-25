-- P8 (GST / E-invoice / E-way-bill) compliance tables — schema: quickito.
-- Hand-authored to match src/db/src/schema/compliance.ts.
-- No changes to existing tables — only new qk_einvoice_log and qk_gsp_credentials.

-- ── Enums ─────────────────────────────────────────────────────────────────────
CREATE TYPE "quickito"."qk_einvoice_action" AS ENUM(
  'generate_irn', 'cancel_irn', 'generate_eway', 'cancel_eway', 'get_einvoice'
);--> statement-breakpoint
CREATE TYPE "quickito"."qk_einvoice_status" AS ENUM('pending', 'success', 'failed');--> statement-breakpoint
CREATE TYPE "quickito"."qk_gsp_mode" AS ENUM('sandbox', 'live');--> statement-breakpoint

-- ── E-invoice audit log ───────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_einvoice_log" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "invoice_id" uuid NOT NULL REFERENCES "quickito"."qk_invoices"("id") ON DELETE cascade,
  "action" "quickito"."qk_einvoice_action" NOT NULL,
  "provider" text NOT NULL DEFAULT 'sandbox',
  "request_payload" jsonb,
  "response_payload" jsonb,
  "status" "quickito"."qk_einvoice_status" NOT NULL DEFAULT 'pending',
  "error_code" text,
  "error_message" text,
  "irn" text,
  "ack_no" text,
  "eway_bill_no" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now()
);--> statement-breakpoint
CREATE INDEX "qk_einvoice_log_invoice_idx" ON "quickito"."qk_einvoice_log"("tenant_id","invoice_id");--> statement-breakpoint
CREATE INDEX "qk_einvoice_log_tenant_idx" ON "quickito"."qk_einvoice_log"("tenant_id");--> statement-breakpoint

-- ── GSP / IRP credentials ─────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_gsp_credentials" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "provider" text NOT NULL DEFAULT 'nic',
  "mode" "quickito"."qk_gsp_mode" NOT NULL DEFAULT 'sandbox',
  "irp_username" text NOT NULL,
  "encrypted_password" text NOT NULL,
  "gstin" text NOT NULL,
  "client_id" text,
  "encrypted_client_secret" text,
  "auth_token" text,
  "auth_token_expires_at" timestamp with time zone,
  "last_tested_at" timestamp with time zone,
  "last_test_passed" text,
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "qk_gsp_credentials_tenant_provider_unique" UNIQUE("tenant_id","provider")
);--> statement-breakpoint

-- ── RLS ───────────────────────────────────────────────────────────────────────
ALTER TABLE "quickito"."qk_einvoice_log" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quickito"."qk_gsp_credentials" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE POLICY "tenant_isolation" ON "quickito"."qk_einvoice_log"
  USING ("tenant_id" = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_gsp_credentials"
  USING ("tenant_id" = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint

