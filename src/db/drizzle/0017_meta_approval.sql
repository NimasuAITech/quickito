ALTER TABLE "quickito"."qk_enquiries" ADD COLUMN IF NOT EXISTS "meta" jsonb;--> statement-breakpoint
ALTER TABLE "quickito"."qk_quotations" ADD COLUMN IF NOT EXISTS "approved_by" text;--> statement-breakpoint
ALTER TABLE "quickito"."qk_quotations" ADD COLUMN IF NOT EXISTS "approved_at" timestamptz;--> statement-breakpoint
UPDATE "quickito"."qk_quotations" SET "approved_at" = now() WHERE "status" <> 'draft';
