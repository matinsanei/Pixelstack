CREATE TYPE "public"."hub_application_status" AS ENUM('pending', 'dns', 'provisioning', 'active', 'rejected', 'failed');--> statement-breakpoint
CREATE TABLE "hub_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(64) NOT NULL,
	"name" varchar(200) NOT NULL,
	"domain" varchar(255),
	"assigned_subdomain" varchar(255),
	"contact_email" varchar(255) NOT NULL,
	"contact_phone" varchar(20),
	"status" "hub_application_status" DEFAULT 'pending' NOT NULL,
	"reject_reason" text,
	"last_error" text,
	"decided_by" uuid,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "hub_applications_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
ALTER TABLE "hub_applications" ADD CONSTRAINT "hub_applications_decided_by_users_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "idx_hub_applications_slug" ON "hub_applications" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "idx_hub_applications_status" ON "hub_applications" USING btree ("status");