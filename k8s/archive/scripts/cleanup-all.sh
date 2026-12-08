#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Kubernetes Cleanup Script
# حذف کامل تمام سرویس‌ها و منابع
# ═══════════════════════════════════════════════════════════════════════════════

set -e

readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly RED='\033[0;31m'
readonly NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1" >&2; }

# ══════════════════════════════════════════════════════════════════════════════
# Delete Everything
# ══════════════════════════════════════════════════════════════════════════════
cleanup_all() {
    log_warn "This will DELETE ALL resources in the pixelstack namespace!"
    read -p "Are you sure? (yes/no): " confirm
    
    if [[ "${confirm}" != "yes" ]]; then
        log_info "Cleanup cancelled"
        exit 0
    fi
    
    log_info "Deleting all resources in pixelstack namespace..."
    
    # Delete all resources
    kubectl delete all --all -n pixelstack --wait=false || true
    kubectl delete configmaps --all -n pixelstack --wait=false || true
    kubectl delete secrets --all -n pixelstack --wait=false || true
    kubectl delete pvc --all -n pixelstack --wait=false || true
    kubectl delete pv --all --wait=false || true
    
    # Wait a bit
    sleep 5
    
    # Force delete if needed
    log_info "Force deleting stuck resources..."
    kubectl delete pods --all -n pixelstack --grace-period=0 --force || true
    
    # Delete namespace
    log_info "Deleting namespace..."
    kubectl delete namespace pixelstack --wait=false || true
    
    log_info "✓ Cleanup complete!"
    log_info "You can now run deploy-all.sh to redeploy everything"
}

# ══════════════════════════════════════════════════════════════════════════════
# Main
# ══════════════════════════════════════════════════════════════════════════════
cleanup_all
