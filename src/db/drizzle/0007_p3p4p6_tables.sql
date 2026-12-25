-- P3 (BoM), P4 (Sales), P6 (Purchase) tables — schema: quickito.
-- Hand-authored to match src/db/src/schema/{bom,sales,purchase}.ts (the
-- drizzle generator can't run non-interactively due to learnity↔quickito
-- enum-rename drift). RLS for these is enabled in 0009.

-- ── Enums ────────────────────────────────────────────────────────────────────
CREATE TYPE "quickito"."qk_bom_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "quickito"."qk_sales_order_status" AS ENUM('draft', 'confirmed', 'in_production', 'ready', 'dispatched', 'closed', 'cancelled');--> statement-breakpoint
CREATE TYPE "quickito"."qk_purchase_request_status" AS ENUM('draft', 'submitted', 'ordered', 'cancelled');--> statement-breakpoint
CREATE TYPE "quickito"."qk_purchase_order_status" AS ENUM('draft', 'pending', 'approved', 'rejected', 'partially_received', 'received', 'cancelled');--> statement-breakpoint
CREATE TYPE "quickito"."qk_po_approval_decision" AS ENUM('submitted', 'approved', 'rejected');--> statement-breakpoint

-- ── P3: BoM & Process ────────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_machines_ref" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "code" text NOT NULL,
  "name" text NOT NULL,
  "location" text,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_machines_ref_tenant_code_unique" UNIQUE("tenant_id","code")
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_tools" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "code" text NOT NULL,
  "name" text NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_tools_tenant_code_unique" UNIQUE("tenant_id","code")
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_processes" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "code" text NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_processes_tenant_code_unique" UNIQUE("tenant_id","code")
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_process_steps" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "process_id" uuid NOT NULL REFERENCES "quickito"."qk_processes"("id") ON DELETE cascade,
  "seq" integer DEFAULT 1 NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "machine_ref_id" uuid REFERENCES "quickito"."qk_machines_ref"("id"),
  "setup_mins" integer DEFAULT 0 NOT NULL,
  "run_mins_per_unit" numeric(10,3) DEFAULT '0' NOT NULL,
  "position" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_boms" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "bom_no" text NOT NULL,
  "version" integer DEFAULT 1 NOT NULL,
  "item_id" uuid NOT NULL REFERENCES "quickito"."qk_items"("id"),
  "process_id" uuid REFERENCES "quickito"."qk_processes"("id") ON DELETE set null,
  "status" "quickito"."qk_bom_status" DEFAULT 'draft' NOT NULL,
  "output_qty" numeric(14,3) DEFAULT '1' NOT NULL,
  "uom" text,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_boms_tenant_no_ver_unique" UNIQUE("tenant_id","bom_no","version")
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_bom_components" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "bom_id" uuid NOT NULL REFERENCES "quickito"."qk_boms"("id") ON DELETE cascade,
  "item_id" uuid NOT NULL REFERENCES "quickito"."qk_items"("id"),
  "qty" numeric(14,3) DEFAULT '1' NOT NULL,
  "scrap_pct" numeric(5,2) DEFAULT '0' NOT NULL,
  "uom" text,
  "position" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint

-- ── P4: Sales Orders ─────────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_sales_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "so_no" text NOT NULL,
  "party_id" uuid REFERENCES "quickito"."qk_parties"("id"),
  "quotation_id" uuid REFERENCES "quickito"."qk_quotations"("id") ON DELETE set null,
  "status" "quickito"."qk_sales_order_status" DEFAULT 'draft' NOT NULL,
  "order_date" timestamp with time zone DEFAULT now() NOT NULL,
  "expected_dispatch_at" timestamp with time zone,
  "subtotal" numeric(14,2) DEFAULT '0' NOT NULL,
  "tax_total" numeric(14,2) DEFAULT '0' NOT NULL,
  "grand_total" numeric(14,2) DEFAULT '0' NOT NULL,
  "terms" text,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_sales_orders_tenant_no_unique" UNIQUE("tenant_id","so_no")
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_so_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "so_id" uuid NOT NULL REFERENCES "quickito"."qk_sales_orders"("id") ON DELETE cascade,
  "item_id" uuid REFERENCES "quickito"."qk_items"("id"),
  "description" text NOT NULL,
  "hsn" text,
  "qty" numeric(14,3) DEFAULT '1' NOT NULL,
  "uom" text,
  "rate" numeric(14,2) DEFAULT '0' NOT NULL,
  "tax_rate" numeric(5,2) DEFAULT '0' NOT NULL,
  "fulfilled_qty" numeric(14,3) DEFAULT '0' NOT NULL,
  "position" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_so_fulfillments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "so_id" uuid NOT NULL REFERENCES "quickito"."qk_sales_orders"("id") ON DELETE cascade,
  "so_item_id" uuid REFERENCES "quickito"."qk_so_items"("id") ON DELETE cascade,
  "qty" numeric(14,3) NOT NULL,
  "note" text,
  "fulfilled_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_by" text REFERENCES "quickito"."users"("id")
);--> statement-breakpoint

