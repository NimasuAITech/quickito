CREATE TABLE IF NOT EXISTS "quickito"."qk_dispatch_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"dispatch_id" uuid NOT NULL,
	"delivery_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qk_dispatch_deliveries_unique" UNIQUE("dispatch_id","delivery_id")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_dispatch_deliveries" ADD CONSTRAINT "qk_dispatch_deliveries_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_dispatch_deliveries" ADD CONSTRAINT "qk_dispatch_deliveries_dispatch_id_qk_dispatches_id_fk" FOREIGN KEY ("dispatch_id") REFERENCES "quickito"."qk_dispatches"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_dispatch_deliveries" ADD CONSTRAINT "qk_dispatch_deliveries_delivery_id_qk_deliveries_id_fk" FOREIGN KEY ("delivery_id") REFERENCES "quickito"."qk_deliveries"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "qk_dispatch_deliveries_tenant_idx" ON "quickito"."qk_dispatch_deliveries" USING btree ("tenant_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "qk_dispatch_deliveries_dispatch_idx" ON "quickito"."qk_dispatch_deliveries" USING btree ("dispatch_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "qk_dispatch_deliveries_delivery_idx" ON "quickito"."qk_dispatch_deliveries" USING btree ("delivery_id");
--> statement-breakpoint
ALTER TABLE "quickito"."qk_dispatch_deliveries" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON "quickito"."qk_dispatch_deliveries";
--> statement-breakpoint
CREATE POLICY tenant_isolation ON "quickito"."qk_dispatch_deliveries"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
--> statement-breakpoint
INSERT INTO "quickito"."qk_dispatch_deliveries" ("tenant_id", "dispatch_id", "delivery_id")
SELECT "tenant_id", "id", "delivery_id"
FROM "quickito"."qk_dispatches"
WHERE "delivery_id" IS NOT NULL
ON CONFLICT ("dispatch_id", "delivery_id") DO NOTHING;
