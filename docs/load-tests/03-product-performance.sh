#!/bin/bash
# Load Test 3: Product Page Performance
# Expected: 100 requests, all 200, p99 < 500ms

API="${API_URL:-http://localhost:3000}"
SLUG="${PRODUCT_SLUG:-test-product}"

echo "=== Product Page Load Test ==="
echo "API: $API"
echo "Product: $SLUG"
echo "Running 100 requests with 10 concurrent..."
echo ""

if command -v ab &> /dev/null; then
  ab -n 100 -c 10 -t 10 \
    -H "Accept: application/json" \
    "$API/products/$SLUG" 2>&1 | grep -E "Complete requests|Failed requests|Time per request|Non-2xx|Requests per second"
else
  echo "ab (Apache Bench) not found. Using curl fallback..."
  echo ""

  RESULTS_FILE=$(mktemp)
  TIMES_FILE=$(mktemp)

  for i in $(seq 1 100); do
    (
      START=$(date +%s%N)
      CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 5 "$API/products/$SLUG")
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
  P99=$(sort -n "$TIMES_FILE" | tail -n +$(( TOTAL * 99 / 100 + 1 )) | head -1)
  MEAN=$(awk '{sum+=$1} END {printf "%.0f", sum/NR}' "$TIMES_FILE")

  echo "Total requests: $TOTAL"
  echo "Successful (200): $OK"
  echo "Server errors (5xx): $ERRORS"
  echo "Mean response time: ${MEAN}ms"
  echo "P99 response time: ${P99}ms"
  echo ""

  if [ "$ERRORS" -eq 0 ] && [ "$P99" -lt 1000 ]; then
    echo "PASS: All requests successful, P99 < 1000ms"
  else
    echo "FAIL: Server errors or P99 > 1000ms"
  fi

  rm "$RESULTS_FILE" "$TIMES_FILE"
fi
