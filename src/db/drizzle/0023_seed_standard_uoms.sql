CREATE TABLE IF NOT EXISTS "quickito"."qk_uom" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"code" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "qk_uom_tenant_code_unique" UNIQUE("tenant_id","code")
);--> statement-breakpoint
INSERT INTO "quickito"."qk_uom" ("tenant_id", "code", "name")
SELECT t.id, u.code, u.name
FROM "quickito"."tenants" t
CROSS JOIN (VALUES
  ('PCS', 'Pieces'),
  ('NOS', 'Numbers'),
  ('KG', 'Kilograms'),
  ('MTR', 'Meters'),
  ('SET', 'Sets'),
  ('LOT', 'Lots'),
  ('BOX', 'Boxes')
) AS u(code, name)
ON CONFLICT ("tenant_id", "code") DO NOTHING;
