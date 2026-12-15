-- Persistence-level guard for normalized per-shop phone uniqueness.
-- A trigger (not a unique index) keeps the migration collision-safe when
-- existing rows already normalize to the same value.
CREATE OR REPLACE FUNCTION users_phone_normalized_unique_guard() RETURNS trigger AS $$
DECLARE
  norm text;
BEGIN
  IF NEW.phone IS NULL THEN
    RETURN NEW;
  END IF;
  norm := translate(
    regexp_replace(replace(NEW.phone, chr(160), ''), '[\s()-]+', '', 'g'),
    '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',
    '01234567890123456789'
  );
  -- Serialize concurrent writers for the same shop + normalized phone under
  -- READ COMMITTED so the check cannot miss another uncommitted row.
  PERFORM pg_advisory_xact_lock(hashtextextended(NEW.shop_id::text || ':' || norm, 0));
  IF EXISTS (
    SELECT 1 FROM users u
    WHERE u.shop_id = NEW.shop_id
      AND u.id <> NEW.id
      AND u.phone IS NOT NULL
      AND translate(
        regexp_replace(replace(u.phone, chr(160), ''), '[\s()-]+', '', 'g'),
        '۰۱۲۳۴۵۶۷۸۹٠١٢٣٤٥٦٧٨٩',
        '01234567890123456789'
      ) = norm
  ) THEN
    RAISE EXCEPTION 'phone number (normalized) already registered in this shop'
      USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS users_phone_normalized_unique ON users;
--> statement-breakpoint
CREATE TRIGGER users_phone_normalized_unique
  BEFORE INSERT OR UPDATE OF phone ON users
  FOR EACH ROW EXECUTE FUNCTION users_phone_normalized_unique_guard();
