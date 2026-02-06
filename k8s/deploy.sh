#!/bin/bash
# PixelStack Kubernetes Deployment Script
# استفاده: ./deploy.sh [install|upgrade|delete|status]

set -e

NAMESPACE="pixelstack"
K8S_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# رنگ‌ها برای خروجی
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# توابع کمکی
log_info() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# بررسی وجود kubectl
check_kubectl() {
    if ! command -v kubectl &> /dev/null; then
        log_error "kubectl یافت نشد. لطفاً ابتدا kubectl را نصب کنید."
        exit 1
    fi
    log_info "kubectl موجود است"
}

# بررسی اتصال به کلاستر
check_cluster() {
    if ! kubectl cluster-info &> /dev/null; then
        log_error "اتصال به کلاستر Kubernetes برقرار نیست."
        exit 1
    fi
    log_info "اتصال به کلاستر برقرار است"
}

# نصب اولیه
install() {
    log_info "شروع نصب PixelStack در Kubernetes..."
    
    # 1. Namespace
    log_info "ساخت Namespace..."
    kubectl apply -f "$K8S_DIR/00-namespace.yaml"
    
    # 2. Secrets
    log_info "ساخت Secrets..."
    kubectl apply -f "$K8S_DIR/01-secrets.yaml"
    
    # 3. ConfigMaps
    log_info "ساخت ConfigMaps..."
    kubectl apply -f "$K8S_DIR/02-configmap.yaml"
    kubectl apply -f "$K8S_DIR/04-app-configs.yaml"
    
    # 4. Storage
    log_info "ساخت PersistentVolumes و PVCs..."
    kubectl apply -f "$K8S_DIR/03-storage.yaml"
    
    # 5. Database Layer
    log_info "استقرار PostgreSQL..."
    kubectl apply -f "$K8S_DIR/10-postgres.yaml"
    
    log_info "استقرار Redis..."
    kubectl apply -f "$K8S_DIR/11-redis.yaml"
    
    log_info "صبر برای آماده شدن دیتابیس‌ها..."
    kubectl wait --for=condition=ready pod -l app=postgres-primary -n $NAMESPACE --timeout=300s || true
    kubectl wait --for=condition=ready pod -l app=redis-master -n $NAMESPACE --timeout=300s || true
    
    # 6. Infrastructure
    log_info "استقرار سرویس‌های زیرساختی..."
    kubectl apply -f "$K8S_DIR/12-infrastructure.yaml"
    
    # 7. Backend Applications
    log_info "استقرار Backend Applications..."
    kubectl apply -f "$K8S_DIR/13-backend-apps.yaml"
    
    # 8. Frontend Applications
    log_info "استقرار Frontend Applications..."
    kubectl apply -f "$K8S_DIR/14-frontend-apps.yaml"
    
    # 9. Services
    log_info "ساخت Services..."
    kubectl apply -f "$K8S_DIR/20-services.yaml"
    
    # 10. Ingress
    log_info "پیکربندی Ingress..."
    kubectl apply -f "$K8S_DIR/30-ingress.yaml"
    
    # 11. Autoscaling
    log_info "فعال‌سازی Autoscaling..."
    kubectl apply -f "$K8S_DIR/40-autoscaling.yaml"
    
    log_info "نصب با موفقیت انجام شد!"
    log_info "برای بررسی وضعیت: ./deploy.sh status"
}

# بروزرسانی
upgrade() {
    log_info "بروزرسانی PixelStack..."
    kubectl apply -f "$K8S_DIR/" --recursive
    log_info "بروزرسانی انجام شد"
}

# حذف
delete() {
    log_warn "در حال حذف تمام منابع PixelStack..."
    read -p "آیا مطمئن هستید؟ (yes/no): " -r
    if [[ $REPLY == "yes" ]]; then
        kubectl delete namespace $NAMESPACE
        log_info "حذف انجام شد"
    else
        log_info "عملیات لغو شد"
    fi
}

# نمایش وضعیت
status() {
    log_info "وضعیت PixelStack:"
    echo ""
    
    echo "=== Pods ==="
    kubectl get pods -n $NAMESPACE
    echo ""
    
    echo "=== Services ==="
    kubectl get svc -n $NAMESPACE
    echo ""
    
    echo "=== Ingress ==="
    kubectl get ingress -n $NAMESPACE
    echo ""
    
    echo "=== StatefulSets ==="
    kubectl get statefulsets -n $NAMESPACE
    echo ""
    
    echo "=== HPA ==="
    kubectl get hpa -n $NAMESPACE
    echo ""
    
    echo "=== PVC ==="
    kubectl get pvc -n $NAMESPACE
}

# نمایش لاگ‌ها
logs() {
    if [ -z "$2" ]; then
        log_error "استفاده: ./deploy.sh logs <pod-name>"
        exit 1
    fi
    kubectl logs -f "$2" -n $NAMESPACE
}

# راه‌اندازی shell در یک Pod
shell() {
    if [ -z "$2" ]; then
        log_error "استفاده: ./deploy.sh shell <pod-name>"
        exit 1
    fi
    kubectl exec -it "$2" -n $NAMESPACE -- /bin/sh
}

# Main
main() {
    check_kubectl
    check_cluster
    
    case "${1:-}" in
        install)
            install
            ;;
        upgrade)
            upgrade
            ;;
        delete)
            delete
            ;;
        status)
            status
            ;;
        logs)
            logs "$@"
            ;;
        shell)
            shell "$@"
            ;;
        *)
            echo "استفاده: $0 {install|upgrade|delete|status|logs|shell}"
            echo ""
            echo "دستورات:"
            echo "  install  - نصب اولیه تمام منابع"
            echo "  upgrade  - بروزرسانی منابع موجود"
            echo "  delete   - حذف تمام منابع"
            echo "  status   - نمایش وضعیت فعلی"
            echo "  logs     - نمایش لاگ یک Pod"
            echo "  shell    - اجرای shell در یک Pod"
            exit 1
            ;;
    esac
}

main "$@"
