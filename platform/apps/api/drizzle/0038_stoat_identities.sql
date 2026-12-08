-- 0038: Stoat chat identity bridge (Phase 0 groundwork).
-- Maps each hub user to exactly one Stoat (Revolt-compatible) account.
-- Passwords are NEVER stored here — they live in the encrypted vault
-- (shop_secrets, shop_id='hub', key STOAT_PW_<USERID>). Email is stored so
-- session login can re-derive credentials without asking the user.
CREATE TABLE "stoat_identities" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "stoat_user_id" text NOT NULL,
  "stoat_username" text,
  "stoat_email" text NOT NULL,
  "created_at" timestamp DEFAULT now()
);
CREATE UNIQUE INDEX "stoat_identities_user_unique" ON "stoat_identities" ("user_id");
CREATE UNIQUE INDEX "stoat_identities_stoat_user_unique" ON "stoat_identities" ("stoat_user_id");
