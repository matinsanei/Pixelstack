-- Add plugin_stack JSONB column to social_posts for multi-plugin feed posts
ALTER TABLE "social_posts" ADD COLUMN IF NOT EXISTS "plugin_stack" jsonb;
