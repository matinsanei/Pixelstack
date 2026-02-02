#!/bin/bash

#############################################################
# Artemis API - Integration Validation Script
# Native Ubuntu Execution Test
#############################################################

set -e

echo "╔═══════════════════════════════════════════════════════════╗"
echo "║   Artemis API - Integration Validation                   ║"
echo "║   Testing: Native Ubuntu | Localhost Connections         ║"
echo "╚═══════════════════════════════════════════════════════════╝"
echo ""

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Test counter
PASSED=0
FAILED=0

# Function to test
test_step() {
    local name="$1"
    local command="$2"
    
    echo -n "Testing: $name... "
    
    if eval "$command" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ PASS${NC}"
        ((PASSED++))
    else
        echo -e "${RED}❌ FAIL${NC}"
        ((FAILED++))
    fi
}

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Phase 1: Infrastructure Validation"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# PostgreSQL
test_step "PostgreSQL Connection (localhost:5432)" \
    "pg_isready -h localhost -p 5432 || nc -zv localhost 5432"

# Redis
test_step "Redis Connection (localhost:6379)" \
    "redis-cli -h localhost -p 6379 ping || nc -zv localhost 6379"

# Node.js version
test_step "Node.js Version (>= 20)" \
    "node -v | grep -E 'v2[0-9]\.'"

# pnpm installation
test_step "pnpm Package Manager" \
    "pnpm --version"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Phase 2: Dependencies & File Structure"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

cd "$(dirname "$0")"

# Check critical files
test_step "TypeScript Configuration" \
    "test -f tsconfig.json"

test_step "Drizzle Configuration" \
    "test -f drizzle.config.ts"

test_step "Environment Template" \
    "test -f .env.example"

test_step "Component Registry Service" \
    "test -f src/services/component-registry.service.ts"

test_step "Enhanced Generator (Next.js RSC)" \
    "test -f src/codegen/generator.ts"

test_step "Preview Controller" \
    "test -f src/controllers/preview.controller.ts"

test_step "Registry Type Definitions" \
    "test -f src/types/registry.ts"

# Check dependencies installed
test_step "Node Modules Installed" \
    "test -d node_modules"

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Phase 3: TypeScript Compilation Check"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Try to compile TypeScript
echo -n "Testing: TypeScript Compilation... "
if pnpm exec tsc --noEmit 2>&1 | grep -q "error"; then
    echo -e "${RED}❌ FAIL${NC}"
    echo -e "${YELLOW}⚠️  TypeScript errors detected. Run 'pnpm exec tsc --noEmit' for details.${NC}"
    ((FAILED++))
else
    echo -e "${GREEN}✅ PASS${NC}"
    ((PASSED++))
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Phase 4: Environment Configuration"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check for .env file
if [ -f .env ]; then
    echo -e "${GREEN}✅ .env file exists${NC}"
    ((PASSED++))
    
    # Check critical variables
    test_step "DATABASE_URL configured" \
        "grep -q 'DATABASE_URL=' .env"
    
    test_step "REDIS_HOST configured" \
        "grep -q 'REDIS_HOST=' .env"
    
    test_step "JWT_SECRET configured" \
        "grep -q 'JWT_SECRET=' .env"
else
    echo -e "${YELLOW}⚠️  .env file not found. Creating from template...${NC}"
    cp .env.example .env
    echo -e "${YELLOW}⚠️  Please update .env with your configuration!${NC}"
    ((FAILED++))
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Phase 5: Database Migration Status"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if migrations exist
if [ -d "drizzle" ]; then
    echo -e "${GREEN}✅ Migration directory exists${NC}"
    MIGRATION_COUNT=$(find drizzle -name "*.sql" 2>/dev/null | wc -l)
    echo "   Found $MIGRATION_COUNT migration file(s)"
    ((PASSED++))
else
    echo -e "${YELLOW}⚠️  No migrations found. Run: pnpm db:generate${NC}"
    ((FAILED++))
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 Test Summary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo -e "Total Tests:  $((PASSED + FAILED))"
echo -e "${GREEN}Passed:       $PASSED${NC}"
echo -e "${RED}Failed:       $FAILED${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo -e "${GREEN}✨ ALL CHECKS PASSED! ✨${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "🚀 Next Steps:"
    echo "   1. Review .env configuration"
    echo "   2. Generate migrations:  pnpm db:generate"
    echo "   3. Apply migrations:     pnpm db:migrate"
    echo "   4. Start server:         pnpm dev"
    echo ""
    exit 0
else
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo -e "${RED}⚠️  SOME CHECKS FAILED ⚠️${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo ""
    echo "🔧 Troubleshooting:"
    echo "   - Ensure PostgreSQL is running: sudo systemctl status postgresql"
    echo "   - Ensure Redis is running: sudo systemctl status redis"
    echo "   - Install dependencies: pnpm install"
    echo "   - Configure .env file with proper credentials"
    echo ""
    exit 1
fi
