CREATE TABLE "provision_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"application_id" uuid NOT NULL,
	"step" varchar(64) NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"message" text,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "secret_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) NOT NULL,
	"actor_user_id" uuid,
	"action" varchar(32) NOT NULL,
	"key" varchar(128) NOT NULL,
	"created_at" timestamp DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "shop_recovery_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(128) NOT NULL,
	"used" boolean DEFAULT false NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now(),
	CONSTRAINT "shop_recovery_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "shop_secrets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) NOT NULL,
	"key" varchar(128) NOT NULL,
	"iv" varchar(32) NOT NULL,
	"ciphertext" text NOT NULL,
	"tag" varchar(32) NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp DEFAULT now(),
	"updated_at" timestamp DEFAULT now(),
	CONSTRAINT "shop_secrets_shop_key_unique" UNIQUE("shop_id","key")
);
--> statement-breakpoint
ALTER TABLE "hub_applications" ADD COLUMN "kind" varchar(16) DEFAULT 'shop' NOT NULL;--> statement-breakpoint
ALTER TABLE "hub_applications" ADD COLUMN "requirements" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "provision_events" ADD CONSTRAINT "provision_events_application_id_hub_applications_id_fk" FOREIGN KEY ("application_id") REFERENCES "public"."hub_applications"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_recovery_tokens" ADD CONSTRAINT "shop_recovery_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_provision_events_app" ON "provision_events" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "idx_secret_audit_shop" ON "secret_audit" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_shop_recovery_shop" ON "shop_recovery_tokens" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_shop_secrets_shop" ON "shop_secrets" USING btree ("shop_id");