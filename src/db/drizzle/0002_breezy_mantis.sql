CREATE TYPE "quickito"."qk_enquiry_status" AS ENUM('new', 'in_progress', 'quoted', 'won', 'lost');--> statement-breakpoint
CREATE TYPE "quickito"."qk_quotation_status" AS ENUM('draft', 'sent', 'accepted', 'rejected', 'expired');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_enquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"enquiry_no" text NOT NULL,
	"party_id" uuid,
	"contact_name" text,
	"subject" text NOT NULL,
	"details" text,
	"status" "quickito"."qk_enquiry_status" DEFAULT 'new' NOT NULL,
	"source" text,
	"expected_value" numeric(14, 2),
	"next_follow_up_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qk_enquiries_tenant_no_unique" UNIQUE("tenant_id","enquiry_no")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_enquiry_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"item_id" uuid,
	"description" text NOT NULL,
	"qty" numeric(14, 3) DEFAULT '1' NOT NULL,
	"uom" text,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_followups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"enquiry_id" uuid NOT NULL,
	"note" text NOT NULL,
	"due_at" timestamp with time zone,
	"done_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_quotation_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"quotation_id" uuid NOT NULL,
	"item_id" uuid,
	"description" text NOT NULL,
	"hsn" text,
	"qty" numeric(14, 3) DEFAULT '1' NOT NULL,
	"uom" text,
	"rate" numeric(14, 2) DEFAULT '0' NOT NULL,
	"tax_rate" numeric(5, 2) DEFAULT '0' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_quotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"quotation_no" text NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"enquiry_id" uuid,
	"party_id" uuid,
	"status" "quickito"."qk_quotation_status" DEFAULT 'draft' NOT NULL,
	"quote_date" timestamp with time zone DEFAULT now() NOT NULL,
	"valid_till" timestamp with time zone,
	"subtotal" numeric(14, 2) DEFAULT '0' NOT NULL,
	"tax_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"grand_total" numeric(14, 2) DEFAULT '0' NOT NULL,
	"terms" text,
	"notes" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qk_quotations_tenant_no_ver_unique" UNIQUE("tenant_id","quotation_no","version")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_enquiries" ADD CONSTRAINT "qk_enquiries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_enquiries" ADD CONSTRAINT "qk_enquiries_party_id_qk_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "quickito"."qk_parties"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_enquiries" ADD CONSTRAINT "qk_enquiries_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "quickito"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_enquiry_items" ADD CONSTRAINT "qk_enquiry_items_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_enquiry_items" ADD CONSTRAINT "qk_enquiry_items_enquiry_id_qk_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "quickito"."qk_enquiries"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_enquiry_items" ADD CONSTRAINT "qk_enquiry_items_item_id_qk_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "quickito"."qk_items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_followups" ADD CONSTRAINT "qk_followups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_followups" ADD CONSTRAINT "qk_followups_enquiry_id_qk_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "quickito"."qk_enquiries"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_followups" ADD CONSTRAINT "qk_followups_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "quickito"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_quotation_items" ADD CONSTRAINT "qk_quotation_items_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_quotation_items" ADD CONSTRAINT "qk_quotation_items_quotation_id_qk_quotations_id_fk" FOREIGN KEY ("quotation_id") REFERENCES "quickito"."qk_quotations"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_quotation_items" ADD CONSTRAINT "qk_quotation_items_item_id_qk_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "quickito"."qk_items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_quotations" ADD CONSTRAINT "qk_quotations_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_quotations" ADD CONSTRAINT "qk_quotations_enquiry_id_qk_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "quickito"."qk_enquiries"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_quotations" ADD CONSTRAINT "qk_quotations_party_id_qk_parties_id_fk" FOREIGN KEY ("party_id") REFERENCES "quickito"."qk_parties"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_quotations" ADD CONSTRAINT "qk_quotations_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "quickito"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

