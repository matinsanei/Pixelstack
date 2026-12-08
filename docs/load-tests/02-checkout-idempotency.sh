#!/bin/bash
# Load Test 2: Checkout Idempotency
# Expected: 10 requests with same clientReferenceId → only 1 order created

API="${API_URL:-http://localhost:3000}"
TOKEN="${AUTH_TOKEN:-<set-your-token>}"
REF="idem-test-$(date +%s%N)"

echo "=== Checkout Idempotency Test ==="
echo "API: $API"
echo "clientReferenceId: $REF"
echo "Sending 10 checkout requests..."
echo ""

RESULTS_FILE=$(mktemp)

for i in $(seq 1 10); do
  (
    RESP=$(curl -s --max-time 10 \
      -X POST "$API/payments/checkout" \
      -H "Content-Type: application/json" \
      -H "Authorization: Bearer $TOKEN" \
      -d "{\"gatewaySlug\":\"mock\",\"clientReferenceId\":\"$REF\",\"currency\":\"IRR\"}")
    ORDER_ID=$(echo "$RESP" | jq -r '.data.orderId // "null"')
    echo "$ORDER_ID" >> "$RESULTS_FILE"
  ) &
done
wait

echo "Order IDs returned:"
cat "$RESULTS_FILE"
echo ""

UNIQUE=$(sort -u "$RESULTS_FILE" | wc -l)
TOTAL=$(wc -l < "$RESULTS_FILE")
FAILED=$(grep -c "null" "$RESULTS_FILE" || true)

echo "Total requests: $TOTAL"
echo "Unique order IDs: $UNIQUE"
echo "Failed (null orderId): $FAILED"
echo ""

if [ "$UNIQUE" -eq 1 ] && [ "$FAILED" -eq 0 ]; then
  echo "PASS: All requests returned the same orderId (idempotent)"
else
  echo "FAIL: Multiple orders created or requests failed"
fi

rm "$RESULTS_FILE"
