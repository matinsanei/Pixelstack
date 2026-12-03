#!/bin/sh
# Apply schema/role isolation during the postgres image's init phase.
# Passwords come from the environment so no literal placeholder is ever used.
set -eu

: "${POSTGRES_USER:?POSTGRES_USER is required}"
: "${POSTGRES_DB:?POSTGRES_DB is required}"
: "${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}"

SVC_SALEOR_PASSWORD="${SVC_SALEOR_PASSWORD:-$POSTGRES_PASSWORD}"
SVC_PIXELSTACK_API_PASSWORD="${SVC_PIXELSTACK_API_PASSWORD:-$POSTGRES_PASSWORD}"
SVC_AR_CMS_PASSWORD="${SVC_AR_CMS_PASSWORD:-$POSTGRES_PASSWORD}"
SVC_ARTEMIFY_PASSWORD="${SVC_ARTEMIFY_PASSWORD:-$POSTGRES_PASSWORD}"
SVC_AUTHELIA_PASSWORD="${SVC_AUTHELIA_PASSWORD:-$POSTGRES_PASSWORD}"
PGBOUNCER_AUTH_PASSWORD="${PGBOUNCER_AUTH_PASSWORD:-$POSTGRES_PASSWORD}"

psql -v ON_ERROR_STOP=1 \
  --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -v svc_saleor_password="$SVC_SALEOR_PASSWORD" \
  -v svc_pixelstack_api_password="$SVC_PIXELSTACK_API_PASSWORD" \
  -v svc_ar_cms_password="$SVC_AR_CMS_PASSWORD" \
  -v svc_artemify_password="$SVC_ARTEMIFY_PASSWORD" \
  -v svc_authelia_password="$SVC_AUTHELIA_PASSWORD" \
  -v pgbouncer_auth_password="$PGBOUNCER_AUTH_PASSWORD" \
  -f /docker-entrypoint-initdb.d/00-isolate-schemas.sql.tpl
