CREATE TABLE "catalog_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) DEFAULT 'default' NOT NULL,
	"slug" varchar(255) NOT NULL,
	"names" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"descriptions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"price" numeric(15, 2),
	"currency" varchar(3) DEFAULT 'IRT',
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"category" varchar(255),
	"sort_order" integer DEFAULT 0,
	"active" boolean DEFAULT true,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX "idx_catalog_items_shop_slug" ON "catalog_items" USING btree ("shop_id","slug");--> statement-breakpoint
CREATE INDEX "idx_catalog_items_shop_active" ON "catalog_items" USING btree ("shop_id","active");--> statement-breakpoint
CREATE INDEX "idx_catalog_items_shop_category" ON "catalog_items" USING btree ("shop_id","category");