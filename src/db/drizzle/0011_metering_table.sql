-- Create meter_usage_events in the quickito schema (used by withApiGuard -> recordMetric)
CREATE TABLE IF NOT EXISTS "quickito"."meter_usage_events" (
  "id"         uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id"  uuid        NOT NULL,
  "module_id"  text        NOT NULL,
  "metric"     text        NOT NULL,
  "value"      numeric(18, 4) DEFAULT 1,
  "metadata"   jsonb       DEFAULT '{}',
  "created_at" timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "meter_usage_events_tenant_module_idx"
  ON "quickito"."meter_usage_events" ("tenant_id", "module_id", "created_at" DESC);

