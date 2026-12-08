-- Relax platform username format to honor a single-char creator handle.
-- Old rule required ≥3 chars (^x[1-38 chars]y). New rule: exactly 1 char
-- (e.g. "m" for the founder) OR the original 3–40 pattern. 2-char handles
-- stay intentionally rejected. App-level normalizeUsername (regex ≥3)
-- still governs API-side changes — this only unblocks direct founder edits.
ALTER TABLE "platform_profiles" DROP CONSTRAINT "platform_profiles_username_format";
ALTER TABLE "platform_profiles" ADD CONSTRAINT "platform_profiles_username_format"
  CHECK ("username" ~ '^([a-z0-9]|[a-z0-9][a-z0-9._-]{1,38}[a-z0-9])$');
