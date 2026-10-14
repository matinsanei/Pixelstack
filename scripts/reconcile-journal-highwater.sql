-- Reconcile idx 39-54 missed by the official migrator (journal high-water poison).
-- Single transaction: all-or-nothing. Regenerate, do not hand-edit.
-- Source files: platform/apps/api/drizzle/0039,0043,0047-0054 (+companions of 0040-42/44-46).
BEGIN;

-- pgcrypto for gen_random_uuid() defaults (also run separately as superuser if denied).
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---- 0043_parched_master_mold ----
ALTER TABLE "platform_profiles" ALTER COLUMN "created_at" SET DATA TYPE timestamp with time zone USING "created_at" AT TIME ZONE 'UTC';
ALTER TABLE "platform_profiles" ALTER COLUMN "created_at" SET DEFAULT now();
ALTER TABLE "platform_profiles" ALTER COLUMN "updated_at" SET DATA TYPE timestamp with time zone USING "updated_at" AT TIME ZONE 'UTC';
ALTER TABLE "platform_profiles" ALTER COLUMN "updated_at" SET DEFAULT now();
-- ---- 0047_glossy_the_fallen ----
ALTER TABLE "social_messages" ADD COLUMN IF NOT EXISTS "client_id" varchar(64);
CREATE UNIQUE INDEX IF NOT EXISTS "social_messages_sender_client_uq" ON "social_messages" USING btree ("sender_id","client_id") WHERE "social_messages"."client_id" IS NOT NULL;
-- ---- 0048_special_proteus ----
ALTER TABLE "social_post_media" ADD COLUMN IF NOT EXISTS "spoiler" boolean DEFAULT false NOT NULL;
-- ---- 0049_colossal_sir_ram ----
ALTER TABLE "social_messages" ADD COLUMN IF NOT EXISTS "url" varchar(2000);
ALTER TABLE "social_messages" ADD COLUMN IF NOT EXISTS "thumb_url" varchar(2000);
ALTER TABLE "social_messages" ADD COLUMN IF NOT EXISTS "spoiler" boolean DEFAULT false NOT NULL;
-- ---- 0050_known_cerebro ----
ALTER TABLE "social_messages" ADD COLUMN IF NOT EXISTS "edited_at" timestamp with time zone;
CREATE INDEX IF NOT EXISTS "social_comment_votes_voter_idx" ON "social_comment_votes" USING btree ("voter_id","comment_id");
CREATE INDEX IF NOT EXISTS "social_posts_hot_idx" ON "social_posts" USING btree ("vote_count" DESC NULLS LAST,"created_at" DESC NULLS LAST,"id" DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS "social_votes_voter_idx" ON "social_votes" USING btree ("voter_id","post_id");
-- ---- 0051_elite_black_bolt ----
CREATE TABLE IF NOT EXISTS "social_stories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_id" uuid NOT NULL,
	"body" varchar(500),
	"duration_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
CREATE TABLE IF NOT EXISTS "social_story_views" (
	"story_id" uuid NOT NULL,
	"viewer_id" uuid NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_story_views_story_id_viewer_id_pk" PRIMARY KEY("story_id","viewer_id")
);
ALTER TABLE "social_post_media" ADD COLUMN IF NOT EXISTS "story_id" uuid;
DO $$ BEGIN
  ALTER TABLE "social_stories" ADD CONSTRAINT "social_stories_author_id_platform_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "social_story_views" ADD CONSTRAINT "social_story_views_story_id_social_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."social_stories"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "social_story_views" ADD CONSTRAINT "social_story_views_viewer_id_platform_profiles_id_fk" FOREIGN KEY ("viewer_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "social_stories_author_expires_idx" ON "social_stories" USING btree ("author_id","expires_at" DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS "social_stories_expires_idx" ON "social_stories" USING btree ("expires_at");
DO $$ BEGIN
  ALTER TABLE "social_post_media" ADD CONSTRAINT "social_post_media_story_id_social_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."social_stories"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- ---- 0052_exotic_mordo ----
ALTER TABLE "social_messages" ADD COLUMN IF NOT EXISTS "duration_ms" integer;
-- ---- 0053_nebulous_phalanx ----
ALTER TABLE "social_channel_members" ADD COLUMN IF NOT EXISTS "role" varchar(20) DEFAULT 'subscriber' NOT NULL;
-- Backfill: creator rows become owners (created_by match). Idempotent.
UPDATE "social_channel_members" m SET "role" = 'owner' FROM "social_channels" c WHERE m."channel_id" = c."id" AND m."profile_id" = c."created_by" AND m."role" = 'subscriber';
-- ---- 0054_lively_taskmaster ----
CREATE TABLE IF NOT EXISTS "social_message_reactions" (
	"message_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"emoji" varchar(32) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_message_reactions_message_id_profile_id_emoji_pk" PRIMARY KEY("message_id","profile_id","emoji")
);
CREATE TABLE IF NOT EXISTS "social_pins" (
	"owner_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"message_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_pins_owner_id_partner_id_pk" PRIMARY KEY("owner_id","partner_id")
);
DO $$ BEGIN
  ALTER TABLE "social_message_reactions" ADD CONSTRAINT "social_message_reactions_message_id_social_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."social_messages"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "social_message_reactions" ADD CONSTRAINT "social_message_reactions_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "social_pins" ADD CONSTRAINT "social_pins_owner_id_platform_profiles_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "social_pins" ADD CONSTRAINT "social_pins_partner_id_platform_profiles_id_fk" FOREIGN KEY ("partner_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "social_pins" ADD CONSTRAINT "social_pins_message_id_social_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."social_messages"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "social_message_reactions_message_idx" ON "social_message_reactions" USING btree ("message_id");
-- ---- 0040_brown_rafael_vega ----
-- SKIP (exists): CREATE TABLE social_comments
-- SKIP (exists): CREATE TABLE social_follows
-- SKIP (exists): CREATE TABLE social_posts
-- SKIP (exists): CREATE TABLE social_votes
DO $$ BEGIN ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_post_id_social_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."social_posts"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_comments" ADD CONSTRAINT "social_comments_author_id_platform_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_follows" ADD CONSTRAINT "social_follows_follower_id_platform_profiles_id_fk" FOREIGN KEY ("follower_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_follows" ADD CONSTRAINT "social_follows_followee_id_platform_profiles_id_fk" FOREIGN KEY ("followee_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_author_id_platform_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_votes" ADD CONSTRAINT "social_votes_post_id_social_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."social_posts"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_votes" ADD CONSTRAINT "social_votes_voter_id_platform_profiles_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "social_comments_post_created_idx" ON "social_comments" USING btree ("post_id","created_at");
CREATE INDEX IF NOT EXISTS "social_follows_followee_idx" ON "social_follows" USING btree ("followee_id");
CREATE INDEX IF NOT EXISTS "social_posts_author_created_idx" ON "social_posts" USING btree ("author_id","created_at" DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS "social_posts_created_idx" ON "social_posts" USING btree ("created_at" DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS "social_posts_group_created_idx" ON "social_posts" USING btree ("group_slug","created_at" DESC NULLS LAST) WHERE "social_posts"."group_slug" IS NOT NULL;
-- ---- 0041_social_comment_votes ----
-- SKIP (exists): CREATE TABLE social_comment_votes
DO $$ BEGIN ALTER TABLE "social_comment_votes" ADD CONSTRAINT "social_comment_votes_comment_id_social_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."social_comments"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_comment_votes" ADD CONSTRAINT "social_comment_votes_voter_id_platform_profiles_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
-- ---- 0042_medical_phalanx ----
-- SKIP (exists): CREATE TABLE social_channel_members
-- SKIP (exists): CREATE TABLE social_channels
-- SKIP (exists): CREATE TABLE social_group_members
-- SKIP (exists): CREATE TABLE social_groups
-- SKIP (exists): CREATE TABLE social_messages
ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "channel_slug" varchar(60);
DO $$ BEGIN ALTER TABLE "social_channel_members" ADD CONSTRAINT "social_channel_members_channel_id_social_channels_id_fk" FOREIGN KEY ("channel_id") REFERENCES "public"."social_channels"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_channel_members" ADD CONSTRAINT "social_channel_members_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_channels" ADD CONSTRAINT "social_channels_created_by_platform_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_group_members" ADD CONSTRAINT "social_group_members_group_id_social_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."social_groups"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_group_members" ADD CONSTRAINT "social_group_members_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_groups" ADD CONSTRAINT "social_groups_created_by_platform_profiles_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_messages" ADD CONSTRAINT "social_messages_sender_id_platform_profiles_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_messages" ADD CONSTRAINT "social_messages_recipient_id_platform_profiles_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "social_channel_members_profile_idx" ON "social_channel_members" USING btree ("profile_id");
CREATE INDEX IF NOT EXISTS "social_channels_name_idx" ON "social_channels" USING btree ("name");
CREATE INDEX IF NOT EXISTS "social_group_members_profile_idx" ON "social_group_members" USING btree ("profile_id");
CREATE INDEX IF NOT EXISTS "social_groups_name_idx" ON "social_groups" USING btree ("name");
CREATE INDEX IF NOT EXISTS "social_messages_recipient_created_idx" ON "social_messages" USING btree ("recipient_id","created_at" DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS "social_messages_sender_recipient_idx" ON "social_messages" USING btree ("sender_id","recipient_id","created_at");
CREATE INDEX IF NOT EXISTS "social_posts_channel_created_idx" ON "social_posts" USING btree ("channel_slug","created_at" DESC NULLS LAST) WHERE "social_posts"."channel_slug" IS NOT NULL;
-- ---- 0044_strange_vengeance ----
-- SKIP (exists): CREATE TABLE social_saves
DO $$ BEGIN ALTER TABLE "social_saves" ADD CONSTRAINT "social_saves_post_id_social_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."social_posts"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_saves" ADD CONSTRAINT "social_saves_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "social_saves_profile_idx" ON "social_saves" USING btree ("profile_id");
-- ---- 0045_small_captain_marvel ----
-- SKIP (exists): CREATE TABLE push_subscriptions
-- SKIP (exists): CREATE TABLE social_events
DO $$ BEGIN ALTER TABLE "push_subscriptions" ADD CONSTRAINT "push_subscriptions_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_events" ADD CONSTRAINT "social_events_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_events" ADD CONSTRAINT "social_events_post_id_social_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."social_posts"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "push_subscriptions_profile_endpoint_uq" ON "push_subscriptions" USING btree ("profile_id","endpoint");
CREATE INDEX IF NOT EXISTS "social_events_profile_created_idx" ON "social_events" USING btree ("profile_id","created_at" DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS "social_events_post_created_idx" ON "social_events" USING btree ("post_id","created_at" DESC NULLS LAST);
CREATE INDEX IF NOT EXISTS "social_events_type_created_idx" ON "social_events" USING btree ("event_type","created_at" DESC NULLS LAST);
-- ---- 0046_bored_shard ----
-- SKIP (exists): CREATE TABLE social_post_media
DO $$ BEGIN ALTER TABLE "social_post_media" ADD CONSTRAINT "social_post_media_post_id_social_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."social_posts"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "social_post_media" ADD CONSTRAINT "social_post_media_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "social_post_media_post_idx" ON "social_post_media" USING btree ("post_id");
CREATE INDEX IF NOT EXISTS "social_post_media_staged_idx" ON "social_post_media" USING btree ("profile_id","created_at" DESC NULLS LAST) WHERE "social_post_media"."post_id" IS NULL;

-- ---- journal high-water repair ----
-- Rows 33-39 carry future `when` values (hand-set Oct 18-21); they push MAX(created_at)
-- above idx 39-54 whens so the official migrator skips everything forever.
-- Lower them back to idx39 level; backfill rows then set the correct high-water mark.
UPDATE drizzle.__drizzle_migrations SET created_at = 1791744109270 WHERE created_at > 1791744109270;

INSERT INTO drizzle.__drizzle_migrations (hash, created_at) VALUES
-- idx 39 0039_nebulous_silver_centurion
('abd3ac5ec1a8207493a08a194f63bd55e29b4c2a83facb1b59e107972d7a276a', 1791744109270),
-- idx 40 0040_brown_rafael_vega
('0cffc1e67d083a2decea1e53a869c4cc4c718c88b33138856465741d9e6c1fdb', 1791745200256),
-- idx 41 0041_social_comment_votes
('6dcb6d654e22d70e677dd875f716d9eeaad0d83c9cae56d92e24ce81aad6d887', 1791748083740),
-- idx 42 0042_medical_phalanx
('132f94eed582ce82381c49fa537537314012e9a3edf443cfde5a8ffd2c70e777', 1791752053282),
-- idx 43 0043_parched_master_mold
('f27b382f7a2cd21dd5897e22eaa851500233bb9ac906da42aa119400279e9ad6', 1791844033099),
-- idx 44 0044_strange_vengeance
('e06b5feb03a54bdc625f5b27742b9a063074746205af4d7857d650b669539998', 1791880793804),
-- idx 45 0045_small_captain_marvel
('af4a821b14b9e1c056745773a0da10449be3beafecb3403bf237cc4e0086e2f9', 1791881399166),
-- idx 46 0046_bored_shard
('26e9342a130d6bedd7a9faaeef7846c1f59a3241ab854ad381e7287525dc9728', 1791882170633),
-- idx 47 0047_glossy_the_fallen
('1c09398f40dd3a6ee1fda557658873a6bc3cac44f45c811325254f03e64d700f', 1791885114665),
-- idx 48 0048_special_proteus
('486f6f9a894d9210fa116f5ddfaedfec76c5050d44085989a77dc3ecd9ec8fb9', 1791886164255),
-- idx 49 0049_colossal_sir_ram
('e0b5e953bf4dedd5addec5bc9f03ad4f0744f872ef202d61578d341007bdf44d', 1791890883243),
-- idx 50 0050_known_cerebro
('0d07e61c8e75ab5ee2da70ecda02d12fd8ef68156d82ed9a10724d6e13f51e4d', 1791971387439),
-- idx 51 0051_elite_black_bolt
('0085efcf22fad3e75709527fe92bb24f8cab826d75c768140324f96a3bbd0748', 1791975817021),
-- idx 52 0052_exotic_mordo
('b45b85025178d22eadf7f2e6f7622d6c12e86941b6614609b2b1190f924de4b0', 1791976121962),
-- idx 53 0053_nebulous_phalanx
('cd1ab8ca333872342a42d0a4b8906ff9195c40c1e1fc024e0fc2dfddcbd34aa1', 1791987182944),
-- idx 54 0054_lively_taskmaster
('7688a0460a8431a98a2b54c44560b5dddc3704fcf5075a39ce0e8ce9d1adcb5c', 1791990023021);

COMMIT;
