#!/bin/bash

# PixelStack Kubernetes Cleanup Script
# This script removes all Kubernetes resources

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Main function
main() {
    log_warning "This operation will remove all PixelStack resources from Kubernetes!"
    log_warning "Are you sure? (yes/no)"
    read -p "Answer: " confirm
    
    if [ "$confirm" != "yes" ]; then
        log_info "Operation cancelled"
        exit 0
    fi
    
    log_info "Starting cleanup..."
    
    # Delete HPA
    if kubectl get hpa -n pixelstack &> /dev/null; then
        log_info "Deleting Horizontal Pod Autoscalers..."
        kubectl delete hpa --all -n pixelstack
    fi
    
    # Delete Ingress
    if kubectl get ingress -n pixelstack &> /dev/null; then
        log_info "Deleting Ingress..."
        kubectl delete ingress --all -n pixelstack
    fi
    
    # Delete Services
    if kubectl get svc -n pixelstack &> /dev/null; then
        log_info "Deleting Services..."
        kubectl delete svc --all -n pixelstack
    fi
    
    # Delete Deployments and StatefulSets
    if kubectl get deployments -n pixelstack &> /dev/null; then
        log_info "Deleting Deployments..."
        kubectl delete deployments --all -n pixelstack
    fi
    
    if kubectl get statefulsets -n pixelstack &> /dev/null; then
        log_info "Deleting StatefulSets..."
        kubectl delete statefulsets --all -n pixelstack
    fi
    
    # Delete PVCs
    if kubectl get pvc -n pixelstack &> /dev/null; then
        log_info "Deleting PersistentVolumeClaims..."
        kubectl delete pvc --all -n pixelstack
    fi
    
    # Delete ConfigMaps and Secrets
    if kubectl get configmaps -n pixelstack &> /dev/null; then
        log_info "Deleting ConfigMaps..."
        kubectl delete configmaps --all -n pixelstack
    fi
    
    if kubectl get secrets -n pixelstack &> /dev/null; then
        log_info "Deleting Secrets..."
        kubectl delete secrets --all -n pixelstack
    fi
    
    # Delete Namespace
    log_warning "Do you want to delete the namespace as well? (yes/no)"
    read -p "Answer: " confirm_ns
    
    if [ "$confirm_ns" = "yes" ]; then
        log_info "Deleting Namespace..."
        kubectl delete namespace pixelstack
    fi
    
    # Delete PVs (requires separate confirmation)
    log_warning "Do you want to delete PersistentVolumes as well? (yes/no)"
    log_warning "Warning: This will permanently delete all data!"
    read -p "Answer: " confirm_pv
    
    if [ "$confirm_pv" = "yes" ]; then
        log_info "Deleting PersistentVolumes..."
        kubectl delete pv -l namespace=pixelstack || true
    fi
    
    log_info "Cleanup completed successfully!"
    log_info "To view remaining resources: kubectl get all --all-namespaces"
}

# اجرا
main "$@"
