-- Idempotent schema convergence for saleor-rust against upstream Saleor DB migrations.
-- Ensures columns expected by saleor-rust entities exist even when the Python migrator
-- image is behind or ahead on optional fields.

ALTER TABLE IF EXISTS product_productvariantchannellisting
  ADD COLUMN IF NOT EXISTS is_available_for_purchase BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE IF EXISTS discount_promotion
  ADD COLUMN IF NOT EXISTS external_reference VARCHAR(250);

ALTER TABLE IF EXISTS app_app
  ADD COLUMN IF NOT EXISTS deprecation_reason TEXT;

ALTER TABLE IF EXISTS product_collection
  ADD COLUMN IF NOT EXISTS full_description JSONB;

ALTER TABLE IF EXISTS product_collectiontranslation
  ADD COLUMN IF NOT EXISTS full_description JSONB;

ALTER TABLE IF EXISTS product_category
  ADD COLUMN IF NOT EXISTS full_description JSONB;

ALTER TABLE IF EXISTS product_categorytranslation
  ADD COLUMN IF NOT EXISTS full_description JSONB;

ALTER TABLE IF EXISTS order_order
  ADD COLUMN IF NOT EXISTS base_subtotal_amount NUMERIC(20, 3) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS base_total_amount NUMERIC(20, 3) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS checkout_checkout
  ADD COLUMN IF NOT EXISTS base_subtotal_amount NUMERIC(20, 3) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS base_total_amount NUMERIC(20, 3) NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS webhook_webhook
  ADD COLUMN IF NOT EXISTS payload_generation VARCHAR(32) NOT NULL DEFAULT 'deferred';
