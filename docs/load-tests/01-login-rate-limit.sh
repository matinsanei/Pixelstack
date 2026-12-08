#!/bin/bash
# Load Test 1: Login Rate Limit
# Expected: After 5 attempts, subsequent requests return 429

API="${API_URL:-http://localhost:3000}"
EMAIL="loadtest_$(date +%s)@test.com"
PASS="wrong-password"

echo "=== Login Rate Limit Test ==="
echo "API: $API"
echo "Sending 20 concurrent login attempts..."
echo ""

RESULTS_FILE=$(mktemp)

for i in $(seq 1 20); do
  (
    CODE=$(curl -s -o /dev/null -w "%{http_code}" \
      --max-time 5 \
      -X POST "$API/auth/login" \
      -H "Content-Type: application/json" \
      -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
    echo "$CODE" >> "$RESULTS_FILE"
  ) &
done
wait

echo "Results:"
sort "$RESULTS_FILE" | uniq -c | sort -rn
echo ""

TOTAL=$(wc -l < "$RESULTS_FILE")
RATE_LIMITED=$(grep -c "429" "$RESULTS_FILE" || true)
FAILED=$(grep -c "500" "$RESULTS_FILE" || true)

echo "Total requests: $TOTAL"
echo "Rate limited (429): $RATE_LIMITED"
echo "Server errors (500): $FAILED"
echo ""

if [ "$RATE_LIMITED" -gt 0 ] && [ "$FAILED" -eq 0 ]; then
  echo "PASS: Rate limiting works, no server errors"
else
  echo "FAIL: Rate limit not working or server errors occurred"
fi

rm "$RESULTS_FILE"
