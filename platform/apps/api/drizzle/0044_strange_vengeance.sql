CREATE TABLE "social_saves" (
	"post_id" uuid NOT NULL,
	"profile_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_saves_post_id_profile_id_pk" PRIMARY KEY("post_id","profile_id")
);
--> statement-breakpoint
ALTER TABLE "social_saves" ADD CONSTRAINT "social_saves_post_id_social_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."social_posts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_saves" ADD CONSTRAINT "social_saves_profile_id_platform_profiles_id_fk" FOREIGN KEY ("profile_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "social_saves_profile_idx" ON "social_saves" USING btree ("profile_id");