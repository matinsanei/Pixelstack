CREATE TABLE "social_room_pins" (
	"room" varchar(70) PRIMARY KEY NOT NULL,
	"message_id" uuid NOT NULL,
	"pinned_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_space_bans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid,
	"channel_id" uuid,
	"profile_id" uuid NOT NULL,
	"banned_by" uuid,
	"reason" varchar(280),
	"until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_space_bans_target_chk" CHECK (num_nonnulls("social_space_bans"."group_id", "social_space_bans"."channel_id") = 1)
);
--> statement-breakpoint
CREATE TABLE "social_space_roles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid,
	"channel_id" uuid,
	"name" varchar(40) NOT NULL,
	"permissions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_space_roles_target_chk" CHECK (num_nonnulls("social_space_roles"."group_id", "social_space_roles"."channel_id") = 1)
);
--> statement-breakpoint
ALTER TABLE "social_channel_members" ADD COLUMN "role_slug" varchar(60);--> statement-breakpoint
ALTER TABLE "social_channel_members" ADD COLUMN "tag" varchar(32);--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "user_perms" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "slow_mode_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "welcome_message" varchar(1000);--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "live_active" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "live_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "live_title" varchar(120);--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "live_by" uuid;--> statement-breakpoint
ALTER TABLE "social_group_members" ADD COLUMN "role_slug" varchar(60);--> statement-breakpoint
ALTER TABLE "social_group_members" ADD COLUMN "tag" varchar(32);--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "user_perms" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "slow_mode_seconds" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "welcome_message" varchar(1000);--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "live_active" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "live_started_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "live_title" varchar(120);--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "live_by" uuid;--> statement-breakpoint
ALTER TABLE "social_stories" ADD COLUMN "group_slug" varchar(60);--> statement-breakpoint
ALTER TABLE "social_stories" ADD COLUMN "channel_slug" varchar(60);--> statement-breakpoint
ALTER TABLE "social_room_pins" ADD CONSTRAINT "social_room_pins_message_id_social_room_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."social_room_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_room_pins" ADD CONSTRAINT "social_room_pins_pinned_by_platform_profiles_id_fk" FOREIGN KEY ("pinned_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_space_bans" ADD CONSTRAINT "social_space_bans_group_id_social_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."social_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_space_bans" ADD CONSTRAINT "social_space_bans_channel_id_social_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."social_channels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_space_bans" ADD CONSTRAINT "social_space_bans_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_space_bans" ADD CONSTRAINT "social_space_bans_banned_by_platform_profiles_id_fk" FOREIGN KEY ("banned_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_space_roles" ADD CONSTRAINT "social_space_roles_group_id_social_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."social_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_space_roles" ADD CONSTRAINT "social_space_roles_channel_id_social_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."social_channels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "social_room_pins_message_idx" ON "social_room_pins" USING btree ("message_id");--> statement-breakpoint
CREATE UNIQUE INDEX "social_space_bans_group_uq" ON "social_space_bans" USING btree ("group_id","profile_id") WHERE "social_space_bans"."group_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "social_space_bans_channel_uq" ON "social_space_bans" USING btree ("channel_id","profile_id") WHERE "social_space_bans"."channel_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "social_space_roles_group_uq" ON "social_space_roles" USING btree ("group_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "social_space_roles_channel_uq" ON "social_space_roles" USING btree ("channel_id","name");--> statement-breakpoint
ALTER TABLE "social_channels" ADD CONSTRAINT "social_channels_live_by_platform_profiles_id_fk" FOREIGN KEY ("live_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_groups" ADD CONSTRAINT "social_groups_live_by_platform_profiles_id_fk" FOREIGN KEY ("live_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "social_stories_group_expires_idx" ON "social_stories" USING btree ("group_slug","expires_at" DESC NULLS LAST) WHERE "social_stories"."group_slug" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "social_stories_channel_expires_idx" ON "social_stories" USING btree ("channel_slug","expires_at" DESC NULLS LAST) WHERE "social_stories"."channel_slug" IS NOT NULL;