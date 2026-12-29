ALTER TABLE "quickito"."qk_quotations" ADD COLUMN IF NOT EXISTS "meta" jsonb;--> statement-breakpoint
ALTER TABLE "quickito"."qk_sales_orders" ADD COLUMN IF NOT EXISTS "meta" jsonb;
