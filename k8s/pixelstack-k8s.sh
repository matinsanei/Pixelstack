#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════════
# PixelStack Kubernetes Enterprise Deployment CLI
# Version: 2.0.0
# Author: PixelStack Team
# Description: Advanced Kubernetes deployment system with Enterprise features
# ═══════════════════════════════════════════════════════════════════════════════

set -e
set -o pipefail

# ══════════════════════════════════════════════════════════════════════════════
# Global Settings and Variables
# ══════════════════════════════════════════════════════════════════════════════

readonly VERSION="2.0.0"
readonly SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
readonly PROJECT_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
readonly K8S_DIR="${SCRIPT_DIR}"
readonly LIB_DIR="${K8S_DIR}/lib"
readonly LOG_DIR="${K8S_DIR}/logs"
readonly BACKUP_DIR="${K8S_DIR}/backups"
readonly STATE_FILE="${K8S_DIR}/.deployment-state.json"

# Colors
readonly RED='\033[0;31m'
readonly GREEN='\033[0;32m'
readonly YELLOW='\033[1;33m'
readonly BLUE='\033[0;34m'
readonly MAGENTA='\033[0;35m'
readonly CYAN='\033[0;36m'
readonly WHITE='\033[1;37m'
readonly NC='\033[0m'

# Default Settings
NAMESPACE="${NAMESPACE:-pixelstack}"
ENVIRONMENT="${ENVIRONMENT:-production}"
DRY_RUN="${DRY_RUN:-false}"
VERBOSE="${VERBOSE:-false}"
SKIP_VALIDATION="${SKIP_VALIDATION:-false}"
AUTO_BUILD_IMAGES="${AUTO_BUILD_IMAGES:-true}"
REGISTRY="${REGISTRY:-}"
CLUSTER_TYPE="${CLUSTER_TYPE:-auto}"

# Create required directories
mkdir -p "${LOG_DIR}" "${BACKUP_DIR}" "${LIB_DIR}"

# ══════════════════════════════════════════════════════════════════════════════
# Advanced Logging Functions
# ══════════════════════════════════════════════════════════════════════════════

log_header() {
    echo -e "${WHITE}═══════════════════════════════════════════════════════════${NC}"
    echo -e "${WHITE}$1${NC}"
    echo -e "${WHITE}═══════════════════════════════════════════════════════════${NC}"
}

log_info() {
    echo -e "${GREEN}[INFO]${NC} $(date '+%H:%M:%S') | $1"
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $(date '+%H:%M:%S') | $1"
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $(date '+%H:%M:%S') | $1" >&2
}

log_step() {
    echo -e "${CYAN}[STEP]${NC} $(date '+%H:%M:%S') | $1"
}

log_success() {
    echo -e "${GREEN}[✓]${NC} $(date '+%H:%M:%S') | $1"
}

log_debug() {
    if [[ "${VERBOSE}" == "true" ]]; then
        echo -e "${MAGENTA}[DEBUG]${NC} $(date '+%H:%M:%S') | $1"
    fi
}

progress_bar() {
    local current=$1
    local total=$2
    local width=50
    local percentage=$((current * 100 / total))
    local completed=$((width * current / total))
    
    printf "\r${CYAN}[Progress]${NC} ["
    printf "%${completed}s" | tr ' ' '█'
    printf "%$((width - completed))s" | tr ' ' '░'
    printf "] %3d%%" ${percentage}
}

spinner() {
    local pid=$1
    local message=$2
    local spin='⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏'
    local i=0
    
    while kill -0 $pid 2>/dev/null; do
        i=$(( (i+1) %10 ))
        printf "\r${CYAN}[${spin:$i:1}]${NC} ${message}"
        sleep 0.1
    done
    printf "\r"
}

# ══════════════════════════════════════════════════════════════════════════════
# Checking Prerequisites
# ══════════════════════════════════════════════════════════════════════════════

