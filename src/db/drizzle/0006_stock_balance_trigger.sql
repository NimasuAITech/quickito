-- Trigger: maintain qk_stock_balances from qk_stock_ledger inserts.
-- The ledger is the single write path; balances derive automatically.
-- SECURITY: runs in the same transaction as the ledger insert, where
-- app.current_tenant_id is already set by withTenant(), so RLS on
-- qk_stock_balances is satisfied. We also set tenant_id explicitly from NEW.
CREATE OR REPLACE FUNCTION "quickito"."fn_qk_update_stock_balance"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO "quickito"."qk_stock_balances"
    (tenant_id, warehouse_id, item_id, available_qty, last_updated_at)
  VALUES
    (NEW.tenant_id, NEW.warehouse_id, NEW.item_id, NEW.quantity_change, now())
  ON CONFLICT (tenant_id, warehouse_id, item_id)
  DO UPDATE SET
    available_qty = "quickito"."qk_stock_balances".available_qty + NEW.quantity_change,
    last_updated_at = now();
  RETURN NEW;
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS "tr_qk_ledger_to_balances" ON "quickito"."qk_stock_ledger";--> statement-breakpoint
CREATE TRIGGER "tr_qk_ledger_to_balances"
AFTER INSERT ON "quickito"."qk_stock_ledger"
FOR EACH ROW EXECUTE FUNCTION "quickito"."fn_qk_update_stock_balance"();

