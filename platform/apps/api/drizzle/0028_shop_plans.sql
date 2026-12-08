CREATE TABLE "shop_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(64) NOT NULL,
	"name" varchar(200) NOT NULL,
	"price_monthly" integer DEFAULT 0 NOT NULL,
	"currency" varchar(8) DEFAULT 'IRT' NOT NULL,
	"max_products" integer,
	"max_orders_monthly" integer,
	"features" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "shop_plans_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "hub_applications" ADD COLUMN "plan_slug" varchar(64);--> statement-breakpoint
CREATE UNIQUE INDEX "idx_shop_plans_slug" ON "shop_plans" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_shop_plans_active" ON "shop_plans" USING btree ("is_active");--> statement-breakpoint
-- Seed data (drizzle-kit generates DDL only — data ships here, idempotent).
-- Prices are operator-editable rows: change amounts/currency in SQL, no code
-- deploy needed.
INSERT INTO "shop_plans" ("slug", "name", "price_monthly", "currency", "max_products", "max_orders_monthly", "features", "sort_order")
VALUES
  ('starter', 'Starter', 990000, 'IRT', 100, 500,
   '["Subdomain storefront (<slug>.artemify.cloud)", "Saleor catalog engine", "ZarinPal checkout", "Email notifications"]'::jsonb, 10),
  ('growth', 'Growth', 2490000, 'IRT', 1000, 5000,
   '["Everything in Starter", "Custom domain + SEO indexing", "Dedicated Saleor worker + database", "Priority reconciliation", "SMS notifications"]'::jsonb, 20),
  ('business', 'Business', 5900000, 'IRT', NULL, NULL,
   '["Everything in Growth", "Multi-staff roles", "Advanced analytics", "Dedicated support"]'::jsonb, 30)
ON CONFLICT ("slug") DO NOTHING;