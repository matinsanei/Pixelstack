#!/bin/bash

# Script برای تست اتصال API ها

echo "🧪 Testing Admin Panel APIs..."
echo "================================"

# Base URL
API_URL="${1:-http://localhost/api}"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test function
test_endpoint() {
    local name=$1
    local endpoint=$2
    
    response=$(curl -s -o /dev/null -w "%{http_code}" "${API_URL}${endpoint}")
    
    if [ "$response" = "200" ]; then
        echo -e "${GREEN}✓${NC} ${name} - OK (${endpoint})"
        return 0
    else
        echo -e "${RED}✗${NC} ${name} - FAILED (${endpoint}) - HTTP ${response}"
        return 1
    fi
}

# Counter
passed=0
failed=0

echo ""
echo "📊 Sales Analytics API:"
test_endpoint "KPIs" "/admin/sales/kpis" && { ((passed++)); true; } || ((failed++))
test_endpoint "Revenue" "/admin/sales/revenue" && { ((passed++)); true; } || ((failed++))
test_endpoint "Funnel" "/admin/sales/funnel" && { ((passed++)); true; } || ((failed++))
test_endpoint "Top Products" "/admin/sales/top-products" && { ((passed++)); true; } || ((failed++))
test_endpoint "Regional" "/admin/sales/regional" && { ((passed++)); true; } || ((failed++))
test_endpoint "Dashboard" "/admin/sales/dashboard" && { ((passed++)); true; } || ((failed++))

echo ""
echo "👔 Executive Overview API:"
test_endpoint "KPIs" "/admin/executive/kpis" && { ((passed++)); true; } || ((failed++))
test_endpoint "Comparative" "/admin/executive/comparative" && { ((passed++)); true; } || ((failed++))
test_endpoint "Alerts" "/admin/executive/alerts" && { ((passed++)); true; } || ((failed++))
test_endpoint "Revenue Breakdown" "/admin/executive/revenue-breakdown" && { ((passed++)); true; } || ((failed++))
test_endpoint "Top Performers" "/admin/executive/top-performers" && { ((passed++)); true; } || ((failed++))
test_endpoint "Dashboard" "/admin/executive/dashboard" && { ((passed++)); true; } || ((failed++))

echo ""
echo "⚙️ Operations Center API:"
test_endpoint "KPIs" "/admin/operations/kpis" && { ((passed++)); true; } || ((failed++))
test_endpoint "Orders" "/admin/operations/orders" && { ((passed++)); true; } || ((failed++))
test_endpoint "Inventory Alerts" "/admin/operations/inventory-alerts" && { ((passed++)); true; } || ((failed++))
test_endpoint "System Health" "/admin/operations/system-health" && { ((passed++)); true; } || ((failed++))
test_endpoint "Performance" "/admin/operations/performance" && { ((passed++)); true; } || ((failed++))
test_endpoint "Team Activity" "/admin/operations/team-activity" && { ((passed++)); true; } || ((failed++))
test_endpoint "Dashboard" "/admin/operations/dashboard" && { ((passed++)); true; } || ((failed++))

echo ""
echo "👥 Customer Intelligence API:"
test_endpoint "Segments" "/admin/customer/segments" && { ((passed++)); true; } || ((failed++))
test_endpoint "Cohort" "/admin/customer/cohort" && { ((passed++)); true; } || ((failed++))
test_endpoint "Behavior" "/admin/customer/behavior" && { ((passed++)); true; } || ((failed++))
test_endpoint "Lifetime Value" "/admin/customer/lifetime-value" && { ((passed++)); true; } || ((failed++))
test_endpoint "Churn" "/admin/customer/churn" && { ((passed++)); true; } || ((failed++))
test_endpoint "Engagement" "/admin/customer/engagement" && { ((passed++)); true; } || ((failed++))
test_endpoint "Dashboard" "/admin/customer/dashboard" && { ((passed++)); true; } || ((failed++))

echo ""
echo "💰 Financial Performance API:"
test_endpoint "KPIs" "/admin/financial/kpis" && { ((passed++)); true; } || ((failed++))
test_endpoint "Profit Margin" "/admin/financial/profit-margin" && { ((passed++)); true; } || ((failed++))
test_endpoint "Cash Flow" "/admin/financial/cash-flow" && { ((passed++)); true; } || ((failed++))
test_endpoint "Expenses" "/admin/financial/expenses" && { ((passed++)); true; } || ((failed++))
test_endpoint "Revenue Streams" "/admin/financial/revenue-streams" && { ((passed++)); true; } || ((failed++))
test_endpoint "Ratios" "/admin/financial/ratios" && { ((passed++)); true; } || ((failed++))
test_endpoint "Dashboard" "/admin/financial/dashboard" && { ((passed++)); true; } || ((failed++))

echo ""
echo "================================"
echo -e "${GREEN}Passed: ${passed}${NC} | ${RED}Failed: ${failed}${NC}"
echo ""

total=$((passed + failed))
if [ $failed -eq 0 ]; then
    echo -e "${GREEN}🎉 All ${total} tests passed!${NC}"
    exit 0
else
    echo -e "${RED}⚠️ ${failed} out of ${total} tests failed!${NC}"
    exit 1
fi
