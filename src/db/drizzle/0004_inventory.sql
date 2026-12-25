CREATE TABLE IF NOT EXISTS "quickito"."qk_movement_reasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"code" text NOT NULL,
	"description" text,
	"movement_type" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qk_movement_reasons_tenant_code_unique" UNIQUE("tenant_id","code")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_stock_batches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"warehouse_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"batch_number" text NOT NULL,
	"quantity_available" numeric(14, 3) DEFAULT '0' NOT NULL,
	"inbound_date" date,
	"expiry_date" date,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qk_stock_batches_tenant_wh_item_batch_unique" UNIQUE("tenant_id","warehouse_id","item_id","batch_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_stock_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"warehouse_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"batch_id" uuid,
	"movement_type" text NOT NULL,
	"reason_id" uuid,
	"quantity_change" numeric(14, 3) NOT NULL,
	"reference_type" text,
	"reference_id" uuid,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_stock_balances" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"warehouse_id" uuid NOT NULL,
	"item_id" uuid NOT NULL,
	"available_qty" numeric(14, 3) DEFAULT '0' NOT NULL,
	"reserved_qty" numeric(14, 3) DEFAULT '0' NOT NULL,
	"damaged_qty" numeric(14, 3) DEFAULT '0' NOT NULL,
	"last_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qk_stock_balances_tenant_wh_item_unique" UNIQUE("tenant_id","warehouse_id","item_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "qk_stock_ledger_tenant_wh_item_idx" ON "quickito"."qk_stock_ledger" ("tenant_id","warehouse_id","item_id","created_at" DESC);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_movement_reasons" ADD CONSTRAINT "qk_movement_reasons_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_batches" ADD CONSTRAINT "qk_stock_batches_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_batches" ADD CONSTRAINT "qk_stock_batches_warehouse_id_qk_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "quickito"."qk_warehouses"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_batches" ADD CONSTRAINT "qk_stock_batches_item_id_qk_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "quickito"."qk_items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_ledger" ADD CONSTRAINT "qk_stock_ledger_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_ledger" ADD CONSTRAINT "qk_stock_ledger_warehouse_id_qk_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "quickito"."qk_warehouses"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_ledger" ADD CONSTRAINT "qk_stock_ledger_item_id_qk_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "quickito"."qk_items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_ledger" ADD CONSTRAINT "qk_stock_ledger_batch_id_qk_stock_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "quickito"."qk_stock_batches"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_ledger" ADD CONSTRAINT "qk_stock_ledger_reason_id_qk_movement_reasons_id_fk" FOREIGN KEY ("reason_id") REFERENCES "quickito"."qk_movement_reasons"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_ledger" ADD CONSTRAINT "qk_stock_ledger_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "quickito"."users"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_balances" ADD CONSTRAINT "qk_stock_balances_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_balances" ADD CONSTRAINT "qk_stock_balances_warehouse_id_qk_warehouses_id_fk" FOREIGN KEY ("warehouse_id") REFERENCES "quickito"."qk_warehouses"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_stock_balances" ADD CONSTRAINT "qk_stock_balances_item_id_qk_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "quickito"."qk_items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;

