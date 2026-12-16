#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

# Clean defaults so both local runs and CI (ubuntu-latest) boot cleanly without warnings
export DOMAIN_NAME="${DOMAIN_NAME:-artemify.cloud}"
export EMAIL_FROM="${EMAIL_FROM:-noreply@artemify.cloud}"
export EMAIL_HOST="${EMAIL_HOST:-mailpit}"
export EMAIL_PORT="${EMAIL_PORT:-1025}"
export SALEOR_DB_PASSWORD="${SALEOR_DB_PASSWORD:-changeme_saleor_db_password}"
export HUB_SSO_SECRET="${HUB_SSO_SECRET:-pixelstack_dev_hub_sso_secret_change_me}"
export LLDAP_ADMIN_PASSWORD="${LLDAP_ADMIN_PASSWORD:-changeme_lldap_admin_password}"
export LLDAP_JWT_SECRET="${LLDAP_JWT_SECRET:-pixelstack_dev_lldap_jwt_secret_change_me}"
export PREVIEW_SIGNING_SECRET="${PREVIEW_SIGNING_SECRET:-pixelstack_dev_preview_signing_secret}"
export PAYLOAD_REVALIDATE_SECRET="${PAYLOAD_REVALIDATE_SECRET:-pixelstack_dev_payload_revalidate_secret}"
export REALTIME_TICKET_SECRET="${REALTIME_TICKET_SECRET:-pixelstack_dev_realtime_ticket_secret}"
export MINIO_ROOT_USER="${MINIO_ROOT_USER:-minioadmin}"
export MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-changeme_minio_password}"
export STOAT_RABBIT_USER="${STOAT_RABBIT_USER:-stoat}"
export STOAT_RABBIT_PASS="${STOAT_RABBIT_PASS:-stoat_local_pass}"
export REVOLT__DATABASE__REDIS="${REVOLT__DATABASE__REDIS:-redis://:changeme_redis_password@redis-master:6379}"
export REVOLT__DATABASE__MONGODB="${REVOLT__DATABASE__MONGODB:-mongodb://stoat-mongo:27017}"
export REVOLT__RABBIT__HOST="${REVOLT__RABBIT__HOST:-stoat-rabbit}"
export REVOLT__RABBIT__USERNAME="${REVOLT__RABBIT__USERNAME:-stoat}"
# Client password must match the broker password (STOAT_RABBIT_PASS).
export REVOLT__RABBIT__PASSWORD="${REVOLT__RABBIT__PASSWORD:-$STOAT_RABBIT_PASS}"
# Stable test-admin identity for the black-box E2E suite (repeated runs).
export E2E_ADMIN_EMAIL="${E2E_ADMIN_EMAIL:-e2e-admin@artemify.cloud}"
export E2E_ADMIN_PASSWORD="${E2E_ADMIN_PASSWORD:-E2eAdmin!Pass#2026}"
export E2E_ALLOW_FIRST_ADMIN_SETUP="${E2E_ALLOW_FIRST_ADMIN_SETUP:-0}"

TS="$(date -u +%Y%m%dT%H%M%SZ)"
LOG_DIR="$ROOT_DIR/logs/stack-verify-$TS"
mkdir -p "$LOG_DIR"

echo "=== [1/5] Preparing network & configs ==="
docker network create pixelstack-network >/dev/null 2>&1 || true

if [ ! -f stoat/Revolt.toml ] && [ -f stoat/Revolt.toml.example ]; then
  cp stoat/Revolt.toml.example stoat/Revolt.toml
fi
if [ ! -f stoat/secrets.env ]; then
  touch stoat/secrets.env
fi
if [ -d private_key.pem ]; then
  rmdir private_key.pem >/dev/null 2>&1 || true
fi
if [ ! -f private_key.pem ]; then
  openssl genrsa -out private_key.pem 2048 >/dev/null 2>&1 || true
fi
mkdir -p traefik/certs
if [ ! -s traefik/certs/artemify-fullchain.pem ] || [ ! -s traefik/certs/artemify-key.pem ]; then
  openssl req -x509 -nodes -newkey rsa:2048 -days 30 \
    -keyout traefik/certs/artemify-key.pem \
    -out traefik/certs/artemify-fullchain.pem \
    -subj "/CN=*.${DOMAIN_NAME}" >/dev/null 2>&1 || true
fi

echo "=== [2/5] Starting full PixelStack stack (docker compose up -d) ==="
MAILPIT_OVERRIDE="$LOG_DIR/e2e-mailpit.override.yml"
cat > "$MAILPIT_OVERRIDE" <<EOM
services:
  custom-api:
    environment:
      EMAIL_HOST: "${EMAIL_HOST}"
      EMAIL_PORT: "${EMAIL_PORT}"
EOM
docker compose -f docker-compose.yml -f "$MAILPIT_OVERRIDE" up -d 2>&1 | tee "$LOG_DIR/compose-up.log"

HEALTH_WAIT_TIMEOUT="${HEALTH_WAIT_TIMEOUT:-480}"
echo "=== [3/5] Waiting for core services to become Healthy (timeout: ${HEALTH_WAIT_TIMEOUT}s) ==="
REQUIRED_HEALTHY=(
  "pixelstack_postgres_primary"
  "pixelstack_pgbouncer"
  "pixelstack_saleor_db"
  "pixelstack_redis_master"
  "pixelstack_rustfs_lb"
  "pixelstack_saleor_rust"
  "pixelstack_saleor_api"
  "pixelstack_custom_api"
  "pixelstack_social_rust"
  "pixelstack_realtime"
  "pixelstack_web_frontend"
  "nginx-static"
  "varnish-cache"
  "pixelstack_stoat_rabbit"
  "pixelstack_postgres_backup"
)

