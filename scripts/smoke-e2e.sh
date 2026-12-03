#!/usr/bin/env bash
set -euo pipefail

TRAEFIK_PING_URL="${TRAEFIK_PING_URL:-http://127.0.0.1:8089/ping}"
SALEOR_URL="${SALEOR_URL:-http://127.0.0.1:8000/graphql/}"
CMS_URL="${CMS_URL:-http://127.0.0.1:3100/health}"
STOREFRONT_URL="${STOREFRONT_URL:-http://127.0.0.1:8080/}"
SSO_URL="${SSO_URL:-http://127.0.0.1:3000/api/auth/session}"

CURL_OPTS=(--connect-timeout 5 --max-time 15)

if [ "${SMOKE_BOOT:-0}" = "1" ]; then
  echo "[0/5] Booting Compose profiles..."
  docker compose --profile core --profile commerce --profile artemify up -d --wait
fi

echo "[1/5] Checking Traefik health..."
curl -fsS "${CURL_OPTS[@]}" "${TRAEFIK_PING_URL}" >/dev/null

echo "[2/5] Checking saleor-rust product GraphQL query..."
gql_res="$(curl -fsS "${CURL_OPTS[@]}" -X POST "${SALEOR_URL}" \
  -H "Content-Type: application/json" \
  -d '{"query":"{ products(first: 1) { edges { node { id } } } }"}')"
echo "${gql_res}" | grep -q '"products"'
if echo "${gql_res}" | grep -q '"errors"'; then
  echo "GraphQL returned errors: ${gql_res}"
  exit 1
fi

echo "[3/5] Checking Artemis/CMS health..."
curl -fsS "${CURL_OPTS[@]}" "${CMS_URL}" >/dev/null

echo "[4/5] Checking storefront HTTP 200..."
code="$(curl -s "${CURL_OPTS[@]}" -o /dev/null -w "%{http_code}" "${STOREFRONT_URL}")"
if [ "${code}" -ne 200 ]; then
  echo "Expected HTTP 200 from storefront, got ${code}"
  exit 1
fi

echo "[5/5] Checking SSO endpoint reachability..."
sso_code="$(curl -s "${CURL_OPTS[@]}" -o /dev/null -w "%{http_code}" "${SSO_URL}")"
if [ "${sso_code}" -ge 500 ] || [ "${sso_code}" -eq 000 ]; then
  echo "Expected non-5xx from SSO endpoint, got ${sso_code}"
  exit 1
fi

echo "All smoke checks passed."
