#!/bin/bash

# Bulletproof Logic - Test Infrastructure Validation
# This script validates that all testing infrastructure is properly set up

set -e

echo "🔍 Validating Artemis Logic-Bridge Testing Infrastructure..."
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check vitest.config.ts
echo -n "📋 Checking vitest.config.ts... "
if [ -f "vitest.config.ts" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ Missing${NC}"
    exit 1
fi

# Check test setup
echo -n "📋 Checking test/setup.ts... "
if [ -f "test/setup.ts" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ Missing${NC}"
    exit 1
fi

# Check mock files
echo ""
echo "🎭 Checking Mock Infrastructure:"
mocks=(
    "test/mocks/strapi.mock.ts"
    "test/mocks/saleor.mock.ts"
    "test/mocks/database.mock.ts"
    "test/mocks/service-registry.mock.ts"
    "test/mocks/index.ts"
)

for mock in "${mocks[@]}"; do
    echo -n "   - $(basename $mock)... "
    if [ -f "$mock" ]; then
        echo -e "${GREEN}✓${NC}"
    else
        echo -e "${RED}✗ Missing${NC}"
        exit 1
    fi
done

# Check test suites
echo ""
echo "🧪 Checking Test Suites:"
tests=(
    "test/codegen/generator.snapshot.test.ts:Generator Snapshot Suite"
    "test/services/transformer.test.ts:Transformer Strategy Suite"
    "test/security/sanitize.test.ts:Security Penetration Suite"
    "test/performance/generator.bench.test.ts:Performance Benchmark Suite"
)

for test in "${tests[@]}"; do
    IFS=':' read -r file name <<< "$test"
    echo -n "   - $name... "
    if [ -f "$file" ]; then
        echo -e "${GREEN}✓${NC}"
    else
        echo -e "${RED}✗ Missing${NC}"
        exit 1
    fi
done

# Check fixtures
echo ""
echo -n "📦 Checking test fixtures... "
if [ -f "test/fixtures/generator-fixtures.ts" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ Missing${NC}"
    exit 1
fi

# Check complexity test data
echo -n "📊 Checking complexity test data... "
if [ -f "test/complexity-test.json" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ Missing${NC}"
    exit 1
fi

# Check package.json scripts
echo ""
echo "📜 Checking package.json test scripts:"
scripts=(
    "test"
    "test:coverage"
    "test:watch"
    "test:ui"
    "test:generator"
    "test:transformer"
    "test:security"
    "test:performance"
)

for script in "${scripts[@]}"; do
    echo -n "   - $script... "
    if grep -q "\"$script\":" package.json; then
        echo -e "${GREEN}✓${NC}"
    else
        echo -e "${YELLOW}⚠ Not found${NC}"
    fi
done

# Count test cases
echo ""
echo "📊 Test Statistics:"
echo -n "   - Generator tests: "
generator_count=$(grep -c "it\\|test" test/codegen/generator.snapshot.test.ts || echo "0")
echo -e "${BLUE}${generator_count}${NC}"

echo -n "   - Transformer tests: "
transformer_count=$(grep -c "it\\|test" test/services/transformer.test.ts || echo "0")
echo -e "${BLUE}${transformer_count}${NC}"

echo -n "   - Security tests: "
security_count=$(grep -c "it\\|test" test/security/sanitize.test.ts || echo "0")
echo -e "${BLUE}${security_count}${NC}"

echo -n "   - Performance tests: "
performance_count=$(grep -c "it\\|test" test/performance/generator.bench.test.ts || echo "0")
echo -e "${BLUE}${performance_count}${NC}"

total_tests=$((generator_count + transformer_count + security_count + performance_count))
echo -e "   ${GREEN}Total: ${total_tests}+ tests${NC}"

# Check documentation
echo ""
echo -n "📚 Checking TESTING.md documentation... "
if [ -f "TESTING.md" ]; then
    echo -e "${GREEN}✓${NC}"
else
    echo -e "${RED}✗ Missing${NC}"
    exit 1
fi

# Final summary
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN}✅ All validation checks passed!${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "🎯 Testing Infrastructure Status: READY"
echo ""
echo "Next steps:"
echo "  1. Run tests: ${BLUE}pnpm test${NC}"
echo "  2. Check coverage: ${BLUE}pnpm test:coverage${NC}"
echo "  3. View UI: ${BLUE}pnpm test:ui${NC}"
echo ""
echo "📖 See TESTING.md for complete documentation"
echo ""
