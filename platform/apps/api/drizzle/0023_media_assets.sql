CREATE TABLE "media_assets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) DEFAULT 'default' NOT NULL,
	"key" varchar(512) NOT NULL,
	"url" text NOT NULL,
	"mime" varchar(127),
	"size" integer DEFAULT 0,
	"alt" varchar(255),
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_media_assets_shop_key" ON "media_assets" USING btree ("shop_id","key");--> statement-breakpoint
CREATE INDEX "idx_media_assets_shop_created" ON "media_assets" USING btree ("shop_id","created_at");