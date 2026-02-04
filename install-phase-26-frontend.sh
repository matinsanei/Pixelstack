#!/bin/bash

##############################################
# Phase 26 Frontend Installation Script
# Installs socket.io-client and verifies setup
##############################################

set -e

echo "=============================================="
echo "Phase 26 Frontend Installation"
echo "Reverse-Plugin Engine & Hot-Sync UI"
echo "=============================================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Check if running from correct directory
if [ ! -f "docker-compose.yml" ]; then
    echo -e "${RED}❌ Error: Please run this script from project root${NC}"
    echo "   Expected to find docker-compose.yml in current directory"
    exit 1
fi

echo -e "${BLUE}📦 Step 1: Install Frontend Dependencies${NC}"
echo "Installing socket.io-client in artemis-electron..."
cd cms-middleware/apps/artemis-electron

if command -v pnpm &> /dev/null; then
    pnpm add socket.io-client
    echo -e "${GREEN}✅ socket.io-client installed via pnpm${NC}"
elif command -v npm &> /dev/null; then
    npm install socket.io-client
    echo -e "${GREEN}✅ socket.io-client installed via npm${NC}"
else
    echo -e "${RED}❌ Error: Neither pnpm nor npm found${NC}"
    exit 1
fi

echo ""
echo -e "${BLUE}📝 Step 2: Verify Backend Dependencies${NC}"
cd ../artemis-api

# Check if package.json has required dependencies
if grep -q "ts-morph" package.json && \
   grep -q "chokidar" package.json && \
   grep -q "multer" package.json; then
    echo -e "${GREEN}✅ Backend dependencies verified${NC}"
else
    echo -e "${YELLOW}⚠️  Warning: Backend dependencies may be missing${NC}"
    echo "   Required: ts-morph, chokidar, multer"
    echo "   Run: cd cms-middleware/apps/artemis-api && pnpm install"
fi

echo ""
echo -e "${BLUE}🔧 Step 3: Verify Files Created${NC}"

FILES=(
    "../../artemis-electron/src/hooks/usePluginWebSocket.js"
    "../../artemis-electron/src/components/ComponentUpload.jsx"
    "../../artemis-electron/src/pages/plugin-dashboard/index.jsx"
    "../../artemis-electron/src/services/api.js"
    "src/services/reverse-plugin.service.ts"
    "src/services/hot-watcher.service.ts"
    "src/core/index.tsx"
    "src/routes/plugin.routes.ts"
)

ALL_EXIST=true
for file in "${FILES[@]}"; do
    if [ -f "$file" ]; then
        echo -e "${GREEN}✅${NC} $file"
    else
        echo -e "${RED}❌${NC} $file (MISSING)"
        ALL_EXIST=false
    fi
done

if [ "$ALL_EXIST" = false ]; then
    echo ""
    echo -e "${RED}❌ Error: Some files are missing${NC}"
    echo "   Please ensure Phase 26 files were created correctly"
    exit 1
fi

echo ""
echo -e "${BLUE}🐳 Step 4: Check Docker Configuration${NC}"
cd ../../../..

if grep -q "plugins-shared" docker-compose.yml; then
    echo -e "${GREEN}✅ Docker shared volume configured${NC}"
else
    echo -e "${YELLOW}⚠️  Warning: plugins-shared volume not found in docker-compose.yml${NC}"
fi

echo ""
echo -e "${BLUE}📊 Step 5: Environment Variables${NC}"

if [ -f "cms-middleware/apps/artemis-electron/.env" ]; then
    echo -e "${GREEN}✅ .env file exists${NC}"
else
    echo -e "${YELLOW}⚠️  Creating .env file...${NC}"
    cat > cms-middleware/apps/artemis-electron/.env << EOF
VITE_API_URL=http://localhost:3100
VITE_WEBSOCKET_URL=http://localhost:3100
EOF
    echo -e "${GREEN}✅ .env file created${NC}"
fi

echo ""
echo "=============================================="
echo -e "${GREEN}✅ Installation Complete!${NC}"
echo "=============================================="
echo ""
echo "Next Steps:"
echo ""
echo "1. Start Backend Services:"
echo "   ${BLUE}docker-compose up -d${NC}"
echo ""
echo "2. Start Frontend:"
echo "   ${BLUE}cd cms-middleware/apps/artemis-electron${NC}"
echo "   ${BLUE}pnpm dev${NC}"
echo ""
echo "3. Open Browser:"
echo "   ${BLUE}http://localhost:5173/plugins${NC}"
echo ""
echo "4. Test Component Upload:"
echo "   • Click 'Upload Component' button"
echo "   • Drag & drop a React component (.jsx/.tsx)"
echo "   • Watch it appear in real-time!"
echo ""
echo "WebSocket will auto-connect to: ws://localhost:3100"
echo ""
echo "📚 Documentation:"
echo "   • PHASE-26-FRONTEND-COMPLETE.md"
echo "   • PHASE-26-COMPLETE.md"
echo "   • REVERSE-PLUGIN-README.md"
echo ""
echo -e "${GREEN}Happy coding! 🚀${NC}"
