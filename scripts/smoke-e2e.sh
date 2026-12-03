#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1}"
SALEOR_URL="${SALEOR_URL:-http://127.0.0.1:8000/graphql/}"
CMS_URL="${CMS_URL:-http://127.0.0.1:1337/health}"
STOREFRONT_URL="${STOREFRONT_URL:-http://127.0.0.1:4321/}"

echo "[1/4] Checking Traefik health..."
curl -fsS "${BASE_URL}:8080/ping" >/dev/null

echo "[2/4] Checking saleor-rust GraphQL..."
curl -fsS -X POST "${SALEOR_URL}" \
  -H "Content-Type: application/json" \
  -d '{"query":"{ __typename }"}' | grep -q "Query"

echo "[3/4] Checking ar-cms health..."
curl -fsS "${CMS_URL}" >/dev/null

echo "[4/4] Checking storefront HTTP 200..."
code="$(curl -s -o /dev/null -w "%{http_code}" "${STOREFRONT_URL}")"
if [ "${code}" -ne 200 ]; then
  echo "Expected HTTP 200 from storefront, got ${code}"
  exit 1
fi

echo "All smoke checks passed."
