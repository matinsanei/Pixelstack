#!/bin/bash

# ===========================================================================
# Next.js 16 Upgrade Script
# ===========================================================================

set -e

echo "🚀 Starting Next.js 16 upgrade process..."
echo ""

# Colors
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Step 1: Clean cache
echo -e "${YELLOW}📦 Step 1: Cleaning cache...${NC}"
rm -rf .next
rm -rf node_modules/.cache
echo -e "${GREEN}✅ Cache cleaned${NC}"
echo ""

# Step 2: Install dependencies
echo -e "${YELLOW}📦 Step 2: Installing dependencies...${NC}"
pnpm install
echo -e "${GREEN}✅ Dependencies installed${NC}"
echo ""

# Step 3: Check for potential issues
echo -e "${YELLOW}🔍 Step 3: Checking for potential issues...${NC}"

# Check for sync params usage
if grep -r "params:" src/app --include="*.tsx" | grep -v "async" > /dev/null 2>&1; then
    echo -e "${RED}⚠️  Warning: Found potential sync params usage. Check these files:${NC}"
    grep -r "params:" src/app --include="*.tsx" | grep -v "async"
    echo ""
fi

# Check for sync searchParams usage
if grep -r "searchParams:" src/app --include="*.tsx" | grep -v "async" > /dev/null 2>&1; then
    echo -e "${RED}⚠️  Warning: Found potential sync searchParams usage. Check these files:${NC}"
    grep -r "searchParams:" src/app --include="*.tsx" | grep -v "async"
    echo ""
fi

# Check for sync cookies() usage
if grep -r "cookies()" src --include="*.ts" --include="*.tsx" | grep -v "await cookies()" > /dev/null 2>&1; then
    echo -e "${RED}⚠️  Warning: Found potential sync cookies() usage. Check these files:${NC}"
    grep -r "cookies()" src --include="*.ts" --include="*.tsx" | grep -v "await cookies()"
    echo ""
fi

# Check for sync headers() usage
if grep -r "headers()" src --include="*.ts" --include="*.tsx" | grep -v "await headers()" > /dev/null 2>&1; then
    echo -e "${RED}⚠️  Warning: Found potential sync headers() usage. Check these files:${NC}"
    grep -r "headers()" src --include="*.ts" --include="*.tsx" | grep -v "await headers()"
    echo ""
fi

echo -e "${GREEN}✅ Issue check completed${NC}"
echo ""

# Step 4: Build test
echo -e "${YELLOW}🏗️  Step 4: Testing build...${NC}"
if pnpm build; then
    echo -e "${GREEN}✅ Build successful!${NC}"
else
    echo -e "${RED}❌ Build failed. Please check the errors above.${NC}"
    exit 1
fi
echo ""

# Step 5: Summary
echo -e "${GREEN}🎉 Next.js 16 upgrade completed successfully!${NC}"
echo ""
echo "Next steps:"
echo "1. Run 'pnpm dev' to start development server"
echo "2. Test all critical pages and features"
echo "3. Check NEXTJS-16-MIGRATION.md for detailed changes"
echo ""
echo "New features available:"
echo "- ✨ Turbopack as default bundler (2-5x faster builds)"
echo "- ✨ Cache Components with 'use cache' directive"
echo "- ✨ React 19.2 features (View Transitions, useEffectEvent)"
echo "- ✨ New cache management APIs (updateTag, refresh)"
echo ""
