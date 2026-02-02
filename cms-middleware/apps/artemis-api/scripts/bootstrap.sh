#!/bin/bash
#
# Artemis API Bootstrap Script
# One-click setup for development environment
#
# Usage: ./scripts/bootstrap.sh
#

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
DYNAMIC_DIR="${PROJECT_ROOT}/../../ghaem-plastic-project/apps/web/src/components/dynamic"
BACKUPS_DIR="${DYNAMIC_DIR}/.backups"

echo -e "${BLUE}╔═══════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                                                           ║${NC}"
echo -e "${BLUE}║   🚀 Artemis API - Bootstrap Script                       ║${NC}"
echo -e "${BLUE}║                                                           ║${NC}"
echo -e "${BLUE}╚═══════════════════════════════════════════════════════════╝${NC}"
echo ""

# Step 1: Check Node.js version
echo -e "${BLUE}[1/7]${NC} Checking Node.js version..."
NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
  echo -e "${RED}✗ Node.js 18+ required. Current: $(node -v)${NC}"
  exit 1
fi
echo -e "${GREEN}✓ Node.js $(node -v) detected${NC}"

# Step 2: Check pnpm
echo -e "${BLUE}[2/7]${NC} Checking pnpm..."
if ! command -v pnpm &> /dev/null; then
  echo -e "${YELLOW}⚠ pnpm not found. Installing...${NC}"
  npm install -g pnpm
fi
echo -e "${GREEN}✓ pnpm $(pnpm -v) detected${NC}"

# Step 3: Install dependencies
echo -e "${BLUE}[3/7]${NC} Installing dependencies..."
cd "$PROJECT_ROOT"
pnpm install --frozen-lockfile
echo -e "${GREEN}✓ Dependencies installed${NC}"

# Step 4: Create required directories
echo -e "${BLUE}[4/7]${NC} Creating required directories..."
mkdir -p "$DYNAMIC_DIR"
mkdir -p "$BACKUPS_DIR"
echo -e "${GREEN}✓ Directories created:${NC}"
echo -e "  - ${DYNAMIC_DIR}"
echo -e "  - ${BACKUPS_DIR}"

# Step 5: Check PostgreSQL
echo -e "${BLUE}[5/7]${NC} Checking PostgreSQL..."
if pg_isready -h localhost -p 5432 > /dev/null 2>&1; then
  echo -e "${GREEN}✓ PostgreSQL is running${NC}"
  
  # Initialize database schema
  echo -e "${BLUE}   → Initializing database schema...${NC}"
  cd "$PROJECT_ROOT"
  NODE_ENV=development npx tsx src/scripts/init-db.ts || {
    echo -e "${YELLOW}⚠ Database initialization failed (will retry on server start)${NC}"
  }
else
  echo -e "${YELLOW}⚠ PostgreSQL not available - will use graceful fallback${NC}"
fi

# Step 6: Check Redis
echo -e "${BLUE}[6/7]${NC} Checking Redis..."
if redis-cli ping > /dev/null 2>&1; then
  echo -e "${GREEN}✓ Redis is running${NC}"
else
  echo -e "${YELLOW}⚠ Redis not available - will use in-memory cache${NC}"
fi

# Step 7: Verify component registry
echo -e "${BLUE}[7/7]${NC} Verifying component registry..."
REGISTRY_FILE="${DYNAMIC_DIR}/registry.generated.ts"
if [ -f "$REGISTRY_FILE" ]; then
  COMPONENT_COUNT=$(grep -c "export const" "$REGISTRY_FILE" || echo "0")
  echo -e "${GREEN}✓ Registry exists with ${COMPONENT_COUNT} components${NC}"
else
  echo -e "${YELLOW}⚠ Registry will be generated on first publish${NC}"
fi

# Summary
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${GREEN}✓ Bootstrap completed successfully!${NC}"
echo ""
echo -e "${BLUE}Next steps:${NC}"
echo -e "  1. Start the server:    ${YELLOW}NODE_ENV=development DEV_MODE=true npx tsx --watch src/app.ts${NC}"
echo -e "  2. Test health:         ${YELLOW}curl http://localhost:3100/health${NC}"
echo -e "  3. Check WebSocket:     ${YELLOW}ws://localhost:3100/ws/hmr${NC}"
echo ""
echo -e "${BLUE}Development tips:${NC}"
echo -e "  - Server auto-restarts on file changes (watch mode)"
echo -e "  - PostgreSQL/Redis optional in dev mode"
echo -e "  - WebSocket HMR broadcasts component updates"
echo -e "  - Check logs for detailed error messages"
echo ""
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
