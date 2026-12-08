ALTER TABLE "platform_profiles" ADD COLUMN "is_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "social_channels" ADD COLUMN "visibility" varchar(10) DEFAULT 'public' NOT NULL;--> statement-breakpoint
ALTER TABLE "social_groups" ADD COLUMN "visibility" varchar(10) DEFAULT 'public' NOT NULL;