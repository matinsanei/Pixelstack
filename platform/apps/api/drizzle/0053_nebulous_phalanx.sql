ALTER TABLE "social_channel_members" ADD COLUMN IF NOT EXISTS "role" varchar(20) DEFAULT 'subscriber' NOT NULL;--> statement-breakpoint
-- Backfill: creator rows become owners (created_by match). Idempotent.
UPDATE "social_channel_members" m SET "role" = 'owner' FROM "social_channels" c WHERE m."channel_id" = c."id" AND m."profile_id" = c."created_by" AND m."role" = 'subscriber';
