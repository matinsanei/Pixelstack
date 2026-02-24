#!/bin/bash

# Upload Test Plugin to Artemis
# این اسکریپت پلاگین تست رو آپلود می‌کنه

set -e

API_URL="${API_URL:-http://localhost:3100}"
PLUGIN_FILE="ConfigurableAlert.tsx"

echo "🚀 Uploading test plugin: $PLUGIN_FILE"
echo "📡 API URL: $API_URL"
echo ""

# Check if file exists
if [ ! -f "$PLUGIN_FILE" ]; then
    echo "❌ Error: $PLUGIN_FILE not found!"
    echo "Please run this script from the test-plugins directory"
    exit 1
fi

# Upload plugin
echo "📤 Uploading..."
response=$(curl -s -X POST "$API_URL/api/plugins/upload" \
    -F "file=@$PLUGIN_FILE" \
    -F "version=1.0.0" \
    -F "author=Artemis Team" \
    -F "license=MIT")

# Check response
if echo "$response" | grep -q '"success":true'; then
    echo "✅ Plugin uploaded successfully!"
    echo ""
    echo "📋 Response:"
    echo "$response" | jq '.' 2>/dev/null || echo "$response"
    echo ""
    echo "🎯 Next steps:"
    echo "1. Go to: http://artemis.pixelstack.cloud/plugins"
    echo "2. Find 'Configurable Alert Box' plugin"
    echo "3. Click 'Manage' to see configuration options"
    echo "4. Configure the plugin settings"
else
    echo "❌ Upload failed!"
    echo ""
    echo "Response:"
    echo "$response"
    exit 1
fi
