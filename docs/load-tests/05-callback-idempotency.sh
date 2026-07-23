#!/bin/bash
# Load Test 5: Payment Callback Idempotency
# Expected: 5 identical callbacks → only 1 processes payment

API="${API_URL:-http://localhost:3000}"
TX_ID="${TX_ID:-<set-your-transaction-id>}"

echo "=== Payment Callback Idempotency Test ==="
echo "API: $API"
echo "Transaction ID: $TX_ID"
echo "Sending 5 identical callbacks..."
echo ""

RESULTS_FILE=$(mktemp)

for i in $(seq 1 5); do
  RESP=$(curl -s --max-time 10 \
    -X POST "$API/payments/callback/mock" \
    -H "Content-Type: application/json" \
    -d "{\"txId\":\"$TX_ID\",\"status\":\"success\"}")
  
  STATUS=$(echo "$RESP" | jq -r '.data.status // "error"')
  SUCCESS=$(echo "$RESP" | jq -r '.success')
  
  echo "Callback $i: status=$STATUS success=$SUCCESS"
  echo "$STATUS" >> "$RESULTS_FILE"
done

echo ""
echo "All statuses:"
cat "$RESULTS_FILE"
echo ""

UNIQUE=$(sort -u "$RESULTS_FILE" | wc -l)
TOTAL=$(wc -l < "$RESULTS_FILE")

echo "Total callbacks: $TOTAL"
echo "Unique statuses: $UNIQUE"
echo ""

if [ "$UNIQUE" -eq 1 ]; then
  echo "PASS: All callbacks returned consistent result (idempotent)"
  echo ""
  echo "Manual verification needed:"
  echo "  1. Check DB: Only 1 payment_webhook record for this txId"
  echo "  2. Check DB: Order payment_status changed only once"
  echo "  3. Check DB: No duplicate order_items created"
else
  echo "FAIL: Callbacks returned different results"
fi

rm "$RESULTS_FILE"
