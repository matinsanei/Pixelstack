#!/bin/bash
# Load Test 06: Multi-Tenancy Isolation (Phase 1)
# Runs against STAGING (never prod without approval): API="${API_URL:-https://api-staging...}"
# Expected: resolve known/unknown correct, CORS preflight correct, zero 5xx,
# cross-shop token reuse rejected (needs STAGING_TOKEN_A + STAGING_SHOP_B_HOST).
#
# Usage:
#   API_URL=https://api.example.com WEB_URL=https://shop.example.com \
#   STAGING_TOKEN_A=<shopA-access-token> STAGING_SHOP_B_HOST=shopB.example.com \
#   bash docs/load-tests/06-multitenant-isolation.sh

API="${API_URL:-http://localhost:3000}"
WEB="${WEB_URL:-http://localhost:3001}"
PASS=0; FAIL=0

check() { # check <name> <expected> <actual>
  if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "  PASS $1";
  else FAIL=$((FAIL+1)); echo "  FAIL $1 (expected=$2 got=$3)"; fi
}

echo "=== 1. Shop resolution ==="
KNOWN=$(curl -s --max-time 8 "$API/api/shops/resolve?host=localhost:3001" | grep -c '"known":true' || true)
check "localhost resolves known" "1" "$KNOWN"
UNKNOWN=$(curl -s --max-time 8 "$API/api/shops/resolve?host=typo-$RANDOM.artemify.cloud" | grep -c '"known":false' || true)
check "typo subdomain resolves unknown" "1" "$UNKNOWN"

echo "=== 2. CORS preflight (fail-closed) ==="
ALLOW_GOOD=$(curl -s -o /dev/null -D - --max-time 8 -X OPTIONS \
  -H "Origin: https://shop1.artemify.cloud" -H "Access-Control-Request-Method: GET" \
  "$API/api/shops/resolve" | grep -ci "access-control-allow-origin: https://shop1.artemify.cloud" || true)
check "wildcard subdomain preflight allowed" "1" "$ALLOW_GOOD"
ALLOW_EVIL=$(curl -s -o /dev/null -D - --max-time 8 -X OPTIONS \
  -H "Origin: https://evil.com" -H "Access-Control-Request-Method: GET" \
  "$API/api/shops/resolve" | grep -ci "access-control-allow-origin" || true)
check "foreign origin preflight rejected" "0" "$ALLOW_EVIL"

echo "=== 3. Cross-shop token reuse (needs staging creds) ==="
if [ -n "$STAGING_TOKEN_A" ] && [ -n "$STAGING_SHOP_B_HOST" ]; then
  CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 8 \
    -H "Authorization: Bearer $STAGING_TOKEN_A" -H "Host: $STAGING_SHOP_B_HOST" \
    "$API/api/me")
  check "shopA token on shopB host rejected (403)" "403" "$CODE"
else
  echo "  SKIP (set STAGING_TOKEN_A + STAGING_SHOP_B_HOST for the authenticated check)"
fi

echo "=== 4. Edge burst: 200 resolve requests, 20 concurrent, zero 5xx ==="
CODES=$(mktemp); trap 'rm -f "$CODES"' EXIT
for i in $(seq 1 200); do
  ( curl -s -o /dev/null -w "%{http_code}\n" --max-time 8 \
    "$API/api/shops/resolve?host=burst-$((i % 5)).artemify.cloud" >> "$CODES" ) &
  if [ $((i % 20)) -eq 0 ]; then wait; fi
done; wait
TOTAL=$(wc -l < "$CODES"); SERVER_ERR=$(grep -c -E "^5" "$CODES" || true)
check "200 responses, zero 5xx" "200-0" "$TOTAL-$SERVER_ERR"

echo ""
echo "RESULT: $PASS passed, $FAIL failed"
[ "$FAIL" -eq 0 ]
