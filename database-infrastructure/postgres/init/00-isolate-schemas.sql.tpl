-- Logical schema and least-privilege role isolation for PixelStack + Artemify.
-- Rendered by 00-isolate-schemas.sh with psql -v variables; never edit the
-- committed template to contain real passwords.
--
-- Variables (all required): svc_saleor_password, svc_pixelstack_api_password,
-- svc_ar_cms_password, svc_artemify_password, svc_authelia_password,
-- pgbouncer_auth_password.

-- Note: psql does not interpolate `:'var'` inside dollar-quoted blocks, so
-- role creation uses \gexec with format(...) instead of a DO block.

SELECT format('CREATE ROLE svc_saleor LOGIN PASSWORD %L', :'svc_saleor_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_saleor') \gexec
ALTER ROLE svc_saleor PASSWORD :'svc_saleor_password';

SELECT format('CREATE ROLE svc_pixelstack_api LOGIN PASSWORD %L', :'svc_pixelstack_api_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_pixelstack_api') \gexec
ALTER ROLE svc_pixelstack_api PASSWORD :'svc_pixelstack_api_password';

SELECT format('CREATE ROLE svc_ar_cms LOGIN PASSWORD %L', :'svc_ar_cms_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_ar_cms') \gexec
ALTER ROLE svc_ar_cms PASSWORD :'svc_ar_cms_password';

SELECT format('CREATE ROLE svc_artemify LOGIN PASSWORD %L', :'svc_artemify_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_artemify') \gexec
ALTER ROLE svc_artemify PASSWORD :'svc_artemify_password';

SELECT format('CREATE ROLE svc_authelia LOGIN PASSWORD %L', :'svc_authelia_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'svc_authelia') \gexec
ALTER ROLE svc_authelia PASSWORD :'svc_authelia_password';

-- Dedicated account PgBouncer uses to read SCRAM verifiers.
SELECT format('CREATE ROLE pgbouncer_auth LOGIN PASSWORD %L', :'pgbouncer_auth_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'pgbouncer_auth') \gexec
ALTER ROLE pgbouncer_auth PASSWORD :'pgbouncer_auth_password';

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

-- PgBouncer auth_query reads verifiers through this SECURITY DEFINER helper so
-- pgbouncer_auth never needs broad pg_shadow access itself.
CREATE OR REPLACE FUNCTION public.pgbouncer_get_auth(uname TEXT)
RETURNS TABLE(usename NAME, passwd TEXT)
LANGUAGE sql
SECURITY DEFINER
SET search_path = pg_catalog
AS $$
    SELECT u.usename, u.passwd::text FROM pg_shadow u WHERE u.usename = uname;
$$;

REVOKE ALL ON FUNCTION public.pgbouncer_get_auth(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pgbouncer_get_auth(TEXT) TO pgbouncer_auth;
