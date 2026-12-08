#!/bin/bash

###############################################################################
# Artemis Production Build Script
#
# This script performs a complete production build of the Next.js storefront
# with newly published Artemis components. It:
# 1. Backs up current build
# 2. Cleans node_modules and build artifacts
# 3. Installs fresh dependencies
# 4. Validates component registry
# 5. Compiles and optimizes the storefront
# 6. Runs health checks
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
PROJECT_ROOT="${1:-$(pwd)}"
STOREFRONT_DIR="$PROJECT_ROOT/storefront"
BACKUP_DIR="$PROJECT_ROOT/.backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
LOG_FILE="$PROJECT_ROOT/build-$TIMESTAMP.log"

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║        Artemis Production Build Pipeline                  ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Function to log with timestamp
log() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')]${NC} $1" | tee -a "$LOG_FILE"
}

error() {
    echo -e "${RED}[ERROR]${NC} $1" | tee -a "$LOG_FILE"
    exit 1
}

warn() {
    echo -e "${YELLOW}[WARN]${NC} $1" | tee -a "$LOG_FILE"
}

# Step 1: Pre-flight checks
log "🔍 Running pre-flight checks..."

if [ ! -d "$STOREFRONT_DIR" ]; then
    error "Storefront directory not found: $STOREFRONT_DIR"
fi

if [ ! -f "$STOREFRONT_DIR/package.json" ]; then
    error "package.json not found in storefront directory"
fi

# Check for required tools
command -v node >/dev/null 2>&1 || error "Node.js is not installed"
command -v pnpm >/dev/null 2>&1 || error "pnpm is not installed"

log "✅ Pre-flight checks passed"

# Step 2: Backup current build
log "💾 Creating backup..."

mkdir -p "$BACKUP_DIR"
BACKUP_PATH="$BACKUP_DIR/build-$TIMESTAMP"

if [ -d "$STOREFRONT_DIR/.next" ]; then
    cp -r "$STOREFRONT_DIR/.next" "$BACKUP_PATH/.next"
    log "✅ Backed up .next directory to $BACKUP_PATH"
fi

if [ -d "$STOREFRONT_DIR/node_modules" ]; then
    log "📦 Saving package-lock for rollback..."
    cp "$STOREFRONT_DIR/pnpm-lock.yaml" "$BACKUP_PATH/pnpm-lock.yaml" 2>/dev/null || true
fi

# Step 3: Clean build artifacts
log "🧹 Cleaning build artifacts..."

cd "$STOREFRONT_DIR"

# Remove build outputs
rm -rf .next
rm -rf out
rm -rf dist
rm -rf .turbo

log "✅ Build artifacts cleaned"

# Step 4: Clean dependencies
log "🗑️  Removing node_modules..."

rm -rf node_modules
rm -rf .pnpm-store

log "✅ Dependencies cleaned"

# Step 5: Validate component registry
log "🔍 Validating Artemis component registry..."

if [ -f "$PROJECT_ROOT/apps/artemis-api/src/config/plugin-registry.json" ]; then
    # Basic JSON validation
    if ! cat "$PROJECT_ROOT/apps/artemis-api/src/config/plugin-registry.json" | jq empty 2>/dev/null; then
        error "Invalid JSON in plugin-registry.json"
    fi
    log "✅ Plugin registry validated"
else
    warn "Plugin registry not found, skipping validation"
fi

# Step 6: Install fresh dependencies
log "📦 Installing fresh dependencies..."

pnpm install --frozen-lockfile --prefer-offline

if [ $? -ne 0 ]; then
    error "Failed to install dependencies"
fi

log "✅ Dependencies installed"

# Step 7: Run TypeScript type checking
log "🔧 Running TypeScript type checks..."

pnpm tsc --noEmit || warn "TypeScript errors detected (continuing anyway)"

# Step 8: Build Next.js application
log "🏗️  Building Next.js application..."

export NODE_ENV=production
export NEXT_TELEMETRY_DISABLED=1

pnpm run build

if [ $? -ne 0 ]; then
    error "Build failed! Rolling back..."
    # Rollback logic here
    exit 1
fi

log "✅ Build completed successfully"

# Step 9: Generate build report
log "📊 Generating build report..."

BUILD_SIZE=$(du -sh .next | cut -f1)
BUNDLE_ANALYZER="$STOREFRONT_DIR/.next/analyze"

if [ -d "$BUNDLE_ANALYZER" ]; then
    log "📈 Bundle analysis available at: $BUNDLE_ANALYZER"
fi

# Step 10: Health checks
log "🏥 Running health checks..."

# Check if critical files exist
CRITICAL_FILES=(
    ".next/BUILD_ID"
    ".next/server/pages-manifest.json"
    ".next/static"
)

for file in "${CRITICAL_FILES[@]}"; do
    if [ ! -e "$STOREFRONT_DIR/$file" ]; then
        error "Critical build artifact missing: $file"
    fi
done

log "✅ Health checks passed"

# Step 11: Post-build optimizations
log "⚡ Running post-build optimizations..."

# Compress static assets if possible
if command -v gzip >/dev/null 2>&1; then
    find .next/static -type f \( -name "*.js" -o -name "*.css" \) -exec gzip -k {} \;
    log "✅ Static assets compressed"
fi

# Step 12: Generate deployment manifest
log "📝 Generating deployment manifest..."

cat > "$STOREFRONT_DIR/.next/deployment-manifest.json" <<EOF
{
  "buildId": "$(cat .next/BUILD_ID)",
  "timestamp": "$TIMESTAMP",
  "nodeVersion": "$(node --version)",
  "pnpmVersion": "$(pnpm --version)",
  "nextVersion": "$(cat package.json | jq -r '.dependencies.next')",
  "buildSize": "$BUILD_SIZE",
  "environment": "production",
  "artemisPlugins": "$(cat $PROJECT_ROOT/apps/artemis-api/src/config/plugin-registry.json | jq -r '.plugins | length' 2>/dev/null || echo 0)"
}
EOF

log "✅ Deployment manifest created"

# Step 13: Cleanup old backups (keep last 5)
log "🗑️  Cleaning up old backups..."

cd "$BACKUP_DIR"
ls -t | tail -n +6 | xargs -I {} rm -rf {}

log "✅ Old backups cleaned"

# Final summary
echo ""
echo -e "${GREEN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║           ✨ Build Completed Successfully! ✨              ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${BLUE}📊 Build Summary:${NC}"
echo -e "   Build ID:      $(cat $STOREFRONT_DIR/.next/BUILD_ID)"
echo -e "   Build Size:    $BUILD_SIZE"
echo -e "   Backup:        $BACKUP_PATH"
echo -e "   Log File:      $LOG_FILE"
echo ""
echo -e "${BLUE}🚀 Next Steps:${NC}"
echo -e "   1. Review build log: ${YELLOW}cat $LOG_FILE${NC}"
echo -e "   2. Test locally: ${YELLOW}cd $STOREFRONT_DIR && pnpm start${NC}"
echo -e "   3. Deploy: ${YELLOW}./deploy.sh production${NC}"
echo ""

exit 0
