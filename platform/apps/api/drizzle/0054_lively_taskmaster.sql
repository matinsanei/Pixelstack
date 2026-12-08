CREATE TABLE IF NOT EXISTS "social_message_reactions" (
	"message_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"emoji" varchar(32) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_message_reactions_message_id_profile_id_emoji_pk" PRIMARY KEY("message_id","profile_id","emoji")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "social_pins" (
	"owner_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_pins_owner_id_partner_id_pk" PRIMARY KEY("owner_id","partner_id")
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_message_reactions" ADD CONSTRAINT "social_message_reactions_message_id_social_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."social_messages"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_message_reactions" ADD CONSTRAINT "social_message_reactions_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_pins" ADD CONSTRAINT "social_pins_owner_id_platform_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_pins" ADD CONSTRAINT "social_pins_partner_id_platform_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_pins" ADD CONSTRAINT "social_pins_message_id_social_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."social_messages"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "social_message_reactions_message_idx" ON "social_message_reactions" USING btree ("message_id");
