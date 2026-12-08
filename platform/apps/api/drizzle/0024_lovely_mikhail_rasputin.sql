CREATE TABLE "shop_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"shop_id" varchar(64) NOT NULL,
	"role" varchar(50) DEFAULT 'customer' NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "addresses" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "click_events" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "failed_reconciliations" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "financial_events" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "order_items" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "order_status_history" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "payment_webhooks" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "printer_agents" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "product_metadata" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket_attachments" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "ticket_comments" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "tickets" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "user_roles" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "wallet_transactions" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "wallets" ADD COLUMN "shop_id" varchar(64) DEFAULT 'default' NOT NULL;--> statement-breakpoint
ALTER TABLE "shop_members" ADD CONSTRAINT "shop_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_shop_members_user_shop" ON "shop_members" USING btree ("user_id","shop_id");--> statement-breakpoint
CREATE INDEX "idx_shop_members_shop" ON "shop_members" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_addresses_shop_id" ON "addresses" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_click_events_shop_id" ON "click_events" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_events_shop_id" ON "events" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_failed_reconciliations_shop_id" ON "failed_reconciliations" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_financial_events_shop_id" ON "financial_events" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_order_items_shop_id" ON "order_items" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_order_status_history_shop_id" ON "order_status_history" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_payment_transactions_shop_id" ON "payment_transactions" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_payment_webhooks_shop_id" ON "payment_webhooks" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_printer_agents_shop_id" ON "printer_agents" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_product_metadata_shop_id" ON "product_metadata" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_reviews_shop_id" ON "reviews" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_sessions_shop_id" ON "sessions" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_shipping_settings_shop_id" ON "shipping_settings" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_ticket_attachments_shop_id" ON "ticket_attachments" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_ticket_comments_shop_id" ON "ticket_comments" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_tickets_shop_id" ON "tickets" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_user_roles_shop_id" ON "user_roles" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_users_shop_id" ON "users" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_wallet_transactions_shop_id" ON "wallet_transactions" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_wallets_shop_id" ON "wallets" USING btree ("shop_id");--> statement-breakpoint
-- ========================================
-- 🏢 MULTI-TENANCY Phase 1: Row-Level Security
-- Every domain table is locked to app.current_shop (set per transaction
-- with SET LOCAL by the API). FORCE = policies apply even to the table
-- owner (the app connects as owner via PgBouncer). Missing setting →
-- current_setting(..., true) returns NULL → zero rows (fail-closed).
-- OPS RULE: any manual/admin SQL touching these tables must first run:
--   SET LOCAL app.current_shop = '<shop>' (inside a transaction).
-- ========================================
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'users','sessions','product_metadata','events','click_events',
    'addresses','wallets','wallet_transactions','orders','order_items',
    'order_status_history','printer_agents','tickets','ticket_comments',
    'ticket_attachments','catalog_items','media_assets','reviews','carts',
    'payment_transactions','payment_webhooks','failed_reconciliations',
    'financial_events','shipping_settings','user_roles','shop_members'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I ' ||
      'USING (shop_id = current_setting(%L, true)) ' ||
      'WITH CHECK (shop_id = current_setting(%L, true))',
      t, 'app.current_shop', 'app.current_shop'
    );
  END LOOP;
END $$;