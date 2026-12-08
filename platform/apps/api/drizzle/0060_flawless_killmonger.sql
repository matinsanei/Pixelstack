CREATE TABLE "social_room_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room" varchar(70) NOT NULL,
	"sender_id" uuid NOT NULL,
	"body" varchar(2000) NOT NULL,
	"client_id" varchar(64),
	"url" varchar(2000),
	"thumb_url" varchar(2000),
	"spoiler" boolean DEFAULT false NOT NULL,
	"duration_ms" integer,
	"edited_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_room_reactions" (
	"message_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"emoji" varchar(32) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_room_reactions_message_id_profile_id_emoji_pk" PRIMARY KEY("message_id","profile_id","emoji")
);
--> statement-breakpoint
ALTER TABLE "social_room_messages" ADD CONSTRAINT "social_room_messages_sender_id_platform_profiles_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_room_reactions" ADD CONSTRAINT "social_room_reactions_message_id_social_room_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."social_room_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_room_reactions" ADD CONSTRAINT "social_room_reactions_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "social_room_messages_room_created_idx" ON "social_room_messages" USING btree ("room","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE UNIQUE INDEX "social_room_messages_sender_client_uq" ON "social_room_messages" USING btree ("room","sender_id","client_id") WHERE "social_room_messages"."client_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX "social_room_reactions_message_idx" ON "social_room_reactions" USING btree ("message_id");