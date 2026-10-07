-- 0031: Free tier (data-only migration — drizzle-kit generates DDL, not
-- data, so this seed ships as a hand-written SQL migration by convention).
--
-- The free plan is the funnel: one live free shop per email (enforced in
-- POST /api/hub/apply). Further shops require a paid plan.

INSERT INTO "shop_plans" ("slug", "name", "price_monthly", "currency", "max_products", "max_orders_monthly", "features", "sort_order")
VALUES
  ('free', 'Free', 0, 'IRT', 20, 100,
   '["Subdomain storefront (<slug>.artemify.cloud)", "Page-builder OR starter catalog", "Community support"]'::jsonb, 0)
ON CONFLICT ("slug") DO NOTHING;
