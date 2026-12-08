ALTER TABLE "social_messages" ADD COLUMN "url" varchar(2000);--> statement-breakpoint
ALTER TABLE "social_messages" ADD COLUMN "thumb_url" varchar(2000);--> statement-breakpoint
ALTER TABLE "social_messages" ADD COLUMN "spoiler" boolean DEFAULT false NOT NULL;