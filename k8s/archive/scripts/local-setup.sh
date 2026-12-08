#!/bin/bash

# PixelStack Local Kubernetes Setup with Minikube or Kind
# این اسکریپت محیط Kubernetes محلی را برای تست راه‌اندازی می‌کند

set -e

# رنگ‌ها
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

log_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

log_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# انتخاب ابزار
select_tool() {
    echo "لطفاً ابزار مورد نظر خود را انتخاب کنید:"
    echo "1) Minikube (پیشنهادی برای تست)"
    echo "2) Kind (Kubernetes in Docker)"
    echo "3) خروج"
    read -p "انتخاب شما: " choice
    
    case $choice in
        1) TOOL="minikube" ;;
        2) TOOL="kind" ;;
        3) exit 0 ;;
        *) log_error "انتخاب نامعتبر"; exit 1 ;;
    esac
}

# بررسی نصب ابزار
check_tool() {
    if ! command -v $TOOL &> /dev/null; then
        log_error "$TOOL نصب نیست!"
        log_info "راهنمای نصب:"
        if [ "$TOOL" = "minikube" ]; then
            echo "  curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64"
            echo "  sudo install minikube-linux-amd64 /usr/local/bin/minikube"
        else
            echo "  curl -Lo ./kind https://kind.sigs.k8s.io/dl/latest/kind-linux-amd64"
            echo "  chmod +x ./kind"
            echo "  sudo mv ./kind /usr/local/bin/kind"
        fi
        exit 1
    fi
    log_success "$TOOL نصب شده است"
}

# راه‌اندازی Minikube
setup_minikube() {
    log_info "راه‌اندازی Minikube..."
    
    # بررسی وضعیت
    if minikube status &> /dev/null; then
        log_warning "Minikube در حال اجرا است. آیا می‌خواهید آن را پاک و دوباره ایجاد کنید؟ (y/n)"
        read -p "پاسخ: " answer
        if [ "$answer" = "y" ]; then
            log_info "حذف Minikube موجود..."
            minikube delete
        else
            log_info "استفاده از Minikube موجود"
            return
        fi
    fi
    
    # ایجاد کلاستر جدید
    log_info "ایجاد کلاستر Minikube با منابع مناسب..."
    minikube start \
        --cpus=4 \
        --memory=8192 \
        --disk-size=50g \
        --driver=docker \
        --kubernetes-version=v1.28.0
    
    # فعال‌سازی addons
    log_info "فعال‌سازی addons..."
    minikube addons enable ingress
    minikube addons enable metrics-server
    minikube addons enable dashboard
    
    log_success "Minikube آماده است"
}

# راه‌اندازی Kind
setup_kind() {
    log_info "راه‌اندازی Kind..."
    
    # بررسی کلاستر موجود
    if kind get clusters | grep -q "pixelstack"; then
        log_warning "کلاستر pixelstack موجود است. آیا می‌خواهید آن را پاک کنید؟ (y/n)"
        read -p "پاسخ: " answer
        if [ "$answer" = "y" ]; then
            log_info "حذف کلاستر موجود..."
            kind delete cluster --name pixelstack
        else
            log_info "استفاده از کلاستر موجود"
            return
        fi
    fi
    
    # ایجاد فایل پیکربندی
    cat > /tmp/kind-config.yaml <<EOF
kind: Cluster
apiVersion: kind.x-k8s.io/v1alpha4
nodes:
- role: control-plane
  kubeadmConfigPatches:
  - |
    kind: InitConfiguration
    nodeRegistration:
      kubeletExtraArgs:
        node-labels: "ingress-ready=true"
  extraPortMappings:
  - containerPort: 80
    hostPort: 80
    protocol: TCP
  - containerPort: 443
    hostPort: 443
    protocol: TCP
- role: worker
- role: worker
EOF
    
    # ایجاد کلاستر
    log_info "ایجاد کلاستر Kind..."
    kind create cluster --name pixelstack --config /tmp/kind-config.yaml
    
    # نصب Ingress Controller
    log_info "نصب Ingress Controller..."
    kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
    
    log_success "Kind آماده است"
}

# پیکربندی /etc/hosts
configure_hosts() {
    log_info "پیکربندی /etc/hosts..."
    
    # دریافت IP
    if [ "$TOOL" = "minikube" ]; then
        CLUSTER_IP=$(minikube ip)
    else
        CLUSTER_IP="127.0.0.1"
    fi
    
    log_info "IP کلاستر: $CLUSTER_IP"
    
    # آماده‌سازی ورودی‌های hosts
    HOSTS_ENTRIES="
# PixelStack Kubernetes Entries
$CLUSTER_IP pixelstack.local
$CLUSTER_IP admin.pixelstack.local
$CLUSTER_IP artemis.pixelstack.local
$CLUSTER_IP api.pixelstack.local
$CLUSTER_IP cms.pixelstack.local
$CLUSTER_IP artemis-api.pixelstack.local
$CLUSTER_IP shop-api.pixelstack.local
$CLUSTER_IP shop-dashboard.pixelstack.local
$CLUSTER_IP minio.pixelstack.local
$CLUSTER_IP minio-api.pixelstack.local
$CLUSTER_IP jaeger.pixelstack.local
$CLUSTER_IP traefik.pixelstack.local
$CLUSTER_IP registry.pixelstack.local
$CLUSTER_IP ops.pixelstack.local
"
    
    log_warning "برای افزودن دامنه‌ها به /etc/hosts، دسترسی root لازم است"
    echo "$HOSTS_ENTRIES" | sudo tee -a /etc/hosts > /dev/null
    
    log_success "/etc/hosts پیکربندی شد"
}

# نمایش اطلاعات
show_info() {
    log_info ""
    log_success "=== راه‌اندازی محیط محلی با موفقیت انجام شد! ==="
    log_info ""
    log_info "مراحل بعدی:"
    log_info "1. دیپلوی برنامه: ./deploy.sh"
    log_info "2. بررسی وضعیت: kubectl get pods -n pixelstack"
    log_info ""
    
    if [ "$TOOL" = "minikube" ]; then
        log_info "دستورات مفید Minikube:"
        log_info "  - نمایش dashboard: minikube dashboard"
        log_info "  - مشاهده IP: minikube ip"
        log_info "  - توقف: minikube stop"
        log_info "  - حذف: minikube delete"
        log_info "  - SSH به node: minikube ssh"
    else
        log_info "دستورات مفید Kind:"
        log_info "  - لیست کلاسترها: kind get clusters"
        log_info "  - حذف کلاستر: kind delete cluster --name pixelstack"
        log_info "  - لود image به کلاستر: kind load docker-image <image> --name pixelstack"
    fi
    
    log_info ""
    log_info "دسترسی به برنامه‌ها:"
    log_info "  http://pixelstack.local"
    log_info "  http://admin.pixelstack.local"
    log_info "  http://traefik.pixelstack.local"
}

# تابع اصلی
main() {
    log_info "راه‌اندازی محیط Kubernetes محلی برای PixelStack"
    
    # انتخاب ابزار
    select_tool
    
    # بررسی نصب
    check_tool
    
    # بررسی Docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker نصب نیست! لطفاً ابتدا Docker را نصب کنید."
        exit 1
    fi
    
    # راه‌اندازی کلاستر
    if [ "$TOOL" = "minikube" ]; then
        setup_minikube
    else
        setup_kind
    fi
    
    # پیکربندی hosts
    configure_hosts
    
    # نمایش اطلاعات
    show_info
}

# اجرا
main "$@"
