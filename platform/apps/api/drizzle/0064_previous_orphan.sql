CREATE TABLE "social_group_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"slug" varchar(60) NOT NULL,
	"name" varchar(60) NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "social_message_saves" DROP CONSTRAINT "social_message_saves_profile_id_message_id_pk";--> statement-breakpoint
ALTER TABLE "social_message_saves" ALTER COLUMN "message_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "platform_profiles" ADD COLUMN "last_seen_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "platform_profiles" ADD COLUMN "last_seen_policy" varchar(16) DEFAULT 'everybody' NOT NULL;--> statement-breakpoint
ALTER TABLE "social_message_saves" ADD COLUMN "room_message_id" uuid;--> statement-breakpoint
ALTER TABLE "social_group_rooms" ADD CONSTRAINT "social_group_rooms_group_id_social_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."social_groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_group_rooms" ADD CONSTRAINT "social_group_rooms_created_by_platform_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "social_group_rooms_group_slug_uq" ON "social_group_rooms" USING btree ("group_id","slug");--> statement-breakpoint
CREATE INDEX "social_group_rooms_group_idx" ON "social_group_rooms" USING btree ("group_id");--> statement-breakpoint
ALTER TABLE "social_message_saves" ADD CONSTRAINT "social_message_saves_room_message_id_social_room_messages_id_fk" FOREIGN KEY ("room_message_id") REFERENCES "public"."social_room_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "social_message_saves_dm_uq" ON "social_message_saves" USING btree ("profile_id","message_id") WHERE "social_message_saves"."message_id" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "social_message_saves_room_uq" ON "social_message_saves" USING btree ("profile_id","room_message_id") WHERE "social_message_saves"."room_message_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "social_message_saves" ADD CONSTRAINT "social_message_saves_target_chk" CHECK (num_nonnulls("social_message_saves"."message_id", "social_message_saves"."room_message_id") = 1);