-- Add unique constraint on (tenant_id, module_id) to allow safe upserts in installModule().
-- Step 1: build the index without locking the table.
CREATE UNIQUE INDEX IF NOT EXISTS tenant_modules_tenant_module_uidx
  ON "quickito"."tenant_modules" (tenant_id, module_id);

-- Step 2: promote the index to a named constraint (zero-downtime; uses the pre-built index).
ALTER TABLE "quickito"."tenant_modules"
  ADD CONSTRAINT tenant_modules_tenant_module_uidx
  UNIQUE USING INDEX tenant_modules_tenant_module_uidx;

