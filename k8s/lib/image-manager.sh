#!/bin/bash
# PixelStack Image Manager - Enterprise Image Validation & Building System
# This module is responsible for validating and auto-building Docker images

set -e

# Colors for output (only define if not already set)
if [[ -z "${RED:-}" ]]; then
    readonly RED='\033[0;31m'
    readonly GREEN='\033[0;32m'
    readonly YELLOW='\033[1;33m'
    readonly BLUE='\033[0;34m'
    readonly MAGENTA='\033[0;35m'
    readonly CYAN='\033[0;36m'
    readonly NC='\033[0m'
fi

# Paths
if [[ -z "${PROJECT_ROOT:-}" ]]; then
    readonly PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../" && pwd)"
fi
if [[ -z "${DOCKER_COMPOSE_FILE:-}" ]]; then
    readonly DOCKER_COMPOSE_FILE="${PROJECT_ROOT}/docker-compose.yml"
fi
if [[ -z "${K8S_DIR:-}" ]]; then
    readonly K8S_DIR="${PROJECT_ROOT}/k8s"
fi
readonly IMAGE_CACHE_FILE="${K8S_DIR}/.image-cache.json"
readonly BUILD_LOG_DIR="${K8S_DIR}/logs/builds"

# Settings
readonly MAX_PARALLEL_BUILDS=3
readonly BUILD_TIMEOUT=900  # 15 minutes
readonly REGISTRY_DEFAULT="localhost:5000"

# Create log directory
mkdir -p "${BUILD_LOG_DIR}"

# ══════════════════════════════════════════════════════════════════════════════
# Logging Functions
# ══════════════════════════════════════════════════════════════════════════════

log_info() {
    echo -e "${GREEN}[INFO]${NC} $1" >&2
}

log_warn() {
    echo -e "${YELLOW}[WARN]${NC} $1" >&2
}

log_error() {
    echo -e "${RED}[ERROR]${NC} $1" >&2
}

log_step() {
    echo -e "${CYAN}[STEP]${NC} $1" >&2
}

log_success() {
    echo -e "${GREEN}[✓]${NC} $1" >&2
}

log_debug() {
    if [[ "${DEBUG:-false}" == "true" ]]; then
        echo -e "${MAGENTA}[DEBUG]${NC} $1" >&2
    fi
}

# ══════════════════════════════════════════════════════════════════════════════
# Extract Services from docker-compose.yml
# ══════════════════════════════════════════════════════════════════════════════

run_compose() {
    if docker compose version &>/dev/null; then
        docker compose -f "${DOCKER_COMPOSE_FILE}" "$@"
    elif command -v docker-compose &>/dev/null; then
        docker-compose -f "${DOCKER_COMPOSE_FILE}" "$@"
    else
        log_error "Neither 'docker compose' nor 'docker-compose' is available"
        return 1
    fi
}

extract_services_from_compose() {
    log_step "Extracting services from docker-compose.yml..."
    
    if [[ ! -f "${DOCKER_COMPOSE_FILE}" ]]; then
        log_error "docker-compose.yml file not found: ${DOCKER_COMPOSE_FILE}"
        return 1
    fi

    # Extract services that have build
    local services=$(run_compose config --services 2>/dev/null)
    
    if [[ -z "${services}" ]]; then
        log_error "Could not extract services from docker-compose"
        return 1
    fi
    
    echo "${services}"
}

# ══════════════════════════════════════════════════════════════════════════════
# Get Image Information for a Service
# ══════════════════════════════════════════════════════════════════════════════

