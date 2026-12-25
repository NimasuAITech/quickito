CREATE TABLE IF NOT EXISTS "quickito"."tenant_landing_configs" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "tenant_id" uuid NOT NULL UNIQUE REFERENCES "quickito"."tenants"("id") ON DELETE CASCADE,
  "headline" text,
  "tagline" text,
  "body_text" text,
  "cta_label" text,
  "cta_href" text,
  "published" boolean NOT NULL DEFAULT false,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);

