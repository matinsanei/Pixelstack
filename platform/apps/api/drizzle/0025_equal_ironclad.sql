CREATE TYPE "public"."saleor_node_status" AS ENUM('pending', 'provisioning', 'active', 'stopped', 'failed');--> statement-breakpoint
CREATE TABLE "saleor_nodes" (
	"shop_id" varchar(64) PRIMARY KEY NOT NULL,
	"container_name" varchar(128) NOT NULL,
	"engine_url" varchar(500) NOT NULL,
	"db_name" varchar(128) NOT NULL,
	"image" varchar(255) NOT NULL,
	"status" "saleor_node_status" DEFAULT 'pending' NOT NULL,
	"last_error" text,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX "idx_saleor_nodes_status" ON "saleor_nodes" USING btree ("status");