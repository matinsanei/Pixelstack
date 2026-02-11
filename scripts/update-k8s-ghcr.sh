#!/bin/bash

# ════════════════════════════════════════════════════════════
# 🔄 Update Kubernetes Manifests for GitHub Container Registry
# ════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

K8S_DIR="./k8s"
GITHUB_OWNER="${1:-$(git config --get remote.origin.url | sed 's/.*github.com[:/]\([^/]*\).*/\1/')}"
REGISTRY="ghcr.io"

echo -e "${BLUE}"
echo "════════════════════════════════════════════════════════════"
echo "   🔄 Update K8s Manifests for GHCR"
echo "════════════════════════════════════════════════════════════"
echo -e "${NC}"
echo ""
echo -e "${YELLOW}GitHub Owner:${NC} $GITHUB_OWNER"
echo -e "${YELLOW}Registry:${NC} $REGISTRY"
echo -e "${YELLOW}K8s Directory:${NC} $K8S_DIR"
echo ""

if [ ! -d "$K8S_DIR" ]; then
    echo -e "${RED}❌ K8s directory not found: $K8S_DIR${NC}"
    exit 1
fi

# Service mapping: deployment-name -> image-name
declare -A SERVICE_MAP=(
    ["admin-frontend"]="admin-frontend"
    ["web-frontend"]="web-frontend"
    ["custom-api"]="custom-api"
    ["serverfrontend"]="serverfrontend"
    ["strapi-enterprise"]="strapi-enterprise"
    ["artemis-api"]="artemis-api"
    ["artemis-frontend"]="artemis-frontend"
)

# Function to update image in deployment file
update_deployment() {
    local deployment_name=$1
    local image_name=$2
    local file="$K8S_DIR/deployments/${deployment_name}-deployment.yaml"
    
    if [ ! -f "$file" ]; then
        echo -e "${YELLOW}⚠️  File not found: $file${NC}"
        return 1
    fi
    
    local new_image="$REGISTRY/$GITHUB_OWNER/pixelstack-$image_name:latest"
    
    echo -e "${BLUE}🔄 Updating $deployment_name...${NC}"
    
    # Backup original
    cp "$file" "${file}.backup"
    
    # Update image line
    if grep -q "image:" "$file"; then
        # Use sed to replace image line, preserving indentation
        sed -i.tmp "/image:/s|image:.*|image: $new_image|g" "$file"
        rm -f "${file}.tmp"
        echo -e "${GREEN}✅ Updated: $new_image${NC}"
    else
        echo -e "${RED}❌ No 'image:' line found in $file${NC}"
        return 1
    fi
}

# Update all services
echo -e "${BLUE}📝 Updating deployment files...${NC}"
echo ""

updated=0
failed=0

for deployment in "${!SERVICE_MAP[@]}"; do
    if update_deployment "$deployment" "${SERVICE_MAP[$deployment]}"; then
        ((updated++))
    else
        ((failed++))
    fi
    echo ""
done

echo "════════════════════════════════════════════════════════════"
echo -e "${GREEN}✅ Updated: $updated${NC}"
echo -e "${RED}❌ Failed: $failed${NC}"
echo "════════════════════════════════════════════════════════════"
echo ""

if [ $updated -gt 0 ]; then
    echo -e "${YELLOW}📋 Next Steps:${NC}"
    echo ""
    echo "1️⃣  Review changes:"
    echo "   git diff $K8S_DIR/"
    echo ""
    echo "2️⃣  Create ImagePullSecret:"
    echo "   kubectl create secret docker-registry ghcr-secret \\"
    echo "     --docker-server=ghcr.io \\"
    echo "     --docker-username=$GITHUB_OWNER \\"
    echo "     --docker-password=\$CR_PAT \\"
    echo "     --namespace=pixelstack"
    echo ""
    echo "3️⃣  Add imagePullSecrets to deployments (if not already added)"
    echo ""
    echo "4️⃣  Apply changes:"
    echo "   kubectl apply -f $K8S_DIR/deployments/"
    echo ""
    echo "💡 Tip: Backup files created with .backup extension"
    echo ""
fi

# Offer to restore backups
read -p "Keep backup files? [y/N] " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo -e "${BLUE}🧹 Cleaning up backups...${NC}"
    find "$K8S_DIR" -name "*.backup" -delete
    echo -e "${GREEN}✅ Backups removed${NC}"
fi
