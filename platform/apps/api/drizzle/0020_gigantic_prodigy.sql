CREATE TABLE "financial_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"order_number" varchar(50) NOT NULL,
	"user_id" uuid,
	"event_type" varchar(60) NOT NULL,
	"amount" numeric(15, 2),
	"currency" varchar(3) DEFAULT 'IRR',
	"gateway_tx_id" varchar(255),
	"detail" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "idx_carts_metadata_gin";--> statement-breakpoint
DROP INDEX "idx_carts_has_saleor_checkout";--> statement-breakpoint
ALTER TABLE "financial_events" ADD CONSTRAINT "financial_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "financial_events" ADD CONSTRAINT "financial_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_financial_events_order_id" ON "financial_events" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_financial_events_user_id" ON "financial_events" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_financial_events_event_type_created_at" ON "financial_events" USING btree ("event_type","created_at");--> statement-breakpoint
CREATE INDEX "idx_financial_events_alerts" ON "financial_events" USING btree ("created_at") WHERE "financial_events"."event_type" IN ('auto_refund_failed', 'manual_refund_required', 'stuck_order_detected');