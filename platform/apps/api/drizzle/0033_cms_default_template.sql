-- 0033: CMS default template (operator-managed starter homepage)
-- Platform-wide table (no tenant columns). Exactly one row has
-- is_active=true at a time; enforced by a partial unique index so two
-- admins saving concurrently can't activate two templates.
CREATE TABLE IF NOT EXISTS "cms_default_templates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "name" varchar(120) NOT NULL,
  "blocks" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "is_active" boolean NOT NULL DEFAULT false,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "idx_cms_templates_single_active"
  ON "cms_default_templates" ("is_active") WHERE "is_active" = true;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_cms_templates_active"
  ON "cms_default_templates" ("is_active");
--> statement-breakpoint
-- Seed: starter homepage (hero carousel + featured products + promo banner).
-- Every new shop is born with this until the operator changes it.
INSERT INTO "cms_default_templates" ("name", "blocks", "is_active")
SELECT 'Starter storefront',
  '[
    {"blockType":"heroCarousel","heroslider":[{"title":"Welcome to your new store","subtitle":"This homepage was created automatically — edit it in CMS → Pages → home.","link":"/products"}]},
    {"blockType":"featuredProducts","title":"Featured products","subtitle":"","prod_id":[]},
    {"blockType":"promotionalBanner","title":"Opening offer","subtitle":"Free delivery on first orders","button_text":"See all","button_link":"/products"}
  ]'::jsonb,
  true
WHERE NOT EXISTS (SELECT 1 FROM "cms_default_templates" WHERE "is_active" = true);