get_service_image_info() {
    local service_name="$1"
    
    # Extract image and build information from docker-compose
    local image_name=$(run_compose config | \
        awk -v service="${service_name}:" '
            $0 ~ "^  " service {found=1} 
            found && /^  [a-zA-Z]/ && !/^  '"${service_name}"':/ {found=0}
            found && /^    image:/ {print $2; exit}
        ')
    
    local build_context=$(run_compose config | \
        awk -v service="${service_name}:" '
            $0 ~ "^  " service {found=1} 
            found && /^  [a-zA-Z]/ && !/^  '"${service_name}"':/ {found=0}
            found && /^    build:/ {
                if (NF >= 2) {print $2; exit}
                in_build=1; next
            }
            in_build && /^    [a-zA-Z]/ {exit}
            in_build && /context:/ {print $2; exit}
        ')
    
    local dockerfile=$(run_compose config | \
        awk -v service="${service_name}:" '
            $0 ~ "^  " service {found=1} 
            found && /^  [a-zA-Z]/ && !/^  '"${service_name}"':/ {found=0}
            found && /dockerfile:/ {print $2; exit}
        ')
    
    # If dockerfile not specified, use default Dockerfile
    [[ -z "${dockerfile}" ]] && dockerfile="Dockerfile"
    
    # If image not specified, use service name as image
    [[ -z "${image_name}" ]] && image_name="pixelstack-${service_name}:latest"
    
    # JSON-like output
    cat <<EOF
{
    "service": "${service_name}",
    "image": "${image_name}",
    "build_context": "${build_context}",
    "dockerfile": "${dockerfile}",
    "needs_build": $([ -n "${build_context}" ] && echo "true" || echo "false")
}
EOF
}

# ══════════════════════════════════════════════════════════════════════════════
# Check Image Existence
# ══════════════════════════════════════════════════════════════════════════════

check_image_exists() {
    local image_name="$1"
    local check_registry="${2:-false}"
    
    log_debug "Checking image existence: ${image_name}"
    
    # Check locally
    if docker image inspect "${image_name}" &>/dev/null; then
        log_debug "Image found in local Docker"
        return 0
    fi
    
    # Check in registry (if enabled)
    if [[ "${check_registry}" == "true" ]]; then
        # Check with docker manifest (for remote registries)
        if docker manifest inspect "${image_name}" &>/dev/null; then
            log_debug "Image found in registry"
            return 0
        fi
    fi
    
    log_debug "Image not found"
    return 1
}

# ══════════════════════════════════════════════════════════════════════════════
# Build Image with Multi-stage Strategy and Caching
# ══════════════════════════════════════════════════════════════════════════════

build_image() {
    local service_name="$1"
    local image_name="$2"
    local build_context="$3"
    local dockerfile="$4"
    local force_build="${5:-false}"
    
    log_step "Building image for service: ${service_name}"
    
    # Full context and dockerfile paths
    local full_context="${PROJECT_ROOT}/${build_context}"
    local full_dockerfile="${full_context}/${dockerfile}"
    
    # Check file existence
    if [[ ! -d "${full_context}" ]]; then
        log_error "Build context not found: ${full_context}"
        return 1
    fi
    
    if [[ ! -f "${full_dockerfile}" ]]; then
        log_error "Dockerfile not found: ${full_dockerfile}"
        return 1
    fi
    
    # Check if rebuild is needed
    if [[ "${force_build}" != "true" ]] && check_image_exists "${image_name}"; then
        log_info "Image ${image_name} already exists (skip)"
        return 0
    fi
    
    # Build settings
    local build_args=(
        --file "${full_dockerfile}"
        --tag "${image_name}"
        --build-arg BUILDKIT_INLINE_CACHE=1
        --label "com.pixelstack.service=${service_name}"
        --label "com.pixelstack.build-date=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
        --label "com.pixelstack.version=1.0.0"
    )
    
    # Use BuildKit for optimization
    export DOCKER_BUILDKIT=1
    export COMPOSE_DOCKER_CLI_BUILD=1
    
    # Log file
    local log_file="${BUILD_LOG_DIR}/${service_name}-$(date +%Y%m%d-%H%M%S).log"
    
    log_info "Building ${image_name}..."
    log_info "Log: ${log_file}"
    
    # Build with timeout
    if timeout "${BUILD_TIMEOUT}" docker build "${build_args[@]}" "${full_context}" \
        > "${log_file}" 2>&1; then
        log_success "Build ${image_name} successful ✓"
        
        # Display image size
        local image_size=$(docker image inspect "${image_name}" --format='{{.Size}}' | \
            awk '{printf "%.2f MB", $1/1024/1024}')
        log_info "Image size: ${image_size}"
        
        return 0
    else
        log_error "Build ${image_name} failed ✗"
        log_error "Error log at: ${log_file}"
        tail -n 20 "${log_file}" >&2
        return 1
    fi
}

# ══════════════════════════════════════════════════════════════════════════════
# Parallel Image Building with Resource Management
# ══════════════════════════════════════════════════════════════════════════════

build_images_parallel() {
    local services=("$@")
    local failed_builds=()
    local success_count=0
    local total_count=${#services[@]}
    
    log_step "Starting parallel build of ${total_count} services..."
    
    # Array to store build process PIDs
    local pids=()
    local current_building=0
    
    for service in "${services[@]}"; do
        # Get service information
        local info=$(get_service_image_info "${service}")
        local image=$(echo "${info}" | grep '"image"' | cut -d'"' -f4)
        local build_context=$(echo "${info}" | grep '"build_context"' | cut -d'"' -f4)
        local dockerfile=$(echo "${info}" | grep '"dockerfile"' | cut -d'"' -f4)
        local needs_build=$(echo "${info}" | grep '"needs_build"' | cut -d':' -f2 | tr -d ' ,')
        
        # If build not needed, skip
        if [[ "${needs_build}" != "true" ]] || [[ -z "${build_context}" ]]; then
            log_info "Service ${service} does not need build (uses ready image)"
            ((++success_count))
            continue
        fi
        
        # Wait until concurrent builds are less than MAX
        while [[ ${current_building} -ge ${MAX_PARALLEL_BUILDS} ]]; do
            local active_pids=()
            # Check process status
            for pid in "${pids[@]}"; do
                if ! kill -0 "${pid}" 2>/dev/null; then
                    local exit_code=0
                    wait "${pid}" || exit_code=$?
                    ((current_building > 0)) && ((current_building--)) || true
                    
                    if [[ ${exit_code} -eq 0 ]]; then
                        ((++success_count))
                    else
                        failed_builds+=("PID:${pid}")
                    fi
                else
                    active_pids+=("${pid}")
                fi
            done
            pids=("${active_pids[@]}")
            if [[ ${current_building} -ge ${MAX_PARALLEL_BUILDS} ]]; then
                sleep 1
            fi
        done
        
        # Start build in background
        (
            build_image "${service}" "${image}" "${build_context}" "${dockerfile}" "false"
        ) &
        
        pids+=($!)
        ((++current_building))
    done
    
    # Wait for all builds to complete
    log_step "Waiting for all builds to complete..."
    for pid in "${pids[@]}"; do
        local exit_code=0
        wait "${pid}" || exit_code=$?
        if [[ ${exit_code} -eq 0 ]]; then
            ((++success_count))
        else
            failed_builds+=("PID:${pid}")
        fi
    done
    
    # Results summary
    echo ""
    log_info "════════════════════════════════════════"
    log_info "Image Build Summary:"
    log_success "Successful: ${success_count}/${total_count}"
    
    if [[ ${#failed_builds[@]} -gt 0 ]]; then
        log_error "Failed: ${#failed_builds[@]}"
        return 1
    fi
    
    log_info "════════════════════════════════════════"
    return 0
}

# ══════════════════════════════════════════════════════════════════════════════
# Tag and Push Images to Registry
# ══════════════════════════════════════════════════════════════════════════════

push_images_to_registry() {
    local registry="${1:-${REGISTRY_DEFAULT}}"
    local services=("${@:2}")
    
    log_step "Pushing images to registry: ${registry}"
    
    for service in "${services[@]}"; do
        local info=$(get_service_image_info "${service}")
        local image=$(echo "${info}" | grep '"image"' | cut -d'"' -f4)
        
        # Tag for registry
        local registry_image="${registry}/$(basename ${image})"
        
        log_info "Tag: ${image} -> ${registry_image}"
        docker tag "${image}" "${registry_image}"
        
        log_info "Push: ${registry_image}"
        if docker push "${registry_image}"; then
            log_success "Push successful: ${registry_image}"
        else
            log_error "Push failed: ${registry_image}"
        fi
    done
}

# ══════════════════════════════════════════════════════════════════════════════
# Load Images in Local Environments (kind, minikube)
# ══════════════════════════════════════════════════════════════════════════════

load_images_to_cluster() {
    local cluster_type="${1:-auto}"  # auto, kind, minikube, k3d
    shift
    local services=("$@")
    
    # Auto-detect cluster type
    if [[ "${cluster_type}" == "auto" ]]; then
        if command -v kind &>/dev/null && kind get clusters &>/dev/null; then
            cluster_type="kind"
        elif command -v minikube &>/dev/null && minikube status &>/dev/null; then
            cluster_type="minikube"
        elif command -v k3d &>/dev/null && k3d cluster list &>/dev/null; then
            cluster_type="k3d"
        else
            log_warn "Cluster type not detected - skip load"
            return 0
        fi
    fi
    
    log_step "Loading images to ${cluster_type} cluster..."
    
    for service in "${services[@]}"; do
        local info=$(get_service_image_info "${service}")
        local image=$(echo "${info}" | grep '"image"' | cut -d'"' -f4)
        
        log_info "Loading ${image} to ${cluster_type}..."
        
        case "${cluster_type}" in
            kind)
                kind load docker-image "${image}"
                ;;
            minikube)
                minikube image load "${image}"
                ;;
            k3d)
                k3d image import "${image}"
                ;;
            *)
                log_warn "Unsupported cluster type: ${cluster_type}"
                return 1
                ;;
        esac
        
        log_success "Loaded: ${image}"
    done
}

# ══════════════════════════════════════════════════════════════════════════════
# Image Cache Management
# ══════════════════════════════════════════════════════════════════════════════

save_image_cache() {
    local service="$1"
    local image="$2"
    local digest="$3"
    
    local cache_entry="{\"service\":\"${service}\",\"image\":\"${image}\",\"digest\":\"${digest}\",\"timestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\"}"
    
    if [[ ! -f "${IMAGE_CACHE_FILE}" ]]; then
        echo "[]" > "${IMAGE_CACHE_FILE}"
    fi
    
    # Append entry to JSON array
    python3 - "${IMAGE_CACHE_FILE}" "${cache_entry}" <<'PYEOF'
import json, sys
path, entry = sys.argv[1], json.loads(sys.argv[2])
try:
    data = json.load(open(path))
    if not isinstance(data, list):
        data = []
except Exception:
    data = []
data.append(entry)
json.dump(data, open(path, "w"), indent=2)
PYEOF
}

# ══════════════════════════════════════════════════════════════════════════════
# Main Function: Auto Validate and Build
# ══════════════════════════════════════════════════════════════════════════════

validate_and_build_images() {
    local mode="${1:-check}"  # check, build, force-build
    local target_services=("${@:2}")
    
    log_info "════════════════════════════════════════"
    log_info "PixelStack Image Manager v1.0"
    log_info "Mode: ${mode}"
    log_info "════════════════════════════════════════"
    
    # If no specific service specified, get all
    if [[ ${#target_services[@]} -eq 0 ]]; then
        mapfile -t target_services < <(extract_services_from_compose)
    fi
    
    local services_to_build=()
    local missing_images=()
    
    # Check status of each service
    for service in "${target_services[@]}"; do
        local info=$(get_service_image_info "${service}")
        local image=$(echo "${info}" | grep '"image"' | cut -d'"' -f4)
        local needs_build=$(echo "${info}" | grep '"needs_build"' | cut -d':' -f2 | tr -d ' ,')
        
        log_info "Service: ${service}"
        log_info "  Image: ${image}"
        
        if check_image_exists "${image}"; then
            log_success "  ✓ Image exists"
            
            # In force-build mode, always rebuild
            if [[ "${mode}" == "force-build" ]] && [[ "${needs_build}" == "true" ]]; then
                services_to_build+=("${service}")
            fi
        else
            log_warn "  ✗ Image does not exist"
            missing_images+=("${image}")
            
            if [[ "${needs_build}" == "true" ]]; then
                services_to_build+=("${service}")
            else
                log_error "  Image cannot be built (from external registry)"
            fi
        fi
        echo ""
    done
    
    # Summary
    log_info "════════════════════════════════════════"
    log_info "Total services: ${#target_services[@]}"
    log_info "Existing images: $((${#target_services[@]} - ${#missing_images[@]}))"
    log_info "Missing images: ${#missing_images[@]}"
    log_info "Need to build: ${#services_to_build[@]}"
    log_info "════════════════════════════════════════"
    
    # In check mode, just report
    if [[ "${mode}" == "check" ]]; then
        if [[ ${#missing_images[@]} -gt 0 ]]; then
            log_error "Some images are missing!"
            log_info "For auto build: $0 build"
            return 1
        else
            log_success "All images are available ✓"
            return 0
        fi
    fi
    
    # In build or force-build mode, start building
    if [[ ${#services_to_build[@]} -gt 0 ]]; then
        log_step "Starting build of ${#services_to_build[@]} services..."
        build_images_parallel "${services_to_build[@]}"
        return $?
    else
        log_success "All required images are available ✓"
        return 0
    fi
}

# ══════════════════════════════════════════════════════════════════════════════
# Export Functions for Use in Other Scripts
# ══════════════════════════════════════════════════════════════════════════════

# If this file is executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    validate_and_build_images "$@"
fi
