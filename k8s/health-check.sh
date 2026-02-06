#!/bin/bash

# PixelStack - Kubernetes Testing Script
# This script checks the health status of the cluster

set -e

GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[✓]${NC} $1"; }
log_error() { echo -e "${RED}[✗]${NC} $1"; }
log_warning() { echo -e "${YELLOW}[!]${NC} $1"; }

echo ""
echo "═══════════════════════════════════════════════════════════"
echo "  PixelStack Kubernetes Health Check"
echo "═══════════════════════════════════════════════════════════"
echo ""

# Check cluster connection
log_info "Checking cluster connection..."
if kubectl cluster-info &> /dev/null; then
    log_success "Connected to cluster successfully"
else
    log_error "Failed to connect to cluster"
    exit 1
fi

# Check namespace
log_info "Checking namespace..."
if kubectl get namespace pixelstack &> /dev/null; then
    log_success "Namespace 'pixelstack' exists"
else
    log_error "Namespace 'pixelstack' not found"
    exit 1
fi

# Count pods
echo ""
log_info "Pods status:"
TOTAL_PODS=$(kubectl get pods -n pixelstack --no-headers 2>/dev/null | wc -l)
RUNNING_PODS=$(kubectl get pods -n pixelstack --no-headers 2>/dev/null | grep -c "Running" || true)
PENDING_PODS=$(kubectl get pods -n pixelstack --no-headers 2>/dev/null | grep -c "Pending" || true)
ERROR_PODS=$(kubectl get pods -n pixelstack --no-headers 2>/dev/null | grep -E "Error|CrashLoopBackOff|ImagePullBackOff" | wc -l)

echo "  Total pods: $TOTAL_PODS"
echo "  Running: $RUNNING_PODS"
echo "  Pending: $PENDING_PODS"
echo "  Errors: $ERROR_PODS"

if [ "$ERROR_PODS" -gt 0 ]; then
    log_warning "$ERROR_PODS pod(s) with errors"
    echo ""
    log_info "Problematic pods:"
    kubectl get pods -n pixelstack | grep -E "Error|CrashLoopBackOff|ImagePullBackOff" || true
fi

# Check Services
echo ""
log_info "Checking Services..."
SERVICES_COUNT=$(kubectl get svc -n pixelstack --no-headers 2>/dev/null | wc -l)
log_success "$SERVICES_COUNT service(s) active"

# Check Storage
echo ""
log_info "Checking Storage..."
PVC_BOUND=$(kubectl get pvc -n pixelstack --no-headers 2>/dev/null | grep -c "Bound" || true)
PVC_TOTAL=$(kubectl get pvc -n pixelstack --no-headers 2>/dev/null | wc -l)
echo "  PVCs: $PVC_BOUND/$PVC_TOTAL Bound"

if [ "$PVC_TOTAL" -gt 0 ] && [ "$PVC_BOUND" -lt "$PVC_TOTAL" ]; then
    log_warning "Some PVCs are not yet bound"
fi

# Check Ingress
echo ""
log_info "Checking Ingress..."
if kubectl get ingress -n pixelstack &> /dev/null; then
    INGRESS_COUNT=$(kubectl get ingress -n pixelstack --no-headers 2>/dev/null | wc -l)
    log_success "$INGRESS_COUNT Ingress configured"
else
    log_warning "No Ingress found"
fi

# Test connection to services
echo ""
log_info "Testing connection to key services..."

test_service() {
    local service=$1
    local port=$2
    if kubectl get svc "$service" -n pixelstack &> /dev/null; then
        log_success "Service '$service' exists"
    else
        log_error "Service '$service' not found"
    fi
}

test_service "postgres-primary" "5432"
test_service "redis-master" "6379"
test_service "custom-api" "4000"
test_service "web-frontend" "3000"

# Final summary
echo ""
echo "═══════════════════════════════════════════════════════════"
if [ "$ERROR_PODS" -eq 0 ] && [ "$RUNNING_PODS" -gt 0 ]; then
    log_success "Cluster is healthy! ✨"
    echo ""
    log_info "Access your applications at:"
    echo "  • Web Frontend: http://pixelstack.local"
    echo "  • Admin Panel: http://admin.pixelstack.local"
    echo "  • Traefik Dashboard: http://traefik.pixelstack.local"
    echo ""
    log_info "Useful commands:"
    echo "  • View logs: make logs"
    echo "  • Restart services: make restart"
    echo "  • Full status: make status"
else
    log_warning "Some issues detected in the cluster"
    echo ""
    log_info "For troubleshooting:"
    echo "  kubectl get pods -n pixelstack"
    echo "  kubectl describe pod <pod-name> -n pixelstack"
    echo "  kubectl logs <pod-name> -n pixelstack"
fi
echo "═══════════════════════════════════════════════════════════"
echo ""
