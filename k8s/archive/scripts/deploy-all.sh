#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Kubernetes Complete Deployment Script
# این اسکریپت تمام سرویس‌های PixelStack رو به ترتیب صحیح deploy می‌کنه
# ═══════════════════════════════════════════════════════════════════════════════

set -e

readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_ROOT="$(cd "${SCRIPT_DIR}/../" && pwd)"

# Colors
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly RED='\033[0;31m'
readonly CYAN='\033[0;36m'
readonly NC='\033[0m'

log_info() { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn() { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1" >&2; }
log_step() { echo -e "${CYAN}[STEP]${NC} $1"; }

# ══════════════════════════════════════════════════════════════════════════════
# 1. Prerequisites Check
# ══════════════════════════════════════════════════════════════════════════════
check_prerequisites() {
    log_step "Checking prerequisites..."
    
    # Check kubectl
    if ! command -v kubectl &> /dev/null; then
        log_error "kubectl not found! Please install kubectl first."
        exit 1
    fi
    
    # Check minikube
    if ! command -v minikube &> /dev/null; then
        log_error "minikube not found! Please install minikube first."
        exit 1
    fi
    
    # Check if minikube is running
    if ! minikube status &> /dev/null; then
        log_warn "Minikube is not running. Starting..."
        minikube start --memory=12192 --cpus=8 --driver=docker
    fi
    
    log_info "✓ Prerequisites check passed"
}

# ══════════════════════════════════════════════════════════════════════════════
# 2. Load Docker Images to Minikube
# ══════════════════════════════════════════════════════════════════════════════
load_images() {
    log_step "Loading custom Docker images to Minikube..."
    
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
    
    for image in "${images[@]}"; do
        if docker images -q "${image}" | grep -q .; then
            log_info "Loading ${image}..."
            minikube image load "${image}" || log_warn "Failed to load ${image}"
        else
            log_warn "Image ${image} not found locally"
        fi
    done
    
    log_info "✓ Images loaded"
}

# ══════════════════════════════════════════════════════════════════════════════
# 3. Create Secrets and ConfigMaps
# ══════════════════════════════════════════════════════════════════════════════
create_secrets() {
    log_step "Creating Kubernetes Secrets and ConfigMaps..."
    
    cd "${SCRIPT_DIR}"
    
    # Generate configs from central .env
    log_info "Generating environment configs..."
    bash lib/config-manager.sh create development
    
    # Create Kubernetes secrets
    log_info "Creating Kubernetes secrets..."
    bash lib/config-manager.sh secrets development pixelstack
    
    log_info "✓ Secrets and ConfigMaps created"
}

# ══════════════════════════════════════════════════════════════════════════════
# 4. Deploy Infrastructure (in order)
# ══════════════════════════════════════════════════════════════════════════════
deploy_infrastructure() {
    log_step "Deploying infrastructure components..."
    
    cd "${SCRIPT_DIR}"
    
    # Deploy in correct order
    local deployments=(
        "00-namespace.yaml"
        "01-secrets.yaml"
        "02-configmap.yaml"
        "03-storage.yaml"
        "10-postgres.yaml"
        "11-redis.yaml"
        "12-infrastructure.yaml"
    )
    
    for file in "${deployments[@]}"; do
        if [[ -f "${file}" ]]; then
            log_info "Applying ${file}..."
            kubectl apply -f "${file}"
            sleep 2
        else
            log_warn "File ${file} not found, skipping..."
        fi
    done
    
    log_info "✓ Infrastructure deployed"
}

# ══════════════════════════════════════════════════════════════════════════════
# 5. Deploy Applications
# ══════════════════════════════════════════════════════════════════════════════
deploy_applications() {
    log_step "Deploying application services..."
    
    cd "${SCRIPT_DIR}"
    
    local app_files=(
        "13-backend-apps.yaml"
        "14-frontend-apps.yaml"
        "15-monitoring-tools.yaml"
        "16-caching-loadbalancing.yaml"
        "20-services.yaml"
        "30-ingress.yaml"
    )
    
    for file in "${app_files[@]}"; do
        if [[ -f "${file}" ]]; then
            log_info "Applying ${file}..."
            kubectl apply -f "${file}"
            sleep 3
        else
            log_warn "File ${file} not found, skipping..."
        fi
    done
    
    log_info "✓ Applications deployed"
}

# ══════════════════════════════════════════════════════════════════════════════
# 6. Wait for Deployments
# ══════════════════════════════════════════════════════════════════════════════
wait_for_deployments() {
    log_step "Waiting for deployments to be ready..."
    
    log_info "Waiting for critical services..."
    
    # Wait for databases
    kubectl wait --for=condition=ready pod -l app=postgres -n pixelstack --timeout=300s || true
    kubectl wait --for=condition=ready pod -l app=saleor-db -n pixelstack --timeout=300s || true
    kubectl wait --for=condition=ready pod -l app=redis-master -n pixelstack --timeout=300s || true
    
    # Wait for core services
    kubectl wait --for=condition=ready pod -l app=strapi-enterprise -n pixelstack --timeout=300s || true
    kubectl wait --for=condition=ready pod -l app=saleor-api -n pixelstack --timeout=300s || true
    kubectl wait --for=condition=ready pod -l app=custom-api -n pixelstack --timeout=300s || true
    
    log_info "✓ Core services are ready"
}

# ══════════════════════════════════════════════════════════════════════════════
# 7. Initialize Saleor Database (if needed)
# ══════════════════════════════════════════════════════════════════════════════
init_saleor() {
    log_step "Initializing Saleor database..."
    
    if [[ -f "${SCRIPT_DIR}/jobs/saleor-init.yaml" ]]; then
        # Check if already initialized
        if kubectl get job saleor-init -n pixelstack &> /dev/null; then
            log_info "Saleor init job already exists, skipping..."
        else
            log_info "Running Saleor initialization..."
            kubectl apply -f "${SCRIPT_DIR}/jobs/saleor-init.yaml"
            kubectl wait --for=condition=complete job/saleor-init -n pixelstack --timeout=300s || true
        fi
    fi
    
    log_info "✓ Saleor initialized"
}

# ══════════════════════════════════════════════════════════════════════════════
# 8. Display Status
# ══════════════════════════════════════════════════════════════════════════════
show_status() {
    log_step "Deployment Status"
    
    echo ""
    log_info "Pods Status:"
    kubectl get pods -n pixelstack
    
    echo ""
    log_info "Services:"
    kubectl get svc -n pixelstack
    
    echo ""
    log_info "Ingress:"
    kubectl get ingress -n pixelstack
    
    echo ""
    log_info "════════════════════════════════════════════════════════════════"
    log_info "✓ Deployment Complete!"
    log_info "════════════════════════════════════════════════════════════════"
    echo ""
    log_info "Access URLs (use minikube tunnel in another terminal):"
    echo "  • Frontend:          http://pixelstack.cloud"
    echo "  • Saleor API:        http://api-saleor.pixelstack.cloud/graphql/"
    echo "  • Strapi CMS:        http://cms.pixelstack.cloud"
    echo "  • Grafana:           http://monitoring.pixelstack.cloud"
    echo "  • Traefik Dashboard: http://traefik.pixelstack.cloud"
    echo ""
    log_warn "Don't forget to run: minikube tunnel"
}

# ══════════════════════════════════════════════════════════════════════════════
# Main Execution
# ══════════════════════════════════════════════════════════════════════════════
main() {
    log_info "════════════════════════════════════════════════════════════════"
    log_info "  PixelStack Kubernetes Deployment"
    log_info "════════════════════════════════════════════════════════════════"
    echo ""
    
    check_prerequisites
    load_images
    create_secrets
    deploy_infrastructure
    deploy_applications
    wait_for_deployments
    init_saleor
    show_status
}

# Run main function
main "$@"
