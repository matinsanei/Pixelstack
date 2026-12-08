CREATE TABLE "app_settings" (
	"key" varchar(255) PRIMARY KEY NOT NULL,
	"value" text NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "failed_reconciliations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"order_number" varchar(50) NOT NULL,
	"total_amount" numeric(15, 2),
	"error_reason" text,
	"retry_count" integer DEFAULT 0,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "failed_reconciliations_order_id_unique" UNIQUE("order_id")
);
--> statement-breakpoint
DROP INDEX "idx_payment_transactions_gateway_tx_id";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "client_reference_id" varchar(100);--> statement-breakpoint
ALTER TABLE "failed_reconciliations" ADD CONSTRAINT "failed_reconciliations_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_failed_reconciliations_order_id" ON "failed_reconciliations" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_failed_reconciliations_created_at" ON "failed_reconciliations" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "idx_carts_last_activity" ON "carts" USING btree ("last_activity");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_payment_transactions_gateway_tx_id" ON "payment_transactions" USING btree ("gateway_tx_id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_client_reference_id_unique" UNIQUE("client_reference_id");