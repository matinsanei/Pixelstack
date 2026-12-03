#!/usr/bin/env bash
# End-to-end smoke test for the deployed stack.
#
# Targets default to published host ports; internal-only services are probed
# through `docker exec` so the script works without exposing them on the host.
# Every target can be overridden with an env var.
set -euo pipefail

TRAEFIK_PING_URL="${TRAEFIK_PING_URL:-http://127.0.0.1:8089/ping}"
SALEOR_URL="${SALEOR_URL:-}"                      # e.g. https://api-rust.example.com/graphql/
SALEOR_CONTAINER="${SALEOR_CONTAINER:-pixelstack_saleor_rust}"
CMS_CONTAINER="${CMS_CONTAINER:-pixelstack_social_rust}"
LLDAP_CONTAINER="${LLDAP_CONTAINER:-pixelstack_lldap}"
STOREFRONT_URL="${STOREFRONT_URL:-http://127.0.0.1:8080/}"
ARTEMIS_URL="${ARTEMIS_URL:-http://127.0.0.1:3100/health}"
WS_URL="${WS_URL:-}"                              # e.g. wss://rt.example.com/ws
WS_INSECURE="${WS_INSECURE:-0}"

CURL_OPTS=(--connect-timeout 5 --max-time 15)
CURL_TLS=()
if [ "${WS_INSECURE}" = "1" ]; then
  CURL_TLS=(-k)
fi

fail() {
  echo "FAIL: $*" >&2
  exit 1
}

if [ "${SMOKE_BOOT:-0}" = "1" ]; then
  echo "[0/6] Booting Compose stack..."
  docker compose up -d --wait
fi

echo "[1/6] Traefik health..."
curl -fsS "${CURL_OPTS[@]}" "${TRAEFIK_PING_URL}" >/dev/null || fail "Traefik ping ${TRAEFIK_PING_URL}"

echo "[2/6] saleor-rust product GraphQL query..."
gql_payload='{"query":"{ products(first: 1) { edges { node { id name } } } }"}'
if [ -n "${SALEOR_URL}" ]; then
  gql_res="$(curl -fsS "${CURL_OPTS[@]}" -X POST "${SALEOR_URL}" \
    -H "Content-Type: application/json" -d "${gql_payload}")" \
    || fail "saleor-rust GraphQL request to ${SALEOR_URL}"
else
  gql_res="$(docker exec "${SALEOR_CONTAINER}" wget -qO- \
    --header='Content-Type: application/json' \
    --post-data="${gql_payload}" http://localhost:8000/graphql/)" \
    || fail "saleor-rust GraphQL request inside ${SALEOR_CONTAINER}"
fi
echo "${gql_res}" | grep -q '"products"' || fail "saleor-rust response has no products: ${gql_res}"
if echo "${gql_res}" | grep -q '"errors"'; then
  fail "saleor-rust GraphQL errors: ${gql_res}"
fi

echo "[3/6] CMS (social-rust) health..."
docker exec "${CMS_CONTAINER}" wget -qO- http://localhost:8080/health | grep -q ok \
  || fail "social-rust /health"

echo "[4/6] Artemis SDUI health..."
curl -fsS "${CURL_OPTS[@]}" "${ARTEMIS_URL}" >/dev/null || fail "Artemis ${ARTEMIS_URL}"

echo "[5/6] Storefront HTTP 200..."
code="$(curl -s "${CURL_OPTS[@]}" -o /dev/null -w "%{http_code}" "${STOREFRONT_URL}")"
[ "${code}" = "200" ] || fail "storefront expected 200, got ${code}"

echo "[6/6] SSO directory + realtime WebSocket..."
docker exec "${LLDAP_CONTAINER}" curl -fsS --ipv4 http://127.0.0.1:17170/health >/dev/null \
  || fail "LLDAP health"
if [ -n "${WS_URL}" ]; then
  ws_code="$(curl -s "${CURL_TLS[@]}" "${CURL_OPTS[@]}" -o /dev/null -w "%{http_code}" \
    -H "Connection: Upgrade" -H "Upgrade: websocket" \
    -H "Sec-WebSocket-Version: 13" -H "Sec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==" \
    "${WS_URL}")" || true
  # 101 = upgraded; 401/403 = routed but authentication required. Both prove the
  # realtime gateway is reachable without Varnish in front of it.
  case "${ws_code}" in
    101|401|403) ;;
    *) fail "realtime WebSocket ${WS_URL} returned ${ws_code}" ;;
  esac
else
  echo "  WS_URL not set; skipping WebSocket handshake (set WS_URL=wss://rt.<domain>/ws)"
fi

echo "All smoke checks passed."