DEADLINE=$((SECONDS + HEALTH_WAIT_TIMEOUT))
while true; do
  ALL_OK=true
  PENDING=()
  for c in "${REQUIRED_HEALTHY[@]}"; do
    status=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$c" 2>/dev/null || echo "missing")
    if [ "$status" != "healthy" ] && [ "$status" != "running" ]; then
      ALL_OK=false
      PENDING+=("$c:$status")
    fi
  done
  if [ "$ALL_OK" = true ]; then
    echo "All ${#REQUIRED_HEALTHY[@]} required services are healthy!"
    break
  fi
  if [ "$SECONDS" -ge "$DEADLINE" ]; then
    echo "TIMEOUT waiting for services: ${PENDING[*]}"
    for item in "${PENDING[@]}"; do
      cname="${item%%:*}"
      echo "--- Last 25 log lines for pending service: $cname ---"
      docker logs --tail 25 "$cname" 2>&1 || true
    done
    break
  fi
  echo "Waiting (${#PENDING[@]} pending): ${PENDING[*]}"
  sleep 5
done

echo "=== [4/5] Running inter-service connectivity & E2E smoke tests ==="
PASS_COUNT=0
FAIL_COUNT=0

run_check() {
  local name="$1"
  shift
  if "$@" >"$LOG_DIR/check-${name}.log" 2>&1; then
    echo "  [PASS] $name"
    PASS_COUNT=$((PASS_COUNT + 1))
  else
    echo "  [FAIL] $name (see $LOG_DIR/check-${name}.log)"
    FAIL_COUNT=$((FAIL_COUNT + 1))
  fi
}

run_check "postgres-primary" docker exec pixelstack_postgres_primary pg_isready -U pixelstack -d pixelstack_db
run_check "saleor-db" docker exec pixelstack_saleor_db pg_isready -U saleor -d saleor
run_check "redis-master" docker exec pixelstack_redis_master redis-cli -a "${REDIS_PASSWORD:-changeme_redis_password}" ping
run_check "saleor-rust-health" docker exec pixelstack_custom_api sh -c "wget -qO- http://saleor-rust:8000/health | grep -q ok"
run_check "saleor-rust-graphql" docker exec pixelstack_custom_api sh -c 'wget -qO- --header="Content-Type: application/json" --post-data="{\"query\":\"{ __schema { queryType { name } } }\"}" http://saleor-rust:8000/graphql/ | grep -q queryType'
run_check "custom-api-health" docker exec pixelstack_custom_api sh -c "wget -qO- http://127.0.0.1:3000/health | grep -qE 'healthy|ok'"
run_check "web-frontend" docker exec pixelstack_custom_api sh -c "wget -qO- http://web-frontend:3000/health >/dev/null"
run_check "rustfs-lb" docker exec pixelstack_rustfs_lb sh -c "curl -sf http://rustfs-1:9000/health >/dev/null"
run_check "social-rust-health" docker exec pixelstack_custom_api sh -c "wget -qO- http://social-rust:8080/health >/dev/null || wget -qO- http://social-rust:50052/ >/dev/null"
run_check "realtime-health" docker exec pixelstack_custom_api sh -c "wget -qO- http://realtime:8081/ready | grep -q ready"
run_check "stoat-rabbit" docker exec pixelstack_stoat_rabbit rabbitmq-diagnostics -q ping
run_check "stoat-mongo" docker exec pixelstack_stoat_mongo sh -c "mongosh --quiet --eval \"db.adminCommand('ping').ok\" | grep -q 1"

echo "=== [4b/5] Running black-box user-journey E2E suite ==="
run_check "blackbox-e2e" docker run --rm \
  --network pixelstack-network \
  -v "$ROOT_DIR/tests/e2e/blackbox-e2e.mjs:/e2e/blackbox-e2e.mjs:ro" \
  -v "$LOG_DIR:/logs" \
  -e E2E_API_URL="http://custom-api:3000" \
  -e E2E_SALEOR_URL="http://saleor-rust:8000/graphql/" \
  -e E2E_WEB_URL="http://web-frontend:3000" \
  -e E2E_REPORT_PATH="/logs/e2e-report.json" \
  -e E2E_ADMIN_EMAIL="${E2E_ADMIN_EMAIL}" \
  -e E2E_ADMIN_PASSWORD="${E2E_ADMIN_PASSWORD}" \
  -e E2E_ALLOW_FIRST_ADMIN_SETUP="${E2E_ALLOW_FIRST_ADMIN_SETUP}" \
  -e E2E_MAILPIT_URL="${E2E_MAILPIT_URL:-http://mailpit:8025}" \
  node:22-alpine node /e2e/blackbox-e2e.mjs

echo "=== [5/5] Saving container statuses & logs to $LOG_DIR ==="
docker compose ps -a --format "table {{.Name}}\t{{.Service}}\t{{.Status}}" > "$LOG_DIR/summary.txt" 2>&1 || true
cat "$LOG_DIR/summary.txt"

for cid in $(docker compose ps -aq 2>/dev/null); do
  cname=$(docker inspect -f '{{.Name}}' "$cid" | sed 's|^/||')
  docker logs --tail 200 "$cid" > "$LOG_DIR/${cname}.log" 2>&1 || true
done

echo ""
echo "Verification complete: PASS=$PASS_COUNT FAIL=$FAIL_COUNT"
echo "All logs saved to: $LOG_DIR"

if [ "$ALL_OK" != true ] || [ "$FAIL_COUNT" -gt 0 ]; then
  exit 1
fi
