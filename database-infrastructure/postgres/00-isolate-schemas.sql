-- Logical database and least-privilege role isolation for PixelStack + Artemify
-- Run during initial cluster bootstrap with runtime-injected passwords.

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
CREATE SCHEMA IF NOT EXISTS authelia AUTHORIZATION svc_authelia;

REVOKE ALL ON SCHEMA public FROM PUBLIC;
