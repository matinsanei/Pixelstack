-- 0037: platform-wide social identity (Phase 0).
-- One profile per human, GLOBAL username — independent of the per-shop
-- users rows (migration 0027). Hub users (shop_id='hub') link via user_id.
-- Usernames are stored lowercase; validation lives in
-- services/platform-profile.service.js (same regex mirrored in CHECK).
CREATE TABLE "platform_profiles" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "username" varchar(40) NOT NULL,
  "display_name" varchar(120),
  "avatar_url" varchar(500),
  "bio" varchar(280),
  "created_at" timestamp DEFAULT now(),
  "updated_at" timestamp DEFAULT now(),
  CONSTRAINT "platform_profiles_username_format"
    CHECK ("username" ~ '^[a-z0-9][a-z0-9._-]{1,38}[a-z0-9]$')
);
CREATE UNIQUE INDEX "platform_profiles_username_unique" ON "platform_profiles" ("username");
CREATE UNIQUE INDEX "platform_profiles_user_unique" ON "platform_profiles" ("user_id");
-- Prefix search (typeahead): varchar_pattern_ops serves LIKE 'prefix%'.
CREATE INDEX "platform_profiles_username_prefix" ON "platform_profiles" ("username" varchar_pattern_ops);