-- ── P6: Purchase ─────────────────────────────────────────────────────────────
CREATE TABLE "quickito"."qk_purchase_requests" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "pr_no" text NOT NULL,
  "status" "quickito"."qk_purchase_request_status" DEFAULT 'draft' NOT NULL,
  "source" text DEFAULT 'manual' NOT NULL,
  "needed_by" timestamp with time zone,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_purchase_requests_tenant_no_unique" UNIQUE("tenant_id","pr_no")
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_pr_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "pr_id" uuid NOT NULL REFERENCES "quickito"."qk_purchase_requests"("id") ON DELETE cascade,
  "item_id" uuid REFERENCES "quickito"."qk_items"("id"),
  "description" text NOT NULL,
  "qty" numeric(14,3) DEFAULT '1' NOT NULL,
  "uom" text,
  "position" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_purchase_orders" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "po_no" text NOT NULL,
  "supplier_id" uuid REFERENCES "quickito"."qk_parties"("id"),
  "pr_id" uuid REFERENCES "quickito"."qk_purchase_requests"("id") ON DELETE set null,
  "status" "quickito"."qk_purchase_order_status" DEFAULT 'draft' NOT NULL,
  "order_date" timestamp with time zone DEFAULT now() NOT NULL,
  "expected_by" timestamp with time zone,
  "subtotal" numeric(14,2) DEFAULT '0' NOT NULL,
  "tax_total" numeric(14,2) DEFAULT '0' NOT NULL,
  "grand_total" numeric(14,2) DEFAULT '0' NOT NULL,
  "terms" text,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_purchase_orders_tenant_no_unique" UNIQUE("tenant_id","po_no")
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_po_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "po_id" uuid NOT NULL REFERENCES "quickito"."qk_purchase_orders"("id") ON DELETE cascade,
  "item_id" uuid REFERENCES "quickito"."qk_items"("id"),
  "description" text NOT NULL,
  "hsn" text,
  "qty" numeric(14,3) DEFAULT '1' NOT NULL,
  "uom" text,
  "rate" numeric(14,2) DEFAULT '0' NOT NULL,
  "tax_rate" numeric(5,2) DEFAULT '0' NOT NULL,
  "received_qty" numeric(14,3) DEFAULT '0' NOT NULL,
  "position" integer DEFAULT 0 NOT NULL
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_po_approvals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "po_id" uuid NOT NULL REFERENCES "quickito"."qk_purchase_orders"("id") ON DELETE cascade,
  "decision" "quickito"."qk_po_approval_decision" NOT NULL,
  "level" integer DEFAULT 1 NOT NULL,
  "note" text,
  "decided_by" text REFERENCES "quickito"."users"("id"),
  "decided_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE TABLE "quickito"."qk_grn" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "grn_no" text NOT NULL,
  "po_id" uuid REFERENCES "quickito"."qk_purchase_orders"("id") ON DELETE set null,
  "supplier_id" uuid REFERENCES "quickito"."qk_parties"("id"),
  "warehouse_id" uuid NOT NULL REFERENCES "quickito"."qk_warehouses"("id"),
  "received_at" timestamp with time zone DEFAULT now() NOT NULL,
  "supplier_invoice_no" text,
  "notes" text,
  "created_by" text REFERENCES "quickito"."users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "qk_grn_tenant_no_unique" UNIQUE("tenant_id","grn_no")
);--> statement-breakpoint
CREATE INDEX "qk_grn_tenant_po_idx" ON "quickito"."qk_grn" ("tenant_id","po_id");--> statement-breakpoint
CREATE TABLE "quickito"."qk_grn_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "quickito"."tenants"("id") ON DELETE cascade,
  "grn_id" uuid NOT NULL REFERENCES "quickito"."qk_grn"("id") ON DELETE cascade,
  "po_item_id" uuid REFERENCES "quickito"."qk_po_items"("id") ON DELETE set null,
  "item_id" uuid REFERENCES "quickito"."qk_items"("id"),
  "description" text NOT NULL,
  "qty" numeric(14,3) NOT NULL,
  "uom" text,
  "position" integer DEFAULT 0 NOT NULL
);

