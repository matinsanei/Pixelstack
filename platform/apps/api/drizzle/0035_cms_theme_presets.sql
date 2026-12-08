-- 0035: CMS theme presets (token set + starter layout per look)
-- Exactly one row may be is_default=true (partial unique backstop).
CREATE TABLE IF NOT EXISTS "cms_theme_presets" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" varchar(64) NOT NULL UNIQUE,
  "name" varchar(120) NOT NULL,
  "tokens" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "blocks" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "is_default" boolean NOT NULL DEFAULT false,
  "is_active" boolean NOT NULL DEFAULT true,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_cms_presets_slug" ON "cms_theme_presets" ("slug");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_cms_presets_single_default"
  ON "cms_theme_presets" ("is_default") WHERE "is_default" = true;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_cms_presets_default" ON "cms_theme_presets" ("is_default");
--> statement-breakpoint
-- Seed: two starter looks. Same starter blocks, different tokens —
-- presets are looks, not code.
INSERT INTO "cms_theme_presets" ("slug", "name", "tokens", "blocks", "is_default", "is_active")
SELECT 'starter', 'Starter',
  '{"primaryColor":"#7c3aed","secondaryColor":"#a78bfa","fontHeading":"vazirmatn","fontBody":"vazirmatn","radius":"lg","spacing":"comfortable"}'::jsonb,
  '[]'::jsonb, true, true
WHERE NOT EXISTS (SELECT 1 FROM "cms_theme_presets" WHERE "slug" = 'starter');
--> statement-breakpoint
INSERT INTO "cms_theme_presets" ("slug", "name", "tokens", "blocks", "is_default", "is_active")
SELECT 'minimal', 'Minimal',
  '{"primaryColor":"#111111","secondaryColor":"#6b7280","fontHeading":"inter","fontBody":"inter","radius":"sm","spacing":"compact"}'::jsonb,
  '[]'::jsonb, false, true
WHERE NOT EXISTS (SELECT 1 FROM "cms_theme_presets" WHERE "slug" = 'minimal');
