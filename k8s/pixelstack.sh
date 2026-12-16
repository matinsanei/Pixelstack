#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Kubernetes CLI - Unified and Modular
# Version: 3.0.0
# ═══════════════════════════════════════════════════════════════════════════════

set -e
set -o pipefail

# ══════════════════════════════════════════════════════════════════════════════
# Global Variables
# ══════════════════════════════════════════════════════════════════════════════

readonly VERSION="3.0.0"
readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
readonly NAMESPACE="${NAMESPACE:-pixelstack}"
readonly LOG_DIR="${SCRIPT_DIR}/logs"
readonly BACKUP_DIR="${SCRIPT_DIR}/backups"

# Colors
if [ -t 1 ]; then
    readonly RED='\033[0;31m'
    readonly GREEN='\033[0;32m'
    readonly YELLOW='\033[1;33m'
    readonly BLUE='\033[0;34m'
    readonly CYAN='\033[0;36m'
    readonly WHITE='\033[1;37m'
    readonly NC='\033[0m'
else
    readonly RED=''
    readonly GREEN=''
    readonly YELLOW=''
    readonly BLUE=''
    readonly CYAN=''
    readonly WHITE=''
    readonly NC=''
fi

mkdir -p "${LOG_DIR}" "${BACKUP_DIR}"

# ══════════════════════════════════════════════════════════════════════════════
# Logging Functions
# ══════════════════════════════════════════════════════════════════════════════

log_header() {
    echo -e "${WHITE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${WHITE} $1${NC}"
    echo -e "${WHITE}═══════════════════════════════════════════════════════════${NC}"
}

log_info() { echo -e "${GREEN}[INFO]${NC} $(date '+%H:%M:%S') | $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $(date '+%H:%M:%S') | $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $(date '+%H:%M:%S') | $1" >&2; }
log_step() { echo -e "${CYAN}[STEP]${NC} $(date '+%H:%M:%S') | $1"; }
log_success() { echo -e "${GREEN}[✓]${NC} $(date '+%H:%M:%S') | $1"; }

# ══════════════════════════════════════════════════════════════════════════════
# Module: Prerequisites Check
# ══════════════════════════════════════════════════════════════════════════════

