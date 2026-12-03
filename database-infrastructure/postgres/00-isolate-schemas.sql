-- Logical schema and least-privilege role isolation for PixelStack + Artemify.
-- Run via bootstrap script with psql -v variables for per-role passwords (never use literal placeholders in production).
-- Note: Mount under postgres/init/ (or execute during migration) so fresh clusters apply it automatically.

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_saleor') THEN
        CREATE ROLE svc_saleor WITH LOGIN PASSWORD 'REPLACE_AT_RUNTIME';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_pixelstack_api') THEN
        CREATE ROLE svc_pixelstack_api WITH LOGIN PASSWORD 'REPLACE_AT_RUNTIME';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_ar_cms') THEN
        CREATE ROLE svc_ar_cms WITH LOGIN PASSWORD 'REPLACE_AT_RUNTIME';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_artemify') THEN
        CREATE ROLE svc_artemify WITH LOGIN PASSWORD 'REPLACE_AT_RUNTIME';
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_authelia') THEN
        CREATE ROLE svc_authelia WITH LOGIN PASSWORD 'REPLACE_AT_RUNTIME';
    END IF;
END
$$;

CREATE SCHEMA IF NOT EXISTS saleor AUTHORIZATION svc_saleor;
CREATE SCHEMA IF NOT EXISTS pixelstack_api AUTHORIZATION svc_pixelstack_api;
CREATE SCHEMA IF NOT EXISTS ar_cms AUTHORIZATION svc_ar_cms;
CREATE SCHEMA IF NOT EXISTS artemify AUTHORIZATION svc_artemify;
CREATE SCHEMA IF NOT EXISTS auth AUTHORIZATION svc_authelia;

ALTER ROLE svc_saleor SET search_path TO saleor;
ALTER ROLE svc_pixelstack_api SET search_path TO pixelstack_api;
ALTER ROLE svc_ar_cms SET search_path TO ar_cms;
ALTER ROLE svc_artemify SET search_path TO artemify;
ALTER ROLE svc_authelia SET search_path TO auth;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
