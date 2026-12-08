-- 0032: hub inbox notifications + shop suspension flag
-- In-app notifications (GitHub-style inbox). Rows are per-user (broadcasts
-- fan out at send time) so reads are a trivial indexed query.
CREATE TABLE IF NOT EXISTS "hub_notifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "kind" varchar(32) NOT NULL DEFAULT 'info',
  "title" varchar(200) NOT NULL,
  "body" text NOT NULL DEFAULT '',
  "link" varchar(500),
  "read_at" timestamptz,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_hub_notifications_user" ON "hub_notifications" ("user_id", "created_at" DESC);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_hub_notifications_unread" ON "hub_notifications" ("user_id") WHERE "read_at" IS NULL;
--> statement-breakpoint
-- Shop suspension (reversible kill-switch). Enforcement lives in the
-- suspension guard middleware (403s shop traffic, admins/hub unaffected).
ALTER TABLE "hub_applications" ADD COLUMN IF NOT EXISTS "suspended" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
ALTER TABLE "hub_applications" ADD COLUMN IF NOT EXISTS "suspended_reason" text;
--> statement-breakpoint
ALTER TABLE "hub_applications" ADD COLUMN IF NOT EXISTS "suspended_at" timestamptz;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_hub_applications_suspended" ON "hub_applications" ("suspended") WHERE "suspended" = true;
