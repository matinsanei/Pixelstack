-- ============================================================
-- Tenant runtime role (Phase-1 multi-tenancy, least privilege)
-- ============================================================
-- WHY: the owner/superuser (pixelstack) bypasses RLS unconditionally —
-- even FORCE ROW LEVEL SECURITY does not apply to superusers or
-- BYPASSRLS roles. The API runtime MUST connect as this role, otherwise
-- every tenant_isolation policy is decorative.
--
-- SPLIT (permanent rule):
--   - DDL / drizzle migrations / seeds  → owner (pixelstack)
--   - API runtime (db, readDb, workers) → app_user (this role)
--
-- USAGE (ops, per database — run on every env incl. fresh provision):
--   psql -h <host> -U pixelstack -d <db> \
--     -v app_password="<APP_DB_PASSWORD>" \
--     -f src/db/init-scripts/tenant-roles.sql
-- (The :'var' interpolation below uses %L, which quotes the password as a
-- string literal — pass the RAW password, no extra quotes.)
--
-- Idempotent: safe to re-run (role altered, grants re-applied).
-- NOTE: add app_user + password to PgBouncer userlist / auth_query,
-- otherwise pooled connections for this role will be rejected.
-- ============================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_user') THEN
    EXECUTE format(
      'CREATE ROLE app_user WITH LOGIN NOSUPERUSER NOCREATEDB '
      'NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
      :'app_password'
    );
  ELSE
    EXECUTE format(
      'ALTER ROLE app_user WITH LOGIN NOSUPERUSER NOCREATEDB '
      'NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD %L',
      :'app_password'
    );
  END IF;
END
$$;

-- Least privilege on the current database only.
DO $$
BEGIN
  EXECUTE format(
    'GRANT CONNECT ON DATABASE %I TO app_user', current_database()
  );
END
$$;

GRANT USAGE ON SCHEMA public TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_user;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO app_user;

-- Future tables/sequences created by later migrations (owner = pixelstack)
-- automatically grant runtime privileges — no per-migration GRANT needed.
ALTER DEFAULT PRIVILEGES FOR ROLE pixelstack IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_user;
ALTER DEFAULT PRIVILEGES FOR ROLE pixelstack IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_user;
