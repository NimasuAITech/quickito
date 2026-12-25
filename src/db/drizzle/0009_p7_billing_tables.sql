-- P7 (Billing & Dispatch) tables — schema: quickito.
-- Hand-authored to match src/db/src/schema/billing.ts.
-- RLS is appended at the bottom (same pattern as 0008_enable_rls_p3p4p6.sql).

-- ── Enums ─────────────────────────────────────────────────────────────────────
CREATE TYPE "quickito"."qk_invoice_status" AS ENUM('draft', 'finalised', 'cancelled');--> statement-breakpoint
CREATE TYPE "quickito"."qk_delivery_status" AS ENUM('pending', 'dispatched', 'delivered', 'cancelled');--> statement-breakpoint

-- ── Invoices ──────────────────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_invoices" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "invoice_no" text NOT NULL,
  "so_id" uuid REFERENCES "quickito"."qk_sales_orders"("id") ON DELETE set null,
  "party_id" uuid REFERENCES "quickito"."qk_parties"("id"),
  "status" "quickito"."qk_invoice_status" NOT NULL DEFAULT 'draft',
  "invoice_date" timestamp with time zone NOT NULL DEFAULT now(),
  "due_date" timestamp with time zone,
  "cgst_total" numeric(14,2) NOT NULL DEFAULT 0,
  "sgst_total" numeric(14,2) NOT NULL DEFAULT 0,
  "igst_total" numeric(14,2) NOT NULL DEFAULT 0,
  "subtotal" numeric(14,2) NOT NULL DEFAULT 0,
  "tax_total" numeric(14,2) NOT NULL DEFAULT 0,
  "grand_total" numeric(14,2) NOT NULL DEFAULT 0,
  "amount_paid" numeric(14,2) NOT NULL DEFAULT 0,
  "terms" text,
  "notes" text,
  "irn" text,
  "ack_no" text,
  "ack_date" timestamp with time zone,
  "eway_bill_no" text,
  "eway_valid_upto" timestamp with time zone,
  "cancelled_at" timestamp with time zone,
  "cancel_reason" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "qk_invoices_tenant_no_unique" UNIQUE("tenant_id","invoice_no")
);--> statement-breakpoint
CREATE INDEX "qk_invoices_tenant_idx" ON "quickito"."qk_invoices"("tenant_id");--> statement-breakpoint
CREATE INDEX "qk_invoices_party_idx" ON "quickito"."qk_invoices"("tenant_id","party_id");--> statement-breakpoint
CREATE INDEX "qk_invoices_so_idx" ON "quickito"."qk_invoices"("tenant_id","so_id");--> statement-breakpoint

CREATE TABLE "quickito"."qk_invoice_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "invoice_id" uuid NOT NULL REFERENCES "quickito"."qk_invoices"("id") ON DELETE cascade,
  "so_item_id" uuid REFERENCES "quickito"."qk_so_items"("id") ON DELETE set null,
  "description" text NOT NULL,
  "hsn" text,
  "qty" numeric(14,3) NOT NULL DEFAULT 1,
  "uom" text,
  "rate" numeric(14,2) NOT NULL DEFAULT 0,
  "tax_rate" numeric(5,2) NOT NULL DEFAULT 0,
  "cgst" numeric(14,2) NOT NULL DEFAULT 0,
  "sgst" numeric(14,2) NOT NULL DEFAULT 0,
  "igst" numeric(14,2) NOT NULL DEFAULT 0,
  "line_total" numeric(14,2) NOT NULL DEFAULT 0,
  "position" integer NOT NULL DEFAULT 0
);--> statement-breakpoint

-- ── Deliveries ────────────────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_deliveries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "delivery_no" text NOT NULL,
  "so_id" uuid REFERENCES "quickito"."qk_sales_orders"("id") ON DELETE set null,
  "invoice_id" uuid REFERENCES "quickito"."qk_invoices"("id") ON DELETE set null,
  "party_id" uuid REFERENCES "quickito"."qk_parties"("id"),
  "status" "quickito"."qk_delivery_status" NOT NULL DEFAULT 'pending',
  "delivery_date" timestamp with time zone NOT NULL DEFAULT now(),
  "expected_delivery_at" timestamp with time zone,
  "delivery_address" text,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "qk_deliveries_tenant_no_unique" UNIQUE("tenant_id","delivery_no")
);--> statement-breakpoint
CREATE INDEX "qk_deliveries_tenant_idx" ON "quickito"."qk_deliveries"("tenant_id");--> statement-breakpoint
CREATE INDEX "qk_deliveries_so_idx" ON "quickito"."qk_deliveries"("tenant_id","so_id");--> statement-breakpoint

-- ── Dispatches ────────────────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_dispatches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "dispatch_no" text NOT NULL,
  "delivery_id" uuid REFERENCES "quickito"."qk_deliveries"("id") ON DELETE set null,
  "vehicle_no" text,
  "lr_no" text,
  "transporter_name" text,
  "dispatched_at" timestamp with time zone NOT NULL DEFAULT now(),
  "estimated_arrival_at" timestamp with time zone,
  "actual_arrival_at" timestamp with time zone,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  "updated_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "qk_dispatches_tenant_no_unique" UNIQUE("tenant_id","dispatch_no")
);--> statement-breakpoint
CREATE INDEX "qk_dispatches_tenant_idx" ON "quickito"."qk_dispatches"("tenant_id");--> statement-breakpoint

-- ── Delivery notes ────────────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_delivery_notes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "dn_no" text NOT NULL,
  "dispatch_id" uuid REFERENCES "quickito"."qk_dispatches"("id") ON DELETE set null,
  "delivery_id" uuid REFERENCES "quickito"."qk_deliveries"("id") ON DELETE set null,
  "invoice_id" uuid REFERENCES "quickito"."qk_invoices"("id") ON DELETE set null,
  "printed_at" timestamp with time zone,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT "qk_delivery_notes_tenant_no_unique" UNIQUE("tenant_id","dn_no")
);--> statement-breakpoint

-- ── RLS ───────────────────────────────────────────────────────────────────────
ALTER TABLE "quickito"."qk_invoices" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quickito"."qk_invoice_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quickito"."qk_deliveries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quickito"."qk_dispatches" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "quickito"."qk_delivery_notes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint

CREATE POLICY "tenant_isolation" ON "quickito"."qk_invoices"
  USING ("tenant_id" = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_invoice_items"
  USING ("tenant_id" = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_deliveries"
  USING ("tenant_id" = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_dispatches"
  USING ("tenant_id" = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_delivery_notes"
  USING ("tenant_id" = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint

