#!/bin/bash

# Test signature generation
LICENSE_KEY="FULL-DEV"
HARDWARE_ID="ed280596b530bcd30e376ff0e445717d351a5599041191e7e02f2b654e14a046"
EXPIRES_AT="2035-02-02T20:23:02"
PRIVATE_KEY="your-hardcoded-private-key-here"

# Message format from Rust: license_key + hardware_id + expires_at
MESSAGE="${LICENSE_KEY}${HARDWARE_ID}${EXPIRES_AT}"

echo "Testing HMAC-SHA256 Signature Generation"
echo "========================================="
echo "License Key: $LICENSE_KEY"
echo "Hardware ID: $HARDWARE_ID"
echo "Expires At: $EXPIRES_AT"
echo "Message: $MESSAGE"
echo ""

# Generate signature using openssl (similar to Rust)
SIGNATURE=$(echo -n "$MESSAGE" | openssl dgst -sha256 -hmac "$PRIVATE_KEY" | awk '{print $2}')

echo "Expected Signature (HMAC-SHA256): $SIGNATURE"
echo ""

# Test with actual Edge Function
echo "Testing Edge Function..."
RESPONSE=$(curl -s -X POST 'https://ecctqsbsofriwgimnwvb.supabase.co/functions/v1/super-handler' \
  -H "apikey: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVjY3Rxc2Jzb2ZyaXdnaW1ud3ZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEwOTY0NTAsImV4cCI6MjA4NjY3MjQ1MH0.mouKxQDfs9qA_N8GZTxpdypQtfm3Sc2Uc-WRmMfncmM" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVjY3Rxc2Jzb2ZyaXdnaW1ud3ZiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzEwOTY0NTAsImV4cCI6MjA4NjY3MjQ1MH0.mouKxQDfs9qA_N8GZTxpdypQtfm3Sc2Uc-WRmMfncmM" \
  -H "Content-Type: application/json" \
  -d "{\"license_key\": \"$LICENSE_KEY\", \"hardware_id\": \"$HARDWARE_ID\"}")

echo "Edge Function Response:"
echo "$RESPONSE" | jq .

EDGE_SIGNATURE=$(echo "$RESPONSE" | jq -r '.signature')
echo ""
echo "Comparison:"
echo "  Local:  $SIGNATURE"
echo "  Edge:   $EDGE_SIGNATURE"

if [ "$SIGNATURE" == "$EDGE_SIGNATURE" ]; then
    echo "  ✅ Signatures MATCH!"
else
    echo "  ❌ Signatures DO NOT MATCH!"
fi
