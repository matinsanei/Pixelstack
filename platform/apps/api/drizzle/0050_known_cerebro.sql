ALTER TABLE "social_messages" ADD COLUMN IF NOT EXISTS "edited_at" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "social_comment_votes_voter_idx" ON "social_comment_votes" USING btree ("voter_id","comment_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "social_posts_hot_idx" ON "social_posts" USING btree ("vote_count" DESC NULLS LAST,"created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "social_votes_voter_idx" ON "social_votes" USING btree ("voter_id","post_id");