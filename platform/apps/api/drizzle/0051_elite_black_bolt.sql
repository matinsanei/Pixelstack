CREATE TABLE IF NOT EXISTS "social_stories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_id" uuid NOT NULL,
	"body" varchar(500),
	"duration_ms" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "social_story_views" (
	"story_id" uuid NOT NULL,
	"viewer_id" uuid NOT NULL,
	"viewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_story_views_story_id_viewer_id_pk" PRIMARY KEY("story_id","viewer_id")
);
--> statement-breakpoint
ALTER TABLE "social_post_media" ADD COLUMN IF NOT EXISTS "story_id" uuid;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_stories" ADD CONSTRAINT "social_stories_author_id_platform_profiles_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_story_views" ADD CONSTRAINT "social_story_views_story_id_social_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."social_stories"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_story_views" ADD CONSTRAINT "social_story_views_viewer_id_platform_profiles_id_fk" FOREIGN KEY ("viewer_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "social_stories_author_expires_idx" ON "social_stories" USING btree ("author_id","expires_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "social_stories_expires_idx" ON "social_stories" USING btree ("expires_at");--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "social_post_media" ADD CONSTRAINT "social_post_media_story_id_social_stories_id_fk" FOREIGN KEY ("story_id") REFERENCES "public"."social_stories"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
