CREATE TABLE "admin_operations_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) DEFAULT 'default' NOT NULL,
	"admin_id" uuid NOT NULL,
	"operation" varchar(100) NOT NULL,
	"resource_type" varchar(50) NOT NULL,
	"resource_id" varchar(255),
	"changes" jsonb DEFAULT '{}'::jsonb,
	"reason" text,
	"ip_address" "inet",
	"user_agent" text,
	"status" varchar(20) DEFAULT 'success',
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dm_security_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) DEFAULT 'default' NOT NULL,
	"dm_id" uuid NOT NULL,
	"actor" varchar(50) NOT NULL,
	"user_id" uuid,
	"admin_id" uuid,
	"action" varchar(100) NOT NULL,
	"ip_address" "inet",
	"user_agent" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "encryption_key_rotations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) DEFAULT 'default' NOT NULL,
	"key_version" integer NOT NULL,
	"algorithm" varchar(50) DEFAULT 'AES-256-GCM' NOT NULL,
	"rotated_by" uuid NOT NULL,
	"rotated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reason" varchar(100) NOT NULL,
	"affected_records" integer DEFAULT 0,
	"status" varchar(20) DEFAULT 'completed',
	"metadata" jsonb DEFAULT '{}'::jsonb
);
--> statement-breakpoint
CREATE TABLE "jwt_revoked_tokens" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) DEFAULT 'default' NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" varchar(255) NOT NULL,
	"revoked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_reason" varchar(255),
	"revoked_by" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "jwt_revoked_tokens_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "story_security_audit_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" varchar(64) DEFAULT 'default' NOT NULL,
	"story_id" uuid NOT NULL,
	"action" varchar(100) NOT NULL,
	"user_id" uuid,
	"admin_id" uuid,
	"ip_address" "inet",
	"user_agent" text,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "admin_operations_log" ADD CONSTRAINT "admin_operations_log_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dm_security_audit_log" ADD CONSTRAINT "dm_security_audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dm_security_audit_log" ADD CONSTRAINT "dm_security_audit_log_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "encryption_key_rotations" ADD CONSTRAINT "encryption_key_rotations_rotated_by_users_id_fk" FOREIGN KEY ("rotated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jwt_revoked_tokens" ADD CONSTRAINT "jwt_revoked_tokens_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "jwt_revoked_tokens" ADD CONSTRAINT "jwt_revoked_tokens_revoked_by_users_id_fk" FOREIGN KEY ("revoked_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_security_audit_log" ADD CONSTRAINT "story_security_audit_log_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "story_security_audit_log" ADD CONSTRAINT "story_security_audit_log_admin_id_users_id_fk" FOREIGN KEY ("admin_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_admin_operations_log_admin_id" ON "admin_operations_log" USING btree ("admin_id");--> statement-breakpoint
CREATE INDEX "idx_admin_operations_log_operation" ON "admin_operations_log" USING btree ("operation");--> statement-breakpoint
CREATE INDEX "idx_admin_operations_log_resource_type" ON "admin_operations_log" USING btree ("resource_type");--> statement-breakpoint
CREATE INDEX "idx_admin_operations_log_created_at" ON "admin_operations_log" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_admin_operations_log_shop_id" ON "admin_operations_log" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_admin_operations_log_admin_created" ON "admin_operations_log" USING btree ("admin_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_dm_security_audit_dm_id" ON "dm_security_audit_log" USING btree ("dm_id");--> statement-breakpoint
CREATE INDEX "idx_dm_security_audit_user_id" ON "dm_security_audit_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_dm_security_audit_admin_id" ON "dm_security_audit_log" USING btree ("admin_id");--> statement-breakpoint
CREATE INDEX "idx_dm_security_audit_action" ON "dm_security_audit_log" USING btree ("action");--> statement-breakpoint
CREATE INDEX "idx_dm_security_audit_created_at" ON "dm_security_audit_log" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_dm_security_audit_shop_id" ON "dm_security_audit_log" USING btree ("shop_id");--> statement-breakpoint
CREATE UNIQUE INDEX "idx_encryption_key_rotations_version" ON "encryption_key_rotations" USING btree ("shop_id","key_version");--> statement-breakpoint
CREATE INDEX "idx_encryption_key_rotations_rotated_at" ON "encryption_key_rotations" USING btree ("rotated_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_encryption_key_rotations_status" ON "encryption_key_rotations" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_encryption_key_rotations_shop_id" ON "encryption_key_rotations" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_jwt_revoked_tokens_user_id" ON "jwt_revoked_tokens" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_jwt_revoked_tokens_token_hash" ON "jwt_revoked_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "idx_jwt_revoked_tokens_expires_at" ON "jwt_revoked_tokens" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "idx_jwt_revoked_tokens_shop_id" ON "jwt_revoked_tokens" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "idx_story_security_audit_story_id" ON "story_security_audit_log" USING btree ("story_id");--> statement-breakpoint
CREATE INDEX "idx_story_security_audit_user_id" ON "story_security_audit_log" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "idx_story_security_audit_admin_id" ON "story_security_audit_log" USING btree ("admin_id");--> statement-breakpoint
CREATE INDEX "idx_story_security_audit_action" ON "story_security_audit_log" USING btree ("action");--> statement-breakpoint
CREATE INDEX "idx_story_security_audit_created_at" ON "story_security_audit_log" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "idx_story_security_audit_shop_id" ON "story_security_audit_log" USING btree ("shop_id");