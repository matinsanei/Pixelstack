#!/bin/bash

# ════════════════════════════════════════════════════════════
# 🐳 GitHub Container Registry Pull Script
# ════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
GITHUB_OWNER="${GITHUB_OWNER:-$(git config --get remote.origin.url | sed 's/.*github.com[:/]\([^/]*\).*/\1/')}"
REGISTRY="ghcr.io"
TAG="${TAG:-latest}"

# Services list
SERVICES=(
    "admin-frontend"
    "web-frontend"
    "custom-api"
    "serverfrontend"
    "strapi-enterprise"
    "artemis-api"
    "artemis-frontend"
    "rust-gateway"
)

echo -e "${BLUE}"
echo "════════════════════════════════════════════════════════════"
echo "   🐳 GitHub Container Registry Pull Tool"
echo "════════════════════════════════════════════════════════════"
echo -e "${NC}"
echo ""
echo -e "${YELLOW}Registry:${NC} $REGISTRY"
echo -e "${YELLOW}Owner:${NC} $GITHUB_OWNER"
echo -e "${YELLOW}Tag:${NC} $TAG"
echo ""

# Check if logged in
echo -e "${BLUE}🔍 Checking authentication...${NC}"
if ! echo "$CR_PAT" | docker login $REGISTRY -u $GITHUB_OWNER --password-stdin 2>/dev/null; then
    echo -e "${YELLOW}⚠️  Not logged in to GitHub Container Registry${NC}"
    echo ""
    echo "Please authenticate using one of these methods:"
    echo ""
    echo "1️⃣  Using Personal Access Token (PAT):"
    echo "   export CR_PAT=YOUR_TOKEN"
    echo "   echo \$CR_PAT | docker login ghcr.io -u $GITHUB_OWNER --password-stdin"
    echo ""
    echo "2️⃣  Using GitHub CLI:"
    echo "   gh auth token | docker login ghcr.io -u $GITHUB_OWNER --password-stdin"
    echo ""
    echo "Create token at: https://github.com/settings/tokens/new?scopes=read:packages"
    exit 1
fi

echo -e "${GREEN}✅ Authentication successful!${NC}"
echo ""

# Function to pull image
pull_image() {
    local service=$1
    local image="$REGISTRY/$GITHUB_OWNER/pixelstack-$service:$TAG"
    
    echo -e "${BLUE}📥 Pulling ${service}...${NC}"
    
    if docker pull "$image"; then
        echo -e "${GREEN}✅ $service pulled successfully${NC}"
        
        # Tag as local image for easier use
        local local_tag="pixelstack/$service:$TAG"
        docker tag "$image" "$local_tag"
        echo -e "${GREEN}   Tagged as: $local_tag${NC}"
    else
        echo -e "${RED}❌ Failed to pull $service${NC}"
        return 1
    fi
    echo ""
}

# Main execution
if [ "$1" = "all" ]; then
    echo -e "${BLUE}📦 Pulling all services...${NC}"
    echo ""
    
    failed_services=()
    for service in "${SERVICES[@]}"; do
        if ! pull_image "$service"; then
            failed_services+=("$service")
        fi
    done
    
    echo ""
    echo "════════════════════════════════════════════════════════════"
    if [ ${#failed_services[@]} -eq 0 ]; then
        echo -e "${GREEN}🎉 All services pulled successfully!${NC}"
    else
        echo -e "${YELLOW}⚠️  Some services failed:${NC}"
        for service in "${failed_services[@]}"; do
            echo -e "   ${RED}✗${NC} $service"
        done
    fi
    echo "════════════════════════════════════════════════════════════"
    
elif [ -n "$1" ]; then
    # Pull specific service
    pull_image "$1"
else
    echo -e "${YELLOW}Usage:${NC}"
    echo "  $0 all                    # Pull all services"
    echo "  $0 <service-name>         # Pull specific service"
    echo ""
    echo -e "${YELLOW}Available services:${NC}"
    for service in "${SERVICES[@]}"; do
        echo "  • $service"
    done
    echo ""
    echo -e "${YELLOW}Environment variables:${NC}"
    echo "  TAG=<tag>                 # Default: latest"
    echo "  GITHUB_OWNER=<owner>      # Auto-detected from git"
    echo ""
    echo -e "${YELLOW}Examples:${NC}"
    echo "  $0 all"
    echo "  $0 admin-frontend"
    echo "  TAG=v1.0.0 $0 all"
    echo ""
fi
