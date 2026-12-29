DO $$ BEGIN
 CREATE TYPE "quickito"."qk_support_status" AS ENUM('open', 'in_progress', 'resolved', 'closed');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "quickito"."qk_support_tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"ticket_no" text NOT NULL,
	"user_id" text,
	"user_name" text,
	"user_email" text,
	"screen" text NOT NULL,
	"subject" text NOT NULL,
	"details" text NOT NULL,
	"screenshot_data" text,
	"status" "quickito"."qk_support_status" DEFAULT 'open' NOT NULL,
	"admin_response" text,
	"responded_by" text,
	"responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "qk_support_tickets_tenant_no_unique" UNIQUE("tenant_id","ticket_no")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_support_tickets" ADD CONSTRAINT "qk_support_tickets_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "quickito"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "quickito"."qk_support_tickets" ADD CONSTRAINT "qk_support_tickets_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "quickito"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "qk_support_tickets_tenant_idx" ON "quickito"."qk_support_tickets" USING btree ("tenant_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "qk_support_tickets_status_idx" ON "quickito"."qk_support_tickets" USING btree ("status");
--> statement-breakpoint
ALTER TABLE "quickito"."qk_support_tickets" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
DROP POLICY IF EXISTS tenant_isolation ON "quickito"."qk_support_tickets";
--> statement-breakpoint
CREATE POLICY tenant_isolation ON "quickito"."qk_support_tickets"
  USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid)
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true)::uuid);
