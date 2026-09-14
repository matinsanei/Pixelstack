CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_carts_metadata_gin" ON "carts" USING gin ("metadata" jsonb_path_ops);-->statement-breakpoint
CREATE INDEX CONCURRENTLY IF NOT EXISTS "idx_carts_has_saleor_checkout" ON "carts" ("last_activity" DESC) WHERE (metadata ? 'saleorCheckoutId');
