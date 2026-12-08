CREATE TABLE "shop_registry" (
	"id" varchar(64) PRIMARY KEY NOT NULL,
	"channel_slug" varchar(128) NOT NULL,
	"domains" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"mode" varchar(16) DEFAULT 'full' NOT NULL,
	"brand" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"locales" varchar(32) DEFAULT 'fa,en' NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_shop_registry_channel" ON "shop_registry" USING btree ("channel_slug");