check_prerequisites() {
    log_header "Checking Prerequisites"
    
    local missing_tools=()
    local warnings=()
    
    # Required tools
    local required_tools=("kubectl" "docker" "docker-compose")
    for tool in "${required_tools[@]}"; do
        if command -v "${tool}" &>/dev/null; then
            local version=$(${tool} version --short 2>/dev/null | head -n1 || echo "unknown")
            log_success "${tool} is installed (${version})"
        else
            log_error "${tool} is not installed"
            missing_tools+=("${tool}")
        fi
    done
    
    # Optional tools
    local optional_tools=("helm" "jq" "yq" "kind" "minikube")
    for tool in "${optional_tools[@]}"; do
        if command -v "${tool}" &>/dev/null; then
            log_info "${tool} is available ✓"
        else
            log_warn "${tool} is not installed (optional)"
            warnings+=("${tool}")
        fi
    done
    
    # Check cluster connection
    log_step "Checking connection to Kubernetes cluster..."
    if kubectl cluster-info &>/dev/null; then
        local context=$(kubectl config current-context)
        local server=$(kubectl cluster-info | grep 'control plane' | awk '{print $NF}')
        log_success "Connected to context: ${context}"
        log_info "Server: ${server}"
    else
        log_error "Connection to Kubernetes cluster is not established"
        missing_tools+=("kubernetes-cluster-connection")
    fi
    
    # Check Docker access
    log_step "Checking Docker daemon access..."
    if docker ps &>/dev/null; then
        log_success "Connection to Docker daemon is established"
    else
        log_error "Access to Docker daemon is not available"
        missing_tools+=("docker-daemon-access")
    fi
    
    # Final result
    if [[ ${#missing_tools[@]} -gt 0 ]]; then
        log_error "The following prerequisites were not found:"
        for tool in "${missing_tools[@]}"; do
            echo "  - ${tool}"
        done
        return 1
    fi
    
    if [[ ${#warnings[@]} -gt 0 ]]; then
        log_warn "Some optional tools are not available (limited functionality)"
    fi
    
    log_success "All prerequisites are met ✓"
    return 0
}

# ══════════════════════════════════════════════════════════════════════════════
# Docker Image Management
# ══════════════════════════════════════════════════════════════════════════════

source_image_manager() {
    if [[ -f "${LIB_DIR}/image-manager.sh" ]]; then
        source "${LIB_DIR}/image-manager.sh"
        log_debug "Image manager loaded"
    else
        log_error "Image manager not found: ${LIB_DIR}/image-manager.sh"
        return 1
    fi
}

validate_images() {
    log_header "Validating Docker Images"
    
    source_image_manager
    
    if [[ "${SKIP_VALIDATION}" == "true" ]]; then
        log_warn "Image validation skipped"
        return 0
    fi
    
    # Check and auto-build images
    if [[ "${AUTO_BUILD_IMAGES}" == "true" ]]; then
        log_info "Auto-build mode is enabled"
        validate_and_build_images "build"
    else
        validate_and_build_images "check"
    fi
    
    return $?
}

load_images_to_k8s() {
    log_header "Transferring Images to Kubernetes"
    
    source_image_manager
    
    # Detect cluster type
    log_step "Detecting cluster type..."
    
    local services=($(extract_services_from_compose))
    
    if [[ "${CLUSTER_TYPE}" == "registry" ]]; then
        log_info "Using Registry: ${REGISTRY}"
        push_images_to_registry "${REGISTRY}" "${services[@]}"
    else
        log_info "Using direct load (${CLUSTER_TYPE})"
        load_images_to_cluster "${CLUSTER_TYPE}" "${services[@]}"
    fi
    
    return $?
}

# ══════════════════════════════════════════════════════════════════════════════
# Managing Secrets and ConfigMaps
# ══════════════════════════════════════════════════════════════════════════════

generate_secrets() {
    log_header "Managing Secrets"
    
    local env_file="${PROJECT_ROOT}/.env"
    
    if [[ ! -f "${env_file}" ]]; then
        log_warn ".env file not found, using default values"
        return 0
    fi
    
    log_step "Checking existing Secrets..."
    
    if kubectl get secret pixelstack-secrets -n "${NAMESPACE}" &>/dev/null; then
        log_info "Secret exists"
        
        if [[ "${DRY_RUN}" != "true" ]]; then
            read -p "Do you want to recreate the Secret? (y/N): " -n 1 -r
            echo
            if [[ ! $REPLY =~ ^[Yy]$ ]]; then
                log_info "Using existing Secret"
                return 0
            fi
        fi
    fi
    
    log_step "Creating Secret from .env file..."
    
    if [[ "${DRY_RUN}" == "true" ]]; then
        log_info "[DRY-RUN] Secret will not be created"
        return 0
    fi
    
    # Delete old Secret (if exists)
    kubectl delete secret pixelstack-secrets -n "${NAMESPACE}" --ignore-not-found=true
    
    # Create new Secret
    kubectl create secret generic pixelstack-secrets \
        --from-env-file="${env_file}" \
        -n "${NAMESPACE}"
    
    log_success "Secret created successfully"
}

# ══════════════════════════════════════════════════════════════════════════════
# Phased Deployment with Health Check
# ══════════════════════════════════════════════════════════════════════════════

apply_manifest() {
    local manifest_file="$1"
    local wait_for_ready="${2:-true}"
    
    if [[ ! -f "${manifest_file}" ]]; then
        log_error "Manifest file not found: ${manifest_file}"
        return 1
    fi
    
    local filename=$(basename "${manifest_file}")
    log_step "Applying ${filename}..."
    
    if [[ "${DRY_RUN}" == "true" ]]; then
        log_info "[DRY-RUN] ${filename}"
        kubectl apply -f "${manifest_file}" --dry-run=client
        return 0
    fi
    
    kubectl apply -f "${manifest_file}" -n "${NAMESPACE}"
    
    if [[ "${wait_for_ready}" == "true" ]]; then
        wait_for_resources "${manifest_file}"
    fi
    
    return 0
}

wait_for_resources() {
    local manifest_file="$1"
    local timeout=300
    
    log_step "Waiting for resources to be ready..."
    
    # Extract resource types from manifest
    local resource_types=$(kubectl apply -f "${manifest_file}" --dry-run=client -o json | \
        jq -r '.kind' 2>/dev/null || echo "")
    
    case "${resource_types}" in
        "Deployment"|"StatefulSet"|"DaemonSet")
            kubectl rollout status -f "${manifest_file}" -n "${NAMESPACE}" --timeout="${timeout}s" || {
                log_warn "Timeout waiting for rollout"
                return 1
            }
            ;;
        "Pod")
            kubectl wait --for=condition=ready -f "${manifest_file}" -n "${NAMESPACE}" --timeout="${timeout}s" || {
                log_warn "Timeout waiting for Pod"
                return 1
            }
            ;;
        *)
            log_debug "Resource type does not require wait: ${resource_types}"
            sleep 2
            ;;
    esac
    
    return 0
}

# ══════════════════════════════════════════════════════════════════════════════
# Full Deployment with Various Stages
# ══════════════════════════════════════════════════════════════════════════════

deploy_full() {
    log_header "Starting Full PixelStack Deployment"
    log_info "Environment: ${ENVIRONMENT}"
    log_info "Namespace: ${NAMESPACE}"
    log_info "Dry Run: ${DRY_RUN}"
    
    # Save state before starting
    save_deployment_state "started"
    
    # Deployment stages
    local steps=(
        "00-namespace.yaml:true"
        "01-secrets.yaml:false"
        "02-configmap.yaml:false"
        "04-app-configs.yaml:false"
        "03-storage.yaml:true"
        "10-postgres.yaml:true"
        "11-redis.yaml:true"
        "12-infrastructure.yaml:true"
        "13-backend-apps.yaml:true"
        "14-frontend-apps.yaml:true"
        "20-services.yaml:false"
        "30-ingress.yaml:false"
        "40-autoscaling.yaml:false"
    )
    
    local total_steps=${#steps[@]}
    local current_step=0
    
    for step_info in "${steps[@]}"; do
        ((current_step++))
        
        IFS=':' read -r manifest wait_flag <<< "${step_info}"
        
        progress_bar ${current_step} ${total_steps}
        echo ""
        
        if ! apply_manifest "${K8S_DIR}/${manifest}" "${wait_flag}"; then
            log_error "Error applying ${manifest}"
            save_deployment_state "failed" "${manifest}"
            return 1
        fi
        
        sleep 2
    done
    
    echo ""
    log_success "Full deployment completed successfully ✓"
    save_deployment_state "completed"
    
    # Show summary
    show_deployment_summary
}

# ══════════════════════════════════════════════════════════════════════════════
# Rollback to Previous Version
# ══════════════════════════════════════════════════════════════════════════════

rollback_deployment() {
    local resource_type="${1:-deployment}"
    local resource_name="${2:-all}"
    
    log_header "Rollback Deployment"
    
    if [[ "${resource_name}" == "all" ]]; then
        log_step "Rolling back all Deployments..."
        kubectl rollout undo deployments --all -n "${NAMESPACE}"
    else
        log_step "Rolling back ${resource_type}/${resource_name}..."
        kubectl rollout undo "${resource_type}/${resource_name}" -n "${NAMESPACE}"
    fi
    
    log_success "Rollback completed"
}

# ══════════════════════════════════════════════════════════════════════════════
# Monitoring and Health Check
# ══════════════════════════════════════════════════════════════════════════════

health_check() {
    log_header "Health Check"
    
    local unhealthy_pods=0
    
    # Check Pods
    log_step "Checking Pod status..."
    local pods=$(kubectl get pods -n "${NAMESPACE}" -o json)
    local total_pods=$(echo "${pods}" | jq '.items | length')
    local running_pods=$(echo "${pods}" | jq '[.items[] | select(.status.phase=="Running")] | length')
    
    echo "  Total Pods: ${total_pods}"
    echo "  Running: ${running_pods}"
    echo "  Not Running: $((total_pods - running_pods))"
    
    # List unhealthy Pods
    local unhealthy=$(kubectl get pods -n "${NAMESPACE}" --field-selector=status.phase!=Running -o json | \
        jq -r '.items[] | "\(.metadata.name) - \(.status.phase)"')
    
    if [[ -n "${unhealthy}" ]]; then
        log_warn "Unhealthy Pods:"
        echo "${unhealthy}"
        unhealthy_pods=$((total_pods - running_pods))
    else
        log_success "All Pods are healthy ✓"
    fi
    
    # Check Services
    log_step "Checking Services..."
    kubectl get svc -n "${NAMESPACE}"
    
    # Check Ingress
    log_step "Checking Ingress..."
    kubectl get ingress -n "${NAMESPACE}"
    
    return ${unhealthy_pods}
}

show_logs() {
    local pod_name="${1:-}"
    local follow="${2:-false}"
    
    if [[ -z "${pod_name}" ]]; then
        log_error "Pod name not specified"
        echo "Usage: $0 logs <pod-name> [follow]"
        return 1
    fi
    
    if [[ "${follow}" == "true" ]]; then
        kubectl logs -f "${pod_name}" -n "${NAMESPACE}"
    else
        kubectl logs "${pod_name}" -n "${NAMESPACE}" --tail=100
    fi
}

# ══════════════════════════════════════════════════════════════════════════════
# State Management
# ══════════════════════════════════════════════════════════════════════════════

save_deployment_state() {
    local state="$1"
    local details="${2:-}"
    
    local state_data="{
        \"state\": \"${state}\",
        \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",
        \"namespace\": \"${NAMESPACE}\",
        \"environment\": \"${ENVIRONMENT}\",
        \"details\": \"${details}\"
    }"
    
    echo "${state_data}" > "${STATE_FILE}"
    log_debug "State saved: ${state}"
}

load_deployment_state() {
    if [[ -f "${STATE_FILE}" ]]; then
        cat "${STATE_FILE}"
    else
        echo "{}"
    fi
}

# ══════════════════════════════════════════════════════════════════════════════
# Deployment Summary
# ══════════════════════════════════════════════════════════════════════════════

show_deployment_summary() {
    log_header "Deployment Summary"
    
    # Resource counts
    echo "📊 Resources:"
    echo "  • Deployments: $(kubectl get deployments -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)"
    echo "  • StatefulSets: $(kubectl get statefulsets -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)"
    echo "  • Services: $(kubectl get services -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)"
    echo "  • Pods: $(kubectl get pods -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)"
    echo "  • ConfigMaps: $(kubectl get configmaps -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)"
    echo "  • Secrets: $(kubectl get secrets -n "${NAMESPACE}" --no-headers 2>/dev/null | wc -l)"
    
    echo ""
    echo "🌐 Access:"
    echo "  • Dashboard: kubectl port-forward -n ${NAMESPACE} svc/grafana 3000:3000"
    echo "  • API: kubectl port-forward -n ${NAMESPACE} svc/custom-api 3000:3000"
    echo "  • Frontend: kubectl port-forward -n ${NAMESPACE} svc/web-frontend 3000:3000"
    
    echo ""
    echo "📝 Useful Commands:"
    echo "  • View Pods: kubectl get pods -n ${NAMESPACE}"
    echo "  • View logs: kubectl logs -f <pod-name> -n ${NAMESPACE}"
    echo "  • Shell: kubectl exec -it <pod-name> -n ${NAMESPACE} -- /bin/sh"
}

# ══════════════════════════════════════════════════════════════════════════════
# Cleanup
# ══════════════════════════════════════════════════════════════════════════════

cleanup() {
    log_header "Cleaning up Resources"
    
    log_warn "This operation will delete all PixelStack resources!"
    read -p "Are you sure? (yes/no): " -r
    
    if [[ $REPLY != "yes" ]]; then
        log_info "Operation cancelled"
        return 0
    fi
    
    log_step "Deleting resources..."
    kubectl delete namespace "${NAMESPACE}" --ignore-not-found=true
    
    log_success "Cleanup completed"
}

# ══════════════════════════════════════════════════════════════════════════════
# Show Help
# ══════════════════════════════════════════════════════════════════════════════

show_help() {
    cat <<EOF
${WHITE}PixelStack Kubernetes CLI v${VERSION}${NC}

${CYAN}Usage:${NC}
    $0 [command] [options]

${CYAN}Commands:${NC}
    ${GREEN}deploy${NC}          Full platform deployment
    ${GREEN}validate${NC}        Validate images and auto-build
    ${GREEN}health${NC}          Check cluster health
    ${GREEN}status${NC}          Show current status
    ${GREEN}logs${NC}            Show Pod logs
    ${GREEN}rollback${NC}        Rollback to previous version
    ${GREEN}cleanup${NC}         Delete all resources
    ${GREEN}shell${NC}           Execute shell in Pod
    ${GREEN}check${NC}           Check prerequisites

${CYAN}Environment Variables:${NC}
    ${YELLOW}NAMESPACE${NC}           Target namespace (default: pixelstack)
    ${YELLOW}ENVIRONMENT${NC}         Runtime environment (dev/staging/production)
    ${YELLOW}DRY_RUN${NC}             Dry run without changes (true/false)
    ${YELLOW}AUTO_BUILD_IMAGES${NC}   Auto-build images (true/false)
    ${YELLOW}REGISTRY${NC}            Docker Registry address
    ${YELLOW}VERBOSE${NC}             Show detailed logs (true/false)

${CYAN}Examples:${NC}
    # Full deployment with auto-build images
    $0 deploy

    # Only validate images without building
    AUTO_BUILD_IMAGES=false $0 validate

    # Deploy in development environment
    ENVIRONMENT=dev DRY_RUN=true $0 deploy

    # View logs of a Pod
    $0 logs web-frontend-xxx

${CYAN}Full Documentation:${NC}
    https://github.com/pixelstack/docs

EOF
}

# ══════════════════════════════════════════════════════════════════════════════
# Main Function
# ══════════════════════════════════════════════════════════════════════════════

main() {
    local command="${1:-}"
    
    case "${command}" in
        check|prerequisites)
            check_prerequisites
            ;;
        validate|images)
            check_prerequisites || exit 1
            validate_images
            ;;
        deploy|install)
            check_prerequisites || exit 1
            validate_images || exit 1
            load_images_to_k8s || exit 1
            generate_secrets || exit 1
            deploy_full
            ;;
        upgrade|update)
            check_prerequisites || exit 1
            validate_images || exit 1
            deploy_full
            ;;
        rollback)
            rollback_deployment "${2:-deployment}" "${3:-all}"
            ;;
        health|healthcheck)
            health_check
            ;;
        status)
            health_check
            show_deployment_summary
            ;;
        logs)
            show_logs "${2:-}" "${3:-false}"
            ;;
        shell|exec)
            if [[ -z "${2:-}" ]]; then
                log_error "Pod name not specified"
                exit 1
            fi
            kubectl exec -it "${2}" -n "${NAMESPACE}" -- /bin/sh
            ;;
        cleanup|delete|destroy)
            cleanup
            ;;
        help|--help|-h)
            show_help
            ;;
        version|--version|-v)
            echo "PixelStack Kubernetes CLI v${VERSION}"
            ;;
        *)
            log_error "Invalid command: ${command}"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

# Run the program
main "$@"
