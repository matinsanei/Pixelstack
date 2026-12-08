CREATE TABLE "social_comment_votes" (
	"comment_id" uuid NOT NULL,
	"voter_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "social_comment_votes_comment_id_voter_id_pk" PRIMARY KEY("comment_id","voter_id")
);
--> statement-breakpoint
ALTER TABLE "social_comment_votes" ADD CONSTRAINT "social_comment_votes_comment_id_social_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."social_comments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_comment_votes" ADD CONSTRAINT "social_comment_votes_voter_id_platform_profiles_id_fk" FOREIGN KEY ("voter_id") REFERENCES "public"."platform_profiles"("id") ON DELETE cascade ON UPDATE no action;