CREATE TABLE "social_post_media" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid,
	"profile_id" uuid NOT NULL,
	"url" varchar(2000) NOT NULL,
	"thumb_url" varchar(2000),
	"mime" varchar(50),
	"size" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "social_post_media" ADD CONSTRAINT "social_post_media_post_id_social_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."social_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_post_media" ADD CONSTRAINT "social_post_media_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "social_post_media_post_idx" ON "social_post_media" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "social_post_media_staged_idx" ON "social_post_media" USING btree ("profile_id","created_at" DESC NULLS LAST) WHERE "social_post_media"."post_id" IS NULL;