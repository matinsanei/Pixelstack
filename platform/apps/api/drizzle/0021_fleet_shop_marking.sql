ALTER TABLE "carts" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
CREATE INDEX "idx_carts_shop_id" ON "carts" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_orders_shop_id" ON "orders" USING btree ("shop_id");