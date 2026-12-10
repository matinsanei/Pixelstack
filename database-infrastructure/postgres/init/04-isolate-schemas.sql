-- Logical schema isolation for shared PostgreSQL cluster (Issue #41)
-- Ensures clear namespace boundaries between PixelStack API, ar-cms, Artemify, and Auth.

CREATE SCHEMA IF NOT EXISTS pixelstack_api;
CREATE SCHEMA IF NOT EXISTS ar_cms;
CREATE SCHEMA IF NOT EXISTS artemify;
CREATE SCHEMA IF NOT EXISTS auth;

-- Preserve default public schema compatibility while preventing unprivileged cross-schema creation
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

COMMENT ON SCHEMA pixelstack_api IS 'PixelStack Commerce Node.js API logical schema';
COMMENT ON SCHEMA ar_cms IS 'ar-cms (Payload/Rust CMS) logical schema';
COMMENT ON SCHEMA artemify IS 'Artemify multi-tenant social/hub logical schema';
COMMENT ON SCHEMA auth IS 'Shared SSO/LLDAP/session logical schema';
