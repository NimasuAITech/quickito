-- Enable RLS on Phase 2 (Inventory) tables — schema: quickito
ALTER TABLE "quickito"."qk_movement_reasons" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_movement_reasons" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_stock_batches" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_stock_batches" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_stock_ledger" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_stock_ledger" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_stock_balances" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_stock_balances" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

