ALTER TABLE "shipping_settings" ADD COLUMN "postex_enabled" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_timeout_ms" integer DEFAULT 5000;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_fallback_cost" integer DEFAULT 500000;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_fallback_mode" varchar(20) DEFAULT 'fixed';--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_allow_couriers" jsonb DEFAULT '["IR_POST","CHAPAR","POSTEX_EXPRESS"]'::jsonb;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_extra_cost" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_extra_cost_percent" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_box_type_id" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_collect_type" varchar(20) DEFAULT 'PICKUP';--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_payment_type" varchar(20) DEFAULT 'SENDER';--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_coupon_code" varchar(100);--> statement-breakpoint
ALTER TABLE "shipping_settings" ADD COLUMN "postex_origin_city_id" integer;