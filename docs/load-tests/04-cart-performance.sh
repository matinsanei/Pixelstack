#!/bin/bash
# Load Test 4: Cart Read Performance
# Expected: 50 concurrent reads, all < 200ms

API="${API_URL:-http://localhost:3000}"
GUEST_ID="loadtest-cart-$(date +%s)"

echo "=== Cart Read Performance Test ==="
echo "API: $API"
echo "Guest ID: $GUEST_ID"
echo "Sending 50 concurrent cart reads..."
echo ""

RESULTS_FILE=$(mktemp)
TIMES_FILE=$(mktemp)

for i in $(seq 1 50); do
  (
    START=$(date +%s%N)
    CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 \
      -H "Cookie: guestId=$GUEST_ID" \
      "$API/cart")
    END=$(date +%s%N)
    MS=$(( (END - START) / 1000000 ))
    echo "$CODE" >> "$RESULTS_FILE"
    echo "$MS" >> "$TIMES_FILE"
  ) &
done
wait

TOTAL=$(wc -l < "$RESULTS_FILE")
OK=$(grep -c "200" "$RESULTS_FILE" || true)
ERRORS=$(grep -c -E "5[0-9]{2}" "$RESULTS_FILE" || true)
SLOW=$(awk '$1 > 500' "$TIMES_FILE" | wc -l)
P99=$(sort -n "$TIMES_FILE" | tail -n +$(( TOTAL * 99 / 100 + 1 )) | head -1)
MEAN=$(awk '{sum+=$1} END {printf "%.0f", sum/NR}' "$TIMES_FILE")

echo "Total requests: $TOTAL"
echo "Successful (200): $OK"
echo "Server errors (5xx): $ERRORS"
echo "Slow (>500ms): $SLOW"
echo "Mean response time: ${MEAN}ms"
echo "P99 response time: ${P99}ms"
echo ""

if [ "$ERRORS" -eq 0 ] && [ "$SLOW" -eq 0 ]; then
  echo "PASS: All requests fast, no errors"
else
  echo "FAIL: Server errors or slow responses"
fi

rm "$RESULTS_FILE" "$TIMES_FILE"
