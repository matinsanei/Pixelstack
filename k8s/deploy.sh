#!/bin/bash
set -e

# ═══════════════════════════════════════════════════════════
# 🚀 PixelStack Kubernetes Dynamic Deployment Script
# ═══════════════════════════════════════════════════════════
# 
# This script makes the Kubernetes deployment fork-friendly by:
# - Replacing ${IMAGE_REGISTRY} placeholders with actual registry URL
# - Applying manifests to the cluster using kubectl
#
# Usage:
#   IMAGE_REGISTRY=ghcr.io/username/repo ./deploy.sh
#   or
#   ./deploy.sh ghcr.io/username/repo
#
# ═══════════════════════════════════════════════════════════

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored messages
print_info() {
    echo -e "${BLUE}ℹ ${NC}$1"
}

print_success() {
    echo -e "${GREEN}✔ ${NC}$1"
}

print_warning() {
    echo -e "${YELLOW}⚠ ${NC}$1"
}

print_error() {
    echo -e "${RED}✖ ${NC}$1"
}

print_header() {
    echo -e "${BLUE}════════════════════════════════════════════════════${NC}"
    echo -e "${BLUE}   🚀 $1${NC}"
    echo -e "${BLUE}════════════════════════════════════════════════════${NC}"
}

# Get the script directory
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
TEMP_DIR="${SCRIPT_DIR}/.deploy-temp"

# Get IMAGE_REGISTRY from argument or environment variable
IMAGE_REGISTRY="${1:-${IMAGE_REGISTRY}}"

# Validate IMAGE_REGISTRY
if [ -z "${IMAGE_REGISTRY}" ]; then
    print_error "IMAGE_REGISTRY is not set!"
    echo ""
    echo "Usage:"
    echo "  IMAGE_REGISTRY=ghcr.io/username/repo $0"
    echo "  or"
    echo "  $0 ghcr.io/username/repo"
    echo ""
    echo "Example:"
    echo "  IMAGE_REGISTRY=ghcr.io/matinsanei/ignitestack-enterprise $0"
    exit 1
fi

print_header "PixelStack Kubernetes Deployment"
print_info "Image Registry: ${IMAGE_REGISTRY}"
print_info "Kubernetes Context: $(kubectl config current-context 2>/dev/null || echo 'Not configured')"

# Check if kubectl is available
if ! command -v kubectl &> /dev/null; then
    print_error "kubectl is not installed or not in PATH"
    exit 1
fi

# Check if envsubst is available
if ! command -v envsubst &> /dev/null; then
    print_warning "envsubst is not installed. Trying to install..."
    
    # Try to install gettext (which includes envsubst)
    if command -v apt-get &> /dev/null; then
        sudo apt-get update && sudo apt-get install -y gettext-base
    elif command -v yum &> /dev/null; then
        sudo yum install -y gettext
    elif command -v brew &> /dev/null; then
        brew install gettext
    else
        print_error "Could not install envsubst. Please install gettext package manually."
        exit 1
    fi
fi

# Create temporary directory for processed manifests
print_info "Creating temporary directory for processed manifests..."
rm -rf "${TEMP_DIR}"
mkdir -p "${TEMP_DIR}"

# Export IMAGE_REGISTRY so envsubst can use it
export IMAGE_REGISTRY

# List of manifest files to process (in order)
MANIFEST_FILES=(
    "00-namespace.yaml"
    "01-secrets.yaml"
    "02-configmap.yaml"
    "03-storage.yaml"
    "04-app-configs.yaml"
    "05-custom-api-config.yaml"
    "10-postgres.yaml"
    "11-redis.yaml"
    "12-infrastructure.yaml"
    "13-backend-apps.yaml"
    "14-database-init-jobs.yaml"
    "14-frontend-apps.yaml"
    "15-monitoring-tools.yaml"
    "16-caching-loadbalancing.yaml"
    "20-services.yaml"
    "30-ingress.yaml"
    "40-autoscaling.yaml"
    "50-network-policies.yaml"
)

print_info "Processing ${#MANIFEST_FILES[@]} manifest files..."
echo ""

# Process each manifest file
for manifest in "${MANIFEST_FILES[@]}"; do
    manifest_path="${SCRIPT_DIR}/${manifest}"
    
    if [ ! -f "${manifest_path}" ]; then
        print_warning "Skipping ${manifest} (file not found)"
        continue
    fi
    
    print_info "Processing ${manifest}..."
    
    # Use envsubst to replace ${IMAGE_REGISTRY} placeholder
    envsubst < "${manifest_path}" > "${TEMP_DIR}/${manifest}"
    
    print_success "✓ ${manifest}"
done

echo ""
print_header "Applying Manifests to Cluster"

# Apply all processed manifests
for manifest in "${MANIFEST_FILES[@]}"; do
    processed_manifest="${TEMP_DIR}/${manifest}"
    
    if [ ! -f "${processed_manifest}" ]; then
        continue
    fi
    
    print_info "Applying ${manifest}..."
    
    if kubectl apply -f "${processed_manifest}"; then
        print_success "✓ ${manifest} applied successfully"
    else
        print_error "✖ Failed to apply ${manifest}"
        print_warning "Continuing with remaining manifests..."
    fi
done

echo ""
print_header "Deployment Summary"

# Check pod status
print_info "Checking pod status in pixelstack namespace..."
kubectl get pods -n pixelstack -o wide 2>/dev/null || print_warning "Namespace 'pixelstack' not found or no pods running yet"

echo ""
print_success "Deployment process completed!"
print_info "Temporary files location: ${TEMP_DIR}"
print_info "To clean up temporary files, run: rm -rf ${TEMP_DIR}"

echo ""
print_info "Next steps:"
echo "  1. Monitor pod status: kubectl get pods -n pixelstack -w"
echo "  2. Check logs: kubectl logs -n pixelstack -l app=<service-name>"
echo "  3. Port forward for local access: kubectl port-forward -n pixelstack svc/<service-name> <local-port>:<service-port>"
echo ""
