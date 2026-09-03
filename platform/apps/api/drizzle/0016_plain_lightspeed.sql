CREATE TYPE "public"."logistics_origin_type" AS ENUM('warehouse', 'store', 'dropship');--> statement-breakpoint
CREATE TABLE "shipping_settings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" varchar(100) DEFAULT 'Primary Origin',
	"origin_type" "logistics_origin_type" DEFAULT 'warehouse',
	"is_active" boolean DEFAULT true,
	"origin_city_id" integer NOT NULL,
	"origin_city_name" varchar(100) NOT NULL,
	"origin_province_id" integer NOT NULL,
	"origin_province_name" varchar(100) NOT NULL,
	"postal_code" varchar(20) NOT NULL,
	"address_line1" text NOT NULL,
	"address_line2" text,
	"phone" varchar(20),
	"amadast_enabled" boolean DEFAULT true,
	"amadast_timeout_ms" integer DEFAULT 4000,
	"amadast_fallback_cost" integer DEFAULT 500000,
	"amadast_fallback_mode" varchar(20) DEFAULT 'fixed',
	"amadast_allow_couriers" jsonb DEFAULT '[13,4,18,26]'::jsonb,
	"amadast_extra_cost" integer DEFAULT 0,
	"amadast_extra_cost_percent" integer DEFAULT 0,
	"amadast_cod_enabled" boolean DEFAULT false,
	"free_shipping_threshold" integer DEFAULT 0,
	"post_max_weight" integer DEFAULT 30000,
	"post_base_price" integer DEFAULT 500000,
	"peyk_price" integer DEFAULT 800000,
	"tipax_enabled" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "idx_shipping_settings_is_active" ON "shipping_settings" USING btree ("is_active");--> statement-breakpoint
CREATE INDEX "idx_shipping_settings_city" ON "shipping_settings" USING btree ("origin_city_id");