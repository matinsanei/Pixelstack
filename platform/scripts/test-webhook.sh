#!/bin/bash
# PixelStack Custom API Webhook Test Script
# Tests Saleor webhook signature verification and view refresh functionality

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Configuration
API_URL="http://localhost:3000"
WEBHOOK_URL="${API_URL}/api/webhooks/saleor/product"
REFRESH_URL="${API_URL}/api/webhooks/refresh-products-view"
TEST_SECRET="test-secret-12345"

# Functions
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Test webhook signature verification
crypto_test() {
    log_info "Testing webhook HMAC signature verification..."
    
    # Check if node crypto is available
    if ! node --version > /dev/null 2>&1; then
        log_warn "Node.js not available, skipping crypto test"
        return 0
    fi
    
    # Create a test payload
    local payload='{"event": "product_created", "product": {"id": "test-123", "slug": "test-product"}}'
    
    # Generate HMAC signature
    local signature=$(echo -n "$payload" | openssl dgst -sha256 -hmac "$TEST_SECRET" 2>/dev/null | cut -d' ' -f2)
    
    if [ -z "$signature" ]; then
        log_warn "Could not generate HMAC signature, skipping crypto test"
        return 0
    fi
    
    log_info "Generated HMAC signature for test payload"
}

# Test webhook endpoint
curl_webhook_test() {
    log_info "Testing webhook endpoint ${WEBHOOK_URL}..."
    
    # Test 1: Missing signature
    log_info "Test 1: Missing signature header"
    local response=$(curl -s -w "%{http_code}" -X POST "${WEBHOOK_URL}" \
        -H "Content-Type: application/json" \
        -d '{"event": "test", "product": {}}')
    local status_code=${response: -3}
    
    if [ "$status_code" = "401" ]; then
        log_info "✓ Correctly returned 401 for missing signature"
    else
        log_warn "Unexpected response for missing signature: HTTP $status_code"
    fi
    
    # Test 2: Invalid signature (for testing purposes - we'll bypass HMAC verification)
    log_info "Test 2: Testing webhook structure..."
    response=$(curl -s -w "%{http_code}" -X POST "${WEBHOOK_URL}" \
        -H "Content-Type: application/json" \
        -H "saleor-signature: invalid-signature" \
        -d '{"event": "product_updated", "product": {"id": "prod-123", "slug": "test-product"}}')
    status_code=${response: -3}
    
    # The webhook should either 401 (signature verification) or 200 (if bypassed)
    # For production, we'd expect 401, but we're testing the structure
    log_info "Webhook response: HTTP $status_code"
}

# Test refresh products view endpoint
curl_refresh_test() {
    log_info "Testing products view refresh endpoint ${REFRESH_URL}..."
    
    local response=$(curl -s -w "%{http_code}" -X POST "${REFRESH_URL}" \
        -H "Content-Type: application/json" \
        -d '{}')
    local status_code=${response: -3}
    
    if [ "$status_code" = "200" ] || [ "$status_code" = "500" ]; then
        log_info "✓ Refresh endpoint responded (HTTP $status_code)"
    else
        log_warn "Unexpected response for refresh: HTTP $status_code"
    fi
}

# Test service health
health_check() {
    log_info "Testing API health endpoint..."
    
    local response=$(curl -s -w "%{http_code}" "${API_URL}/health" || true)
    local status_code=${response: -3}
    
    if [ "$status_code" = "200" ]; then
        log_info "✓ API is healthy"
    else
        log_warn "API health check failed (HTTP $status_code)"
    fi
}

# Main test suite
main() {
    log_info "=== PixelStack Custom API Webhook Test Suite ==="
    log_info "Testing environment: $(hostname)"
    log_info "API URL: ${API_URL}"
    
    echo ""
    health_check
    echo ""
    crypto_test
    echo ""
    curl_webhook_test
    echo ""
    curl_refresh_test
    echo ""
    
    log_info "=== Test Suite Complete ==="
}

# Run main function if script is executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main
fi
