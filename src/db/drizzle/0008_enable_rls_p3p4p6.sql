-- Enable RLS on Phase 3 (BoM), Phase 4 (Sales), Phase 6 (Purchase) tables — schema: quickito
-- BoM & Process
ALTER TABLE "quickito"."qk_machines_ref" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_machines_ref" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_tools" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_tools" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_processes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_processes" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_process_steps" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_process_steps" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_boms" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_boms" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_bom_components" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_bom_components" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
-- Sales Orders
ALTER TABLE "quickito"."qk_sales_orders" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_sales_orders" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_so_items" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_so_items" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);--> statement-breakpoint
ALTER TABLE "quickito"."qk_so_fulfillments" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "tenant_isolation" ON "quickito"."qk_so_fulfillments" USING (tenant_id = current_setting('app.current_tenant_id', true)::uuid);

