-- Add unique constraint on (tenant_id, user_id) to prevent duplicate memberships.
-- CONCURRENTLY avoids table lock — safe on a live system.
CREATE UNIQUE INDEX IF NOT EXISTS memberships_tenant_user_uidx
  ON "quickito"."memberships" (tenant_id, user_id);

