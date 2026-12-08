CREATE TABLE "social_channel_members" (
	"channel_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_channel_members_channel_id_profile_id_pk" PRIMARY KEY("channel_id","profile_id")
);
--> statement-breakpoint
CREATE TABLE "social_channels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(60) NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" varchar(500),
	"avatar_url" varchar(500),
	"subscriber_count" integer DEFAULT 0 NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_channels_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "social_group_members" (
	"group_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"role" varchar(20) DEFAULT 'member' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_group_members_group_id_profile_id_pk" PRIMARY KEY("group_id","profile_id")
);
--> statement-breakpoint
CREATE TABLE "social_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" varchar(60) NOT NULL,
	"name" varchar(120) NOT NULL,
	"description" varchar(500),
	"avatar_url" varchar(500),
	"member_count" integer DEFAULT 0 NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_groups_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "social_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sender_id" uuid NOT NULL,
	"recipient_id" uuid NOT NULL,
	"body" varchar(2000) NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_messages_no_self" CHECK ("social_messages"."sender_id" <> "social_messages"."recipient_id")
);
--> statement-breakpoint
ALTER TABLE "social_posts" ADD COLUMN "channel_slug" varchar(60);--> statement-breakpoint
ALTER TABLE "social_channel_members" ADD CONSTRAINT "social_channel_members_channel_id_social_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."social_channels"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_channel_members" ADD CONSTRAINT "social_channel_members_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_channels" ADD CONSTRAINT "social_channels_created_by_platform_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_group_members" ADD CONSTRAINT "social_group_members_group_id_social_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."social_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_group_members" ADD CONSTRAINT "social_group_members_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_groups" ADD CONSTRAINT "social_groups_created_by_platform_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_messages" ADD CONSTRAINT "social_messages_sender_id_platform_profiles_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_messages" ADD CONSTRAINT "social_messages_recipient_id_platform_profiles_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "social_channel_members_profile_idx" ON "social_channel_members" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "social_channels_name_idx" ON "social_channels" USING btree ("name");--> statement-breakpoint
CREATE INDEX "social_group_members_profile_idx" ON "social_group_members" USING btree ("profile_id");--> statement-breakpoint
CREATE INDEX "social_groups_name_idx" ON "social_groups" USING btree ("name");--> statement-breakpoint
CREATE INDEX "social_messages_recipient_created_idx" ON "social_messages" USING btree ("recipient_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "social_messages_sender_recipient_idx" ON "social_messages" USING btree ("sender_id","recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "social_posts_channel_created_idx" ON "social_posts" USING btree ("channel_slug","created_at" DESC NULLS LAST) WHERE "social_posts"."channel_slug" IS NOT NULL;