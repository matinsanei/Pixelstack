#!/bin/bash

# Frontend Configuration Test Script
# Tests if the Plugin Dashboard correctly displays configSchema

echo "🧪 Testing Frontend Plugin Configuration Display"
echo "================================================"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test 1: Check if API returns manifest with configSchema
echo "📡 Test 1: API Response Check"
echo "----------------------------"
RESPONSE=$(curl -s http://localhost:3100/api/plugins/live-registry)
CONFIG_COUNT=$(echo "$RESPONSE" | jq '.plugins[] | select(.id == "configurablealert") | .manifest.configSchema | length')

if [ "$CONFIG_COUNT" -gt 0 ]; then
    echo -e "${GREEN}✅ PASS${NC}: API returns configSchema with $CONFIG_COUNT fields"
else
    echo -e "${RED}❌ FAIL${NC}: API does not return configSchema"
    exit 1
fi

echo ""

# Test 2: Check if manifest field exists
echo "📦 Test 2: Manifest Field Check"
echo "-------------------------------"
HAS_MANIFEST=$(echo "$RESPONSE" | jq '.plugins[] | select(.id == "configurablealert") | has("manifest")')

if [ "$HAS_MANIFEST" = "true" ]; then
    echo -e "${GREEN}✅ PASS${NC}: Plugin has manifest field"
else
    echo -e "${RED}❌ FAIL${NC}: Plugin missing manifest field"
    exit 1
fi

echo ""

# Test 3: Display configSchema details
echo "🔍 Test 3: ConfigSchema Details"
echo "-------------------------------"
echo "$RESPONSE" | jq '.plugins[] | select(.id == "configurablealert") | .manifest.configSchema[] | {name, type, label}'

echo ""

# Test 4: Check frontend container status
echo "🐳 Test 4: Frontend Container Status"
echo "------------------------------------"
FRONTEND_STATUS=$(docker ps | grep artemis_frontend | grep -c "Up")

if [ "$FRONTEND_STATUS" -gt 0 ]; then
    echo -e "${GREEN}✅ PASS${NC}: Frontend container is running"
else
    echo -e "${RED}❌ FAIL${NC}: Frontend container is not running"
    exit 1
fi

echo ""

# Test 5: Check if frontend code has manifest mapping
echo "📝 Test 5: Frontend Code Check"
echo "------------------------------"
if grep -q "manifest: p.manifest" cms-middleware/apps/artemis-electron/src/pages/plugin-dashboard/index.jsx; then
    echo -e "${GREEN}✅ PASS${NC}: Frontend code includes manifest mapping"
else
    echo -e "${RED}❌ FAIL${NC}: Frontend code missing manifest mapping"
    exit 1
fi

echo ""

# Test 6: Check if modal uses manifest.configSchema
echo "🎨 Test 6: Modal Configuration Check"
echo "------------------------------------"
if grep -q "selectedPlugin.manifest?.configSchema" cms-middleware/apps/artemis-electron/src/pages/plugin-dashboard/index.jsx; then
    echo -e "${GREEN}✅ PASS${NC}: Modal checks manifest.configSchema"
else
    echo -e "${RED}❌ FAIL${NC}: Modal does not check manifest.configSchema"
    exit 1
fi

echo ""
echo "================================================"
echo -e "${GREEN}✅ All Tests Passed!${NC}"
echo ""
echo "📋 Next Steps:"
echo "1. Open browser: http://artemis.pixelstack.cloud/plugins"
echo "2. Find 'ConfigurableAlert' plugin"
echo "3. Click 'Manage' button"
echo "4. You should see 7 configuration fields"
echo ""
echo "💡 If you still see 'No configuration available':"
echo "   - Clear browser cache (Ctrl+Shift+R or Cmd+Shift+R)"
echo "   - Check browser console for errors (F12)"
echo "   - Verify network tab shows manifest in API response"
echo ""
