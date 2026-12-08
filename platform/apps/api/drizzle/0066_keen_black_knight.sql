CREATE TABLE "user_shops" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"shop_name" varchar(255) NOT NULL,
	"slug" varchar(128) NOT NULL,
	"category" varchar(100) DEFAULT 'general' NOT NULL,
	"description" text,
	"logo_url" varchar(500),
	"banner_url" varchar(500),
	"phone" varchar(50),
	"is_shop_enabled" boolean DEFAULT true NOT NULL,
	"is_cms_enabled" boolean DEFAULT true NOT NULL,
	"status" varchar(32) DEFAULT 'approved' NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_shops" ADD CONSTRAINT "user_shops_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_user_shops_user" ON "user_shops" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_user_shops_slug" ON "user_shops" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_user_shops_status" ON "user_shops" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_user_shops_shop_enabled" ON "user_shops" USING btree ("is_shop_enabled");--> statement-breakpoint
CREATE INDEX "idx_user_shops_cms_enabled" ON "user_shops" USING btree ("is_cms_enabled");