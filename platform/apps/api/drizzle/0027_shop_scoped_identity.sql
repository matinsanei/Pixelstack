-- 0027: Per-shop customer identity.
--
-- Before: users.email / users.phone were GLOBALLY unique, so the same phone
-- or email could never register on two shops — a second shop's register hit
-- 23505 even though the account belonged to another shop.
--
-- After: identity is (shop_id, email) / (shop_id, phone). The same phone can
-- own a separate account row per shop; login/register/OTP are all scoped by
-- the request shop, so a shop-A account never authenticates on shop B.
--
-- NULL semantics (Postgres): UNIQUE treats NULLs as distinct, so phone-only
-- rows (email NULL) and email-only rows (phone NULL) never collide.

ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_email_key";
ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_phone_key";

ALTER TABLE "users"
  ADD CONSTRAINT "users_shop_email_unique" UNIQUE ("shop_id", "email");
ALTER TABLE "users"
  ADD CONSTRAINT "users_shop_phone_unique" UNIQUE ("shop_id", "phone");
