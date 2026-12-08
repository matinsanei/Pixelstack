CREATE TYPE "public"."gateway_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TYPE "public"."payment_tx_status" AS ENUM('pending', 'processing', 'success', 'failed', 'refunded');--> statement-breakpoint
CREATE TABLE "payment_gateways" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"description" text,
	"icon" varchar(500),
	"is_active" boolean DEFAULT true,
	"config" jsonb DEFAULT '{}'::jsonb,
	"supported_currencies" jsonb DEFAULT '["USD"]'::jsonb,
	"supports" jsonb DEFAULT '{"refund":false,"partialRefund":false,"recurring":false}'::jsonb,
	"sort_order" integer DEFAULT 0,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "payment_gateways_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "payment_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"gateway_id" uuid NOT NULL,
	"gateway_tx_id" varchar(255),
	"amount" numeric(15, 2) NOT NULL,
	"currency" varchar(3) DEFAULT 'USD',
	"status" "payment_tx_status" DEFAULT 'pending',
	"redirect_url" text,
	"callback_url" text,
	"gateway_response" jsonb DEFAULT '{}'::jsonb,
	"error_message" text,
	"paid_at" timestamp,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "payment_webhooks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"gateway_id" uuid NOT NULL,
	"transaction_id" uuid,
	"event" varchar(100) NOT NULL,
	"payload" jsonb DEFAULT '{}'::jsonb,
	"processed_at" timestamp DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_transactions" ADD CONSTRAINT "payment_transactions_gateway_id_payment_gateways_id_fk" FOREIGN KEY ("gateway_id") REFERENCES "public"."payment_gateways"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_webhooks" ADD CONSTRAINT "payment_webhooks_gateway_id_payment_gateways_id_fk" FOREIGN KEY ("gateway_id") REFERENCES "public"."payment_gateways"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payment_webhooks" ADD CONSTRAINT "payment_webhooks_transaction_id_payment_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."payment_transactions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_payment_gateways_slug" ON "payment_gateways" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_payment_gateways_is_active" ON "payment_gateways" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_payment_transactions_order_id" ON "payment_transactions" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "idx_payment_transactions_gateway_id" ON "payment_transactions" USING btree ("gateway_id");--> statement-breakpoint
CREATE INDEX "idx_payment_transactions_status" ON "payment_transactions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_payment_transactions_gateway_tx_id" ON "payment_transactions" USING btree ("gateway_tx_id");--> statement-breakpoint
CREATE INDEX "idx_payment_webhooks_gateway_id" ON "payment_webhooks" USING btree ("gateway_id");--> statement-breakpoint
CREATE INDEX "idx_payment_webhooks_transaction_id" ON "payment_webhooks" USING btree ("transaction_id");