ALTER TABLE "quickito"."qk_so_items" ADD COLUMN IF NOT EXISTS "list_rate" numeric(14,2);--> statement-breakpoint
ALTER TABLE "quickito"."qk_so_items" ADD COLUMN IF NOT EXISTS "discount_pct" numeric(5,2) NOT NULL DEFAULT 0;