check_prerequisites() {
    log_step "Checking prerequisites..."
    
    local missing=()
    
    # Check kubectl
    if ! command -v kubectl &> /dev/null; then
        missing+=("kubectl")
    else
        log_success "kubectl installed: $(kubectl version --client --short 2>/dev/null | head -1)"
    fi
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        missing+=("docker")
    else
        log_success "Docker installed: $(docker --version | cut -d',' -f1)"
    fi
    
    # Check minikube
    if ! command -v minikube &> /dev/null; then
        missing+=("minikube")
    else
        log_success "Minikube installed: $(minikube version --short 2>/dev/null)"
    fi
    
    if [ ${#missing[@]} -gt 0 ]; then
        log_error "Missing prerequisites: ${missing[*]}"
        log_info "Run: ./pixelstack.sh install-tools"
        return 1
    fi
    
    log_success "All prerequisites satisfied"
    return 0
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Tool Installation
# ══════════════════════════════════════════════════════════════════════════════

install_tools() {
    log_header "Installing Required Tools"
    
    # Install kubectl
    if ! command -v kubectl &> /dev/null; then
        log_step "Installing kubectl..."
        curl -LO "https://dl.k8s.io/release/$(curl -L -s https://dl.k8s.io/release/stable.txt)/bin/linux/amd64/kubectl"
        chmod +x kubectl
        sudo mv kubectl /usr/local/bin/
        log_success "kubectl installed"
    else
        log_info "kubectl already installed"
    fi
    
    # Install minikube
    if ! command -v minikube &> /dev/null; then
        log_step "Installing Minikube..."
        curl -LO https://storage.googleapis.com/minikube/releases/latest/minikube-linux-amd64
        chmod +x minikube-linux-amd64
        sudo mv minikube-linux-amd64 /usr/local/bin/minikube
        log_success "Minikube installed"
    else
        log_info "Minikube already installed"
    fi
    
    log_success "All tools installed successfully!"
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Cluster Setup
# ══════════════════════════════════════════════════════════════════════════════

cluster_start() {
    log_header "Starting Minikube Cluster"
    
    if minikube status &> /dev/null; then
        log_info "Minikube is already running"
        minikube status
        return 0
    fi
    
    log_step "Starting Minikube with optimal settings..."
    minikube start \
        --cpus=8 \
        --memory=12288 \
        --disk-size=50g \
        --driver=docker \
        --kubernetes-version=v1.35.0
    
    log_step "Enabling addons..."
    minikube addons enable metrics-server || log_warn "Failed to enable metrics-server addon"
    # Note: ingress addon may fail in some environments, you can enable it manually later
    
    log_success "Minikube cluster is ready!"
}

cluster_stop() {
    log_header "Stopping Minikube Cluster"
    minikube stop
    log_success "Cluster stopped"
}

cluster_delete() {
    log_header "Deleting Minikube Cluster"
    log_warn "This will DELETE the entire cluster!"
    read -p "Are you sure? (yes/no): " confirm
    
    if [[ "${confirm}" != "yes" ]]; then
        log_info "Cancelled"
        return 0
    fi
    
    minikube delete
    log_success "Cluster deleted"
}

cluster_status() {
    log_header "Cluster Status"
    
    if ! minikube status &> /dev/null; then
        log_warn "Minikube is not running"
        return 1
    fi
    
    echo ""
    minikube status
    echo ""
    kubectl cluster-info
    echo ""
    kubectl get nodes
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Image Management
# ══════════════════════════════════════════════════════════════════════════════

load_images() {
    log_header "Loading Docker Images to Minikube"
    
    local images=(
        "pixelstack/saleor-api:latest"
        "pixelstack-strapi-enterprise:latest"
        "pixelstack-custom-api:latest"
        "pixelstack-web-frontend:latest"
        "pixelstack-admin-frontend:latest"
        "pixelstack-artemis-api:latest"
        "pixelstack-artemis-frontend:latest"
        "pixelstack-ops-center:latest"
        "pixelstack-serverfrontend:latest"
    )
    
    log_info "Found ${#images[@]} images to load"
    
    local loaded=0
    local failed=0
    
    for image in "${images[@]}"; do
        if docker images -q "${image}" | grep -q .; then
            log_step "Loading ${image}..."
            if minikube image load "${image}"; then
                ((loaded++))
            else
                log_warn "Failed to load ${image}"
                ((failed++))
            fi
        else
            log_warn "Image ${image} not found locally"
            ((failed++))
        fi
    done
    
    echo ""
    log_success "Loaded: ${loaded}, Failed: ${failed}"
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Secrets & ConfigMaps
# ══════════════════════════════════════════════════════════════════════════════

generate_secrets() {
    log_header "Generating Kubernetes Secrets"
    
    log_step "Loading .env file..."
    if [ ! -f "${PROJECT_ROOT}/.env" ]; then
        log_error ".env file not found at ${PROJECT_ROOT}/.env"
        return 1
    fi
    
    # Source .env
    set -a
    source "${PROJECT_ROOT}/.env"
    set +a
    
    log_step "Creating namespace..."
    kubectl create namespace "${NAMESPACE}" --dry-run=client -o yaml | kubectl apply -f -
    
    log_step "Creating pixelstack-secrets..."
    local existing_repl_pw existing_minio_pw existing_ch_pw existing_saleor_su_pw
    existing_repl_pw=$(kubectl get secret pixelstack-secrets -n "${NAMESPACE}" -o jsonpath="{.data.POSTGRES_REPL_PASSWORD}" 2>/dev/null | base64 -d 2>/dev/null || true)
    existing_minio_pw=$(kubectl get secret pixelstack-secrets -n "${NAMESPACE}" -o jsonpath="{.data.MINIO_ROOT_PASSWORD}" 2>/dev/null | base64 -d 2>/dev/null || true)
    existing_ch_pw=$(kubectl get secret pixelstack-secrets -n "${NAMESPACE}" -o jsonpath="{.data.CLICKHOUSE_PASSWORD}" 2>/dev/null | base64 -d 2>/dev/null || true)
    existing_saleor_su_pw=$(kubectl get secret pixelstack-secrets -n "${NAMESPACE}" -o jsonpath="{.data.SALEOR_SUPERUSER_PASSWORD}" 2>/dev/null | base64 -d 2>/dev/null || true)
    POSTGRES_REPL_PASSWORD="${POSTGRES_REPL_PASSWORD:-${existing_repl_pw:-$(openssl rand -hex 16)}}"
    MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD:-${existing_minio_pw:-$(openssl rand -hex 16)}}"
    CLICKHOUSE_PASSWORD="${CLICKHOUSE_PASSWORD:-${existing_ch_pw:-$(openssl rand -hex 16)}}"
    SALEOR_SUPERUSER_PASSWORD="${SALEOR_SUPERUSER_PASSWORD:-${existing_saleor_su_pw:-$(openssl rand -hex 16)}}"
    kubectl create secret generic pixelstack-secrets \
        --from-literal=POSTGRES_USER="${POSTGRES_USER:-postgres}" \
        --from-literal=POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-postgres}" \
        --from-literal=POSTGRES_DB="${POSTGRES_DB:-pixelstack}" \
        --from-literal=POSTGRES_REPL_USER="${POSTGRES_REPL_USER:-replicator}" \
        --from-literal=POSTGRES_REPL_PASSWORD="${POSTGRES_REPL_PASSWORD}" \
        --from-literal=REDIS_PASSWORD="${REDIS_PASSWORD:-redis123}" \
        --from-literal=MINIO_ROOT_USER="${MINIO_ROOT_USER:-minioadmin}" \
        --from-literal=MINIO_ROOT_PASSWORD="${MINIO_ROOT_PASSWORD}" \
        --from-literal=CLICKHOUSE_USER="${CLICKHOUSE_USER:-pixelstack}" \
        --from-literal=CLICKHOUSE_PASSWORD="${CLICKHOUSE_PASSWORD}" \
        --from-literal=CLICKHOUSE_DB="${CLICKHOUSE_DB:-pixelstack_analytics}" \
        --from-literal=SALEOR_SECRET_KEY="${SALEOR_SECRET_KEY:-secret}" \
        --from-literal=SALEOR_DB_PASSWORD="${SALEOR_DB_PASSWORD:-saleor123}" \
        --from-literal=SALEOR_SUPERUSER_PASSWORD="${SALEOR_SUPERUSER_PASSWORD}" \
        --from-literal=STRAPI_ADMIN_JWT_SECRET="${STRAPI_ADMIN_JWT_SECRET:-secret}" \
        --from-literal=STRAPI_JWT_SECRET="${STRAPI_JWT_SECRET:-secret}" \
        --from-literal=STRAPI_TRANSFER_TOKEN_SALT="${STRAPI_TRANSFER_TOKEN_SALT:-secret}" \
        --namespace="${NAMESPACE}" \
        --dry-run=client -o yaml | kubectl apply -f -
    
    log_step "Creating pixelstack-config..."
    kubectl create configmap pixelstack-config \
        --from-literal=NODE_ENV="${NODE_ENV:-production}" \
        --from-literal=CUSTOM_API_URL="http://custom-api:3000" \
        --from-literal=STRAPI_API_URL="http://strapi-enterprise:1337" \
        --from-literal=SALEOR_API_URL="http://saleor-api:8000" \
        --from-literal=ARTEMIS_API_URL="http://artemis-api:5000" \
        --namespace="${NAMESPACE}" \
        --dry-run=client -o yaml | kubectl apply -f -
    
    log_step "Creating RSA key secret..."
    if [ -f "${PROJECT_ROOT}/private_key.pem" ]; then
        kubectl create secret generic saleor-rsa-key \
            --from-file=private_key.pem="${PROJECT_ROOT}/private_key.pem" \
            --namespace="${NAMESPACE}" \
            --dry-run=client -o yaml | kubectl apply -f -
        log_success "RSA key secret created"
    else
        log_warn "RSA key file not found, skipping..."
    fi
    
    log_success "All secrets and configmaps created!"
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Deployment
# ══════════════════════════════════════════════════════════════════════════════

deploy_all() {
    log_header "Deploying PixelStack to Kubernetes"
    
    cd "${SCRIPT_DIR}"
    
    # Step 1: Prerequisites
    if ! check_prerequisites; then
        return 1
    fi
    
    # Step 2: Start cluster
    cluster_start
    
    # Step 3: Load images
    load_images
    
    # Step 4: Generate secrets
    generate_secrets
    
    # Step 5: Deploy components
    log_header "Deploying Components"
    
    local files=(
        "00-namespace.yaml"
        "02-configmap.yaml"
        "03-storage.yaml"
        "04-app-configs.yaml"
        "10-postgres.yaml"
        "11-redis.yaml"
        "12-infrastructure.yaml"
        "13-backend-apps.yaml"
        "14-frontend-apps.yaml"
        "15-monitoring-tools.yaml"
        "16-caching-loadbalancing.yaml"
        "17-database-init-jobs.yaml"
        "20-services.yaml"
        "30-ingress.yaml"
        "40-autoscaling.yaml"
        "50-network-policies.yaml"
        "51-cert-manager.yaml"
    )
    
    for file in "${files[@]}"; do
        if [ -f "${file}" ]; then
            if [ "${file}" = "51-cert-manager.yaml" ] && ! kubectl get crd certificates.cert-manager.io >/dev/null 2>&1; then
                log_step "Installing cert-manager..."
                kubectl apply -f https://github.com/cert-manager/cert-manager/releases/download/v1.14.5/cert-manager.yaml
                kubectl wait --for=condition=available --timeout=180s deployment/cert-manager-webhook -n cert-manager
            fi
            log_step "Applying ${file}..."
            kubectl apply -f "${file}"
        else
            log_warn "File ${file} not found, skipping..."
        fi
    done
    
    log_header "Deployment Complete!"
    log_info "Waiting for pods to be ready..."
    sleep 5
    
    kubectl get pods -n "${NAMESPACE}"
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Cleanup
# ══════════════════════════════════════════════════════════════════════════════

cleanup() {
    log_header "Cleanup Resources"
    
    log_warn "This will DELETE ALL resources in the ${NAMESPACE} namespace!"
    read -p "Are you sure? (yes/no): " confirm
    
    if [[ "${confirm}" != "yes" ]]; then
        log_info "Cleanup cancelled"
        return 0
    fi
    
    log_step "Deleting all resources..."
    kubectl delete all --all -n "${NAMESPACE}" --wait=false || true
    kubectl delete configmaps --all -n "${NAMESPACE}" --wait=false || true
    kubectl delete secrets --all -n "${NAMESPACE}" --wait=false || true
    kubectl delete pvc --all -n "${NAMESPACE}" --wait=false || true
    
    sleep 3
    
    log_step "Force deleting stuck resources..."
    kubectl delete pods --all -n "${NAMESPACE}" --grace-period=0 --force 2>/dev/null || true
    
    log_success "Cleanup complete!"
}

cleanup_namespace() {
    cleanup
    log_step "Deleting namespace..."
    kubectl delete namespace "${NAMESPACE}" --wait=false || true
    log_success "Namespace deleted"
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Health Check
# ══════════════════════════════════════════════════════════════════════════════

health_check() {
    log_header "Health Check"
    
    # Check cluster connection
    if ! kubectl cluster-info &> /dev/null; then
        log_error "Cannot connect to cluster"
        return 1
    fi
    log_success "Cluster connection OK"
    
    # Check namespace
    if ! kubectl get namespace "${NAMESPACE}" &> /dev/null; then
        log_error "Namespace '${NAMESPACE}' not found"
        return 1
    fi
    log_success "Namespace exists"
    
    # Count pods
    echo ""
    log_info "Pod Status:"
    local total=$(kubectl get pods -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)
    local running=$(kubectl get pods -n "${NAMESPACE}" --no-headers 2>/dev/null | grep -c "Running" || echo "0")
    local errors=$(kubectl get pods -n "${NAMESPACE}" --no-headers 2>/dev/null | grep -cE "Error|CrashLoopBackOff|ImagePullBackOff" || echo "0")
    
    echo "  Total: ${total}"
    echo "  Running: ${running}"
    echo "  Errors: ${errors}"
    
    if [ "${errors}" -gt 0 ]; then
        echo ""
        log_warn "Problematic pods:"
        kubectl get pods -n "${NAMESPACE}" | grep -E "NAME|Error|CrashLoopBackOff|ImagePullBackOff" || true
    fi
    
    # Check services
    echo ""
    local services=$(kubectl get svc -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)
    log_info "Services: ${services}"
    
    # Memory usage
    echo ""
    log_info "Resource Usage:"
    kubectl top nodes 2>/dev/null || log_warn "Metrics server not available"
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Logs & Debug
# ══════════════════════════════════════════════════════════════════════════════

show_logs() {
    local pod_name="$1"
    
    if [ -z "${pod_name}" ]; then
        log_error "Usage: ./pixelstack.sh logs <pod-name>"
        log_info "Example: ./pixelstack.sh logs custom-api"
        return 1
    fi
    
    log_info "Fetching logs for ${pod_name}..."
    kubectl logs -n "${NAMESPACE}" -l app="${pod_name}" --tail=100 -f
}

describe_pod() {
    local pod_name="$1"
    
    if [ -z "${pod_name}" ]; then
        log_error "Usage: ./pixelstack.sh describe <pod-name>"
        return 1
    fi
    
    kubectl describe pod -n "${NAMESPACE}" -l app="${pod_name}"
}

shell_exec() {
    local pod_name="$1"
    
    if [ -z "${pod_name}" ]; then
        log_error "Usage: ./pixelstack.sh exec <pod-name>"
        return 1
    fi
    
    local pod=$(kubectl get pods -n "${NAMESPACE}" -l app="${pod_name}" -o jsonpath='{.items[0].metadata.name}' 2>/dev/null)
    
    if [ -z "${pod}" ]; then
        log_error "No pod found for ${pod_name}"
        return 1
    fi
    
    log_info "Connecting to ${pod}..."
    kubectl exec -it -n "${NAMESPACE}" "${pod}" -- /bin/sh
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Port Forwarding
# ══════════════════════════════════════════════════════════════════════════════

port_forward() {
    local service="$1"
    
    case "${service}" in
        custom-api)
            kubectl port-forward -n "${NAMESPACE}" svc/custom-api 3000:3000
            ;;
        strapi)
            kubectl port-forward -n "${NAMESPACE}" svc/strapi-enterprise 1337:1337
            ;;
        saleor)
            kubectl port-forward -n "${NAMESPACE}" svc/saleor-api 8000:8000
            ;;
        grafana)
            kubectl port-forward -n "${NAMESPACE}" svc/grafana 3001:3000
            ;;
        prometheus)
            kubectl port-forward -n "${NAMESPACE}" svc/prometheus 9090:9090
            ;;
        *)
            log_error "Unknown service: ${service}"
            log_info "Available: custom-api, strapi, saleor, grafana, prometheus"
            return 1
            ;;
    esac
}

# ══════════════════════════════════════════════════════════════════════════════
# Module: Backup & Restore
# ══════════════════════════════════════════════════════════════════════════════

backup_cluster() {
    log_header "Backup Cluster State"
    
    local timestamp=$(date +%Y%m%d-%H%M%S)
    local backup_file="${BACKUP_DIR}/cluster-backup-${timestamp}.yaml"
    
    log_step "Extracting cluster state..."
    
    kubectl get all,configmap,secret,pvc,ingress -n "${NAMESPACE}" -o yaml > "${backup_file}"
    
    log_success "Backup saved to: ${backup_file}"
    log_info "Size: $(du -h "${backup_file}" | cut -f1)"
}

# ══════════════════════════════════════════════════════════════════════════════
# Help & Usage
# ══════════════════════════════════════════════════════════════════════════════

show_help() {
    echo -e "${GREEN}PixelStack Kubernetes CLI v${VERSION}${NC}"
    echo ""
    echo -e "${CYAN}CLUSTER MANAGEMENT:${NC}"
    echo "  start              Start Minikube cluster"
    echo "  stop               Stop cluster"
    echo "  delete             Delete entire cluster"
    echo "  status             Show cluster status"
    echo ""
    echo -e "${CYAN}DEPLOYMENT:${NC}"
    echo "  deploy             Complete deploy of all services"
    echo "  load-images        Load Docker images"
    echo "  secrets            Create Secrets and ConfigMaps"
    echo ""
    echo -e "${CYAN}MANAGEMENT:${NC}"
    echo "  health             Check cluster health"
    echo "  cleanup            Delete all resources (namespace remains)"
    echo "  cleanup-all        Complete cleanup including namespace"
    echo "  backup             Backup cluster state"
    echo ""
    echo -e "${CYAN}DEBUG & LOGS:${NC}"
    echo "  logs <app>         Show logs for a service"
    echo "  describe <app>     Pod details"
    echo "  exec <app>         Connect shell to pod"
    echo "  forward <service>  Port forward service"
    echo ""
    echo -e "${CYAN}UTILITIES:${NC}"
    echo "  install-tools      Install kubectl and minikube"
    echo "  check              Check prerequisites"
    echo "  help               Show this help"
    echo ""
    echo -e "${CYAN}EXAMPLES:${NC}"
    echo "  ./pixelstack k8s deploy                 # Complete deploy"
    echo "  ./pixelstack k8s logs custom-api        # Show logs"
    echo "  ./pixelstack k8s forward grafana        # Access Grafana"
    echo "  ./pixelstack k8s health                 # Check health"
    echo ""
    echo -e "${CYAN}ENVIRONMENT:${NC}"
    echo "  NAMESPACE=${NAMESPACE}"
}

# ══════════════════════════════════════════════════════════════════════════════
# Main Entry Point
# ══════════════════════════════════════════════════════════════════════════════

main() {
    if [ $# -eq 0 ]; then
        show_help
        exit 0
    fi
    
    local command="$1"
    shift
    
    case "${command}" in
        # Cluster
        start) cluster_start ;;
        stop) cluster_stop ;;
        delete) cluster_delete ;;
        status) cluster_status ;;
        
        # Deployment
        deploy) deploy_all ;;
        load-images) load_images ;;
        secrets) generate_secrets ;;
        
        # Management
        health) health_check ;;
        cleanup) cleanup ;;
        cleanup-all) cleanup_namespace ;;
        backup) backup_cluster ;;
        
        # Debug
        logs) show_logs "$@" ;;
        describe) describe_pod "$@" ;;
        exec) shell_exec "$@" ;;
        forward) port_forward "$@" ;;
        
        # Utilities
        install-tools) install_tools ;;
        check) check_prerequisites ;;
        help|--help|-h) show_help ;;
        
        *)
            log_error "Unknown command: ${command}"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

main "$@"
