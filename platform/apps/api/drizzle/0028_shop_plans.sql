-- 0028: Shop plans (hub pricing) + application plan selection.
--
-- shop_plans is a PLATFORM table (no shop_id, no RLS): plans are the same
-- catalog for every applicant. GET /api/hub/plans reads it publicly.
-- Prices are operator-editable rows — the seed below is a starting point,
-- change amounts/currency in SQL, no code deploy needed.

CREATE TABLE IF NOT EXISTS "shop_plans" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "slug" varchar(64) NOT NULL UNIQUE,
  "name" varchar(200) NOT NULL,
  -- Monthly price in minor units of "currency" (e.g. IRT rial).
  "price_monthly" integer NOT NULL DEFAULT 0,
  "currency" varchar(8) NOT NULL DEFAULT 'IRT',
  "max_products" integer,
  "max_orders_monthly" integer,
  "features" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "is_active" boolean NOT NULL DEFAULT true,
  "sort_order" integer NOT NULL DEFAULT 0,
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now()
);

INSERT INTO "shop_plans" ("slug", "name", "price_monthly", "currency", "max_products", "max_orders_monthly", "features", "sort_order")
VALUES
  ('starter', 'Starter', 990000, 'IRT', 100, 500,
   '["Subdomain storefront (<slug>.artemify.cloud)", "Saleor catalog engine", "ZarinPal checkout", "Email notifications"]'::jsonb, 10),
  ('growth', 'Growth', 2490000, 'IRT', 1000, 5000,
   '["Everything in Starter", "Custom domain + SEO indexing", "Dedicated Saleor worker + database", "Priority reconciliation", "SMS notifications"]'::jsonb, 20),
  ('business', 'Business', 5900000, 'IRT', NULL, NULL,
   '["Everything in Growth", "Multi-staff roles", "Advanced analytics", "Dedicated support"]'::jsonb, 30)
ON CONFLICT ("slug") DO NOTHING;

-- Which plan the applicant chose (NULL = undecided / legacy rows).
ALTER TABLE "hub_applications"
  ADD COLUMN IF NOT EXISTS "plan_slug" varchar(64) REFERENCES "shop_plans"("slug");
