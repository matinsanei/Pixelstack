-- Migration: 0014_voucher_discount
-- Adds voucher/promo-code support to the carts and orders tables.
-- No existing column is dropped or altered.

-- 1. Cart-level voucher columns
ALTER TABLE "carts" ADD COLUMN IF NOT EXISTS "voucher_code" varchar(100);--> statement-breakpoint
ALTER TABLE "carts" ADD COLUMN IF NOT EXISTS "voucher_discount_amount" numeric(15, 2) DEFAULT '0';--> statement-breakpoint
ALTER TABLE "carts" ADD COLUMN IF NOT EXISTS "voucher_discount_type" varchar(20);--> statement-breakpoint

-- 2. Index for quick cart lookups by voucher_code
CREATE INDEX IF NOT EXISTS "idx_carts_voucher_code" ON "carts" ("voucher_code");--> statement-breakpoint

-- 3. Orders: add voucher_code for audit trail (no index — low-cardinality column)
ALTER TABLE "orders" ADD COLUMN IF NOT EXISTS "voucher_code" varchar(100);
