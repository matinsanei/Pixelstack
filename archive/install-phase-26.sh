#!/bin/bash

###############################################################################
# Phase 26: Reverse-Plugin Engine Installation Script
# 
# This script:
# 1. Installs required dependencies
# 2. Creates plugin directories
# 3. Verifies Docker volumes
# 4. Starts services
# 5. Validates installation
###############################################################################

set -e  # Exit on error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Print with colors
print_info() {
    echo -e "${BLUE}ℹ${NC} $1"
}

print_success() {
    echo -e "${GREEN}✓${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}⚠${NC} $1"
}

print_error() {
    echo -e "${RED}✗${NC} $1"
}

print_header() {
    echo ""
    echo "═══════════════════════════════════════════════════════════"
    echo "  $1"
    echo "═══════════════════════════════════════════════════════════"
    echo ""
}

###############################################################################
# Main Installation
###############################################################################

print_header "Phase 26: Reverse-Plugin Engine Installation"

# Check if running from project root
if [ ! -f "docker-compose.yml" ]; then
    print_error "Please run this script from the project root directory"
    exit 1
fi

print_success "Project root detected"

###############################################################################
# Step 1: Install Dependencies
###############################################################################

print_header "Step 1: Installing Dependencies"

cd cms-middleware/apps/artemis-api

print_info "Installing npm packages..."
pnpm install

print_success "Dependencies installed"

cd ../../..

###############################################################################
# Step 2: Create Plugin Directories
###############################################################################

print_header "Step 2: Creating Plugin Directories"

# Create plugins directory structure
mkdir -p cms-middleware/apps/artemis-api/plugins
mkdir -p cms-middleware/apps/artemis-api/plugins/.registry

print_success "Plugin directories created"

###############################################################################
# Step 3: Verify Docker Volumes
###############################################################################

print_header "Step 3: Verifying Docker Configuration"

# Check if docker-compose.yml has the plugins-shared volume
if grep -q "plugins-shared" docker-compose.yml; then
    print_success "Docker shared volume configured"
else
    print_warning "Docker shared volume not found in docker-compose.yml"
    print_info "Please run: docker volume create plugins-shared"
fi

# Create Docker volume if it doesn't exist
if ! docker volume inspect plugins-shared &> /dev/null; then
    print_info "Creating Docker volume: plugins-shared"
    docker volume create plugins-shared
    print_success "Docker volume created"
else
    print_success "Docker volume already exists"
fi

###############################################################################
# Step 4: Start Services
###############################################################################

print_header "Step 4: Starting Services"

print_info "Starting Artemis API and dependencies..."
docker-compose up -d postgres-primary redis artemis-api

print_info "Waiting for services to be ready..."
sleep 10

# Check if Artemis API is running
if docker ps | grep -q pixelstack_artemis_api; then
    print_success "Artemis API is running"
else
    print_error "Artemis API failed to start"
    print_info "Check logs: docker logs pixelstack_artemis_api"
    exit 1
fi

###############################################################################
# Step 5: Validate Installation
###############################################################################

print_header "Step 5: Validating Installation"

# Wait for API to be ready
print_info "Waiting for API to be ready..."
sleep 5

# Check health endpoint
print_info "Checking health endpoint..."
if curl -f -s http://localhost:3100/health > /dev/null; then
    print_success "Health check passed"
else
    print_error "Health check failed"
    exit 1
fi

# Check hot-watcher status
print_info "Checking hot-watcher status..."
WATCHER_STATUS=$(curl -s http://localhost:3100/api/plugins/watcher/status | grep -o '"isRunning":true')

if [ -n "$WATCHER_STATUS" ]; then
    print_success "Hot-watcher is running"
else
    print_warning "Hot-watcher status unknown"
fi

# Check live registry
print_info "Checking live registry..."
REGISTRY_RESPONSE=$(curl -s http://localhost:3100/api/plugins/live-registry)

if echo "$REGISTRY_RESPONSE" | grep -q '"success":true'; then
    PLUGIN_COUNT=$(echo "$REGISTRY_RESPONSE" | grep -o '"count":[0-9]*' | cut -d':' -f2)
    print_success "Live registry accessible (${PLUGIN_COUNT} plugins)"
else
    print_warning "Live registry check failed"
fi

###############################################################################
# Step 6: Create Example Plugin
###############################################################################

print_header "Step 6: Creating Example Plugin"

# Create example component
cat > /tmp/ExampleCard.tsx << 'EOF'
/**
 * @component ExampleCard
 * @category ui
 * @description A simple example card component
 */
interface ExampleCardProps {
  /** Card title */
  title: string;
  /** Card description */
  description?: string;
  /** Card image URL */
  imageUrl?: string;
}

export const ExampleCard: React.FC<ExampleCardProps> = ({
  title,
  description,
  imageUrl
}) => {
  return (
    <div className="card">
      {imageUrl && <img src={imageUrl} alt={title} />}
      <h2>{title}</h2>
      {description && <p>{description}</p>}
    </div>
  );
};
EOF

print_info "Uploading example component..."

UPLOAD_RESPONSE=$(curl -s -X POST http://localhost:3100/api/plugins/upload \
  -F "file=@/tmp/ExampleCard.tsx" \
  -F "version=1.0.0" \
  -F "author=Artemis" \
  -F "license=MIT")

if echo "$UPLOAD_RESPONSE" | grep -q '"success":true'; then
    print_success "Example plugin created"
    
    # Wait for hot-watcher to detect
    print_info "Waiting for hot-watcher to detect plugin..."
    sleep 3
    
    # Check if plugin is in registry
    PLUGIN_CHECK=$(curl -s http://localhost:3100/api/plugins/live-registry | grep -o '"examplecard"')
    
    if [ -n "$PLUGIN_CHECK" ]; then
        print_success "Plugin detected by hot-watcher"
    else
        print_warning "Plugin not yet in registry (may take a few seconds)"
    fi
else
    print_warning "Example plugin upload failed (not critical)"
fi

# Cleanup temp file
rm -f /tmp/ExampleCard.tsx

###############################################################################
# Installation Complete
###############################################################################

print_header "Installation Complete! 🎉"

echo ""
print_success "Phase 26: Reverse-Plugin Engine is ready!"
echo ""
echo "📊 Service Status:"
echo "   • Artemis API:    http://localhost:3100"
echo "   • Health Check:   http://localhost:3100/health"
echo "   • Live Registry:  http://localhost:3100/api/plugins/live-registry"
echo "   • Hot-Watcher:    http://localhost:3100/api/plugins/watcher/status"
echo ""
echo "📦 Quick Commands:"
echo "   • View logs:      docker logs -f pixelstack_artemis_api"
echo "   • Check plugins:  curl http://localhost:3100/api/plugins/live-registry"
echo "   • Upload plugin:  curl -X POST http://localhost:3100/api/plugins/upload -F 'file=@Component.tsx'"
echo ""
echo "📚 Documentation:"
echo "   • Complete Guide: PHASE-26-COMPLETE.md"
echo "   • Quick Start:    PHASE-26-QUICK-START.md"
echo "   • Feature README: REVERSE-PLUGIN-README.md"
echo ""
print_info "To test the system, upload a React component:"
echo ""
echo "   curl -X POST http://localhost:3100/api/plugins/upload \\"
echo "     -F 'file=@YourComponent.tsx' \\"
echo "     -F 'version=1.0.0'"
echo ""
print_success "Installation script completed successfully!"
echo ""
