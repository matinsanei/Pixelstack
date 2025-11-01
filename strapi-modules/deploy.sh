#!/bin/bash

# ═══════════════════════════════════════════════════════════════════════════════
# 🚀 Deploy Module v2.0 - Traefik-based Architecture
# ═══════════════════════════════════════════════════════════════════════════════
# Changes:
# - Each deployment gets its own docker-compose.yml
# - No more manual editing of main docker-compose.yml
# - Traefik auto-discovers new services via labels
# - Zero-downtime deployment
# ═══════════════════════════════════════════════════════════════════════════════

DEPLOYMENTS_DIR="./strapi-deployments"
TEMPLATE_DIR="./strapi-modules/templates"

# ═══════════════════════════════════════════════════════════════════════════════
# Create Docker Compose File for Deployment
# ═══════════════════════════════════════════════════════════════════════════════

create_deployment_compose() {
    local env="$1"
    local name="$2"
    local port="$3"
    local deploy_dir="$4"
    local domain="${5:-${name}.localhost}"
    local image_tag="${6:-latest}"
    
    color_info "Creating docker-compose.yml for deployment..."
    
    # Get template
    local template_file="${TEMPLATE_DIR}/docker-compose.strapi.yml"
    
    if [ ! -f "$template_file" ]; then
        color_error "Template not found: $template_file"
        return 1
    fi
    
    # Get current timestamp
    local created_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
    
    # Generate docker-compose.yml from template
    cat "$template_file" | \
        sed "s/{{INSTANCE_NAME}}/${name}/g" | \
        sed "s/{{ENVIRONMENT}}/${env}/g" | \
        sed "s/{{PORT}}/${port}/g" | \
        sed "s/{{DOMAIN}}/${domain}/g" | \
        sed "s/{{IMAGE_TAG}}/${image_tag}/g" | \
        sed "s/{{CREATED_AT}}/${created_at}/g" \
        > "${deploy_dir}/docker-compose.yml"
    
    if [ $? -eq 0 ]; then
        color_success "docker-compose.yml created"
        return 0
    else
        color_error "Failed to create docker-compose.yml"
        return 1
    fi
}

# ═══════════════════════════════════════════════════════════════════════════════
# Deploy New Instance
# ═══════════════════════════════════════════════════════════════════════════════

deploy_new_instance() {
    print_section_header "Deploy New Strapi Instance (Traefik Auto-Discovery)"
    
    # ═══════════════════════════════════════════════════════════════════
    # Check if base image exists
    # ═══════════════════════════════════════════════════════════════════
    if ! docker image inspect ignitestack/strapi:latest &> /dev/null; then
        color_error "Strapi base image not found!"
        echo ""
        echo -e "${YELLOW}You need to build the base image first:${NC}"
        echo -e "  ${CYAN}Main Menu → Advanced (23) → Build Strapi Base Image${NC}"
        echo ""
        echo -e "${DIM}Or build manually:${NC}"
        echo -e "  ${CYAN}cd my-cms && docker build -f Dockerfile.base -t ignitestack/strapi:latest .${NC}"
        echo ""
        
        if prompt_confirm "Build image now?"; then
            load_module "advanced"
            build_strapi_image
            
            # Check again
            if ! docker image inspect ignitestack/strapi:latest &> /dev/null; then
                color_error "Image build failed. Cannot continue."
                pause
                return 1
            fi
        else
            pause
            return 1
        fi
    fi
    
    # ═══════════════════════════════════════════════════════════════════
    # Get deployment details
    # ═══════════════════════════════════════════════════════════════════
    echo -e "${CYAN}Enter deployment details:${NC}\n"
    
    # Read environment
    echo -ne "${CYAN}Environment (dev/staging/prod) ${GRAY}[dev]${NC}: " >&2
    read env_input
    local env="${env_input:-dev}"
    
    # Read instance name
    echo -ne "${CYAN}Instance name (e.g., blog, shop)${NC}: " >&2
    read name
    
    if [ -z "$name" ]; then
        color_error "Instance name is required"
        pause
        return 1
    fi
    
    # Validate name
    if ! validate_container_name "$name"; then
        pause
        return 1
    fi
    
    # Read port
    echo -ne "${CYAN}Port (for direct access, optional)${NC}: " >&2
    read port
    
    # Validate port if provided
    if [ -n "$port" ] && ! validate_port "$port"; then
        pause
        return 1
    fi
    
    # Read domain
    echo -ne "${CYAN}Domain (e.g., blog.localhost) ${GRAY}[${name}.localhost]${NC}: " >&2
    read domain_input
    local domain="${domain_input:-${name}.localhost}"
    
    # Database selection
    echo ""
    echo -e "${CYAN}Database type:${NC}"
    echo ""
    echo "  1) SQLite (Recommended - No Setup Required) ${GREEN}[DEFAULT]${NC}"
    echo "  2) PostgreSQL (Advanced - Requires postgres-primary)"
    echo "  3) MySQL (Advanced - Requires MySQL server)"
    echo ""
    
    local db_choice
    read -p "Select database [1-3] (press Enter for SQLite): " db_choice
    db_choice=${db_choice:-1}
    
    local db_type
    case $db_choice in
        1) db_type="sqlite" ;;
        2) db_type="postgres" ;;
        3) db_type="mysql" ;;
        *)
            color_error "Invalid selection. Using SQLite as default."
            db_type="sqlite"
            ;;
    esac
    
    # Confirm
    echo ""
    echo -e "${YELLOW}Deployment Summary:${NC}"
    echo "  Environment: $env"
    echo "  Instance:    $name"
    echo "  Domain:      $domain"
    echo "  Port:        ${port:-auto (via Traefik)}"
    echo "  Database:    $db_type"
    echo ""
    
    if ! prompt_confirm "Proceed with deployment?"; then
        color_info "Deployment cancelled"
        pause
        return 0
    fi
    
    # Create deployment directory
    color_info "Creating deployment..."
    
    local deploy_dir="${DEPLOYMENTS_DIR}/${env}/${name}"
    ensure_directory "$deploy_dir"
    
    # Create necessary directories for runtime
    mkdir -p "${deploy_dir}/.tmp"
    mkdir -p "${deploy_dir}/public/uploads"
    
    color_info "Deployment directories created (minimal - using image)" \
    color_info "Deployment directories created (minimal - using image)"
    
    # Generate secrets
    color_info "Generating secrets..."
    local app_keys=$(openssl rand -base64 32)
    local api_token_salt=$(openssl rand -base64 16)
    local admin_jwt_secret=$(openssl rand -base64 32)
    local transfer_token_salt=$(openssl rand -base64 16)
    local jwt_secret=$(openssl rand -base64 32)
    
    # Create .env file
    cat > "${deploy_dir}/.env" <<EOF
# Server
NODE_ENV=production
HOST=0.0.0.0
PORT=1337

# Strapi Secrets
APP_KEYS=${app_keys}
API_TOKEN_SALT=${api_token_salt}
ADMIN_JWT_SECRET=${admin_jwt_secret}
TRANSFER_TOKEN_SALT=${transfer_token_salt}
JWT_SECRET=${jwt_secret}

# URLs
PUBLIC_URL=http://${domain}
STRAPI_ADMIN_BACKEND_URL=http://${domain}

# Database
DATABASE_CLIENT=${db_type}
EOF
    
    # Configure database
    if [ "$db_type" = "sqlite" ]; then
        cat >> "${deploy_dir}/.env" <<EOF
DATABASE_FILENAME=.tmp/data.db
EOF
        mkdir -p "${deploy_dir}/.tmp"
        color_success "SQLite database configured"
        
    elif [ "$db_type" = "postgres" ]; then
        local db_name="strapi_${env}_${name}"
        local db_user="strapi_user"
        local db_password=$(openssl rand -base64 16)
        
        cat >> "${deploy_dir}/.env" <<EOF
DATABASE_HOST=postgres-primary
DATABASE_PORT=5432
DATABASE_NAME=${db_name}
DATABASE_USERNAME=${db_user}
DATABASE_PASSWORD=${db_password}
DATABASE_SSL=false
EOF
        color_success "PostgreSQL configuration added"
        
    elif [ "$db_type" = "mysql" ]; then
        local db_name="strapi_${env}_${name}"
        local db_user="strapi_user"
        local db_password=$(openssl rand -base64 16)
        
        cat >> "${deploy_dir}/.env" <<EOF
DATABASE_HOST=mysql
DATABASE_PORT=3306
DATABASE_NAME=${db_name}
DATABASE_USERNAME=${db_user}
DATABASE_PASSWORD=${db_password}
DATABASE_SSL=false
EOF
        color_success "MySQL configuration added"
    fi
    
    # Create docker-compose.yml for this deployment
    if ! create_deployment_compose "$env" "$name" "$port" "$deploy_dir" "$domain" "latest"; then
        color_error "Failed to create docker-compose.yml"
        pause
        return 1
    fi
    
    color_success "Deployment created at: $deploy_dir"
    
    # Ask if user wants to start now
    echo ""
    if prompt_confirm "Start the deployment now?"; then
        color_info "Starting Strapi instance..."
        
        # Start with docker compose
        cd "$deploy_dir"
        if docker compose up -d; then
            color_success "Deployment started successfully!"
            echo ""
            echo -e "${GREEN}✓ Access your Strapi:${NC}"
            echo "  ${CYAN}http://${domain}/admin${NC}"
            if [ -n "$port" ]; then
                echo "  ${CYAN}http://localhost:${port}/admin${NC} (direct)"
            fi
            echo ""
            echo -e "${YELLOW}ℹ️  First time setup:${NC}"
            echo "  - Create your admin account in the browser"
            echo "  - Traefik automatically routing to this instance"
            echo ""
        else
            color_error "Failed to start deployment"
            echo ""
            echo "Try manually: cd $deploy_dir && docker compose up -d"
        fi
        cd - > /dev/null
    else
        echo ""
        echo -e "${YELLOW}ℹ️  To start later:${NC}"
        echo "  ${CYAN}cd $deploy_dir && docker compose up -d${NC}"
        echo ""
        echo -e "${GREEN}✓ Access will be:${NC}"
        echo "  ${CYAN}http://${domain}/admin${NC}"
        if [ -n "$port" ]; then
            echo "  ${CYAN}http://localhost:${port}/admin${NC} (direct)"
        fi
    fi
    
    pause
}

# ═══════════════════════════════════════════════════════════════════════════════
# List Deployments
# ═══════════════════════════════════════════════════════════════════════════════

list_deployments() {
    print_section_header "Strapi Deployments"
    
    if [ ! -d "$DEPLOYMENTS_DIR" ]; then
        color_warning "No deployments directory found"
        pause
        return 0
    fi
    
    local count=0
    
    for env_dir in "$DEPLOYMENTS_DIR"/*; do
        if [ -d "$env_dir" ]; then
            local env=$(basename "$env_dir")
            
            for deploy_dir in "$env_dir"/*; do
                if [ -d "$deploy_dir" ]; then
                    local name=$(basename "$deploy_dir")
                    local container_name="strapi-${env}-${name}"
                    
                    ((count++)) || true
                    
                    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
                    echo -e "${WHITE}${count}. ${env}/${name}${NC}"
                    echo -e "   Container: ${YELLOW}${container_name}${NC}"
                    echo -e "   Path: ${DIM}${deploy_dir}${NC}"
                    
                    # Check if container exists and is running
                    if docker ps -q -f name="${container_name}" &> /dev/null; then
                        if docker ps -q -f name="${container_name}" -f status=running &> /dev/null; then
                            echo -e "   Status: ${GREEN}● Running${NC}"
                        else
                            echo -e "   Status: ${YELLOW}● Stopped${NC}"
                        fi
                    else
                        echo -e "   Status: ${DIM}○ Not created${NC}"
                    fi
                    
                    # Check if docker-compose.yml exists
                    if [ -f "${deploy_dir}/docker-compose.yml" ]; then
                        echo -e "   Type: ${GREEN}✓ Traefik-managed${NC}"
                    else
                        echo -e "   Type: ${YELLOW}⚠ Legacy${NC}"
                    fi
                fi
            done
        fi
    done
    
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    
    if [ $count -eq 0 ]; then
        color_info "No deployments found"
    else
        echo -e "\n${GREEN}Total: ${count} deployment(s)${NC}"
    fi
    
    echo ""
    pause
}

# ═══════════════════════════════════════════════════════════════════════════════
# Remove Deployment
# ═══════════════════════════════════════════════════════════════════════════════

remove_deployment() {
    print_section_header "Remove Strapi Deployment"
    
    # Show list first
    list_deployments
    
    # Check if any deployments exist
    local has_deployments=false
    if [ -d "$DEPLOYMENTS_DIR" ]; then
        for env_dir in "$DEPLOYMENTS_DIR"/*; do
            if [ -d "$env_dir" ]; then
                for deploy_dir in "$env_dir"/*; do
                    if [ -d "$deploy_dir" ]; then
                        has_deployments=true
                        break 2
                    fi
                done
            fi
        done
    fi
    
    if [ "$has_deployments" = false ]; then
        color_info "No deployments to remove"
        pause
        return 0
    fi
    
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo -e "${YELLOW}Select deployment to remove:${NC}"
    echo -e "${DIM}Example: For 'dev/prod' → Environment: dev, Instance: prod${NC}"
    echo -e "${CYAN}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
    echo ""
    
    local env=$(prompt_input "Environment (e.g., dev, staging, prod)" "")
    local name=$(prompt_input "Instance name (e.g., blog, shop, prod)" "")
    
    if [ -z "$env" ] || [ -z "$name" ]; then
        color_error "Both Environment and Instance name are required!"
        pause
        return 1
    fi
    
    local deploy_dir="${DEPLOYMENTS_DIR}/${env}/${name}"
    
    if [ ! -d "$deploy_dir" ]; then
        color_error "Deployment not found: ${env}/${name}"
        echo ""
        echo -e "${YELLOW}Available deployments:${NC}"
        for e in "$DEPLOYMENTS_DIR"/*; do
            if [ -d "$e" ]; then
                for d in "$e"/*; do
                    if [ -d "$d" ]; then
                        echo "  - $(basename $e)/$(basename $d)"
                    fi
                done
            fi
        done
        pause
        return 1
    fi
    
    echo ""
    color_warning "⚠️  This will remove:"
    echo "  - Container: strapi-${env}-${name}"
    echo "  - Files: $deploy_dir"
    echo ""
    
    if ! prompt_confirm "Are you sure?"; then
        color_info "Cancelled"
        pause
        return 0
    fi
    
    # Stop and remove container if it exists
    local container_name="strapi-${env}-${name}"
    color_info "Stopping container..."
    
    cd "$deploy_dir" 2>/dev/null
    if [ -f "docker-compose.yml" ]; then
        docker compose down 2>/dev/null || true
    else
        docker stop "$container_name" 2>/dev/null || true
        docker rm "$container_name" 2>/dev/null || true
    fi
    cd - > /dev/null 2>&1
    
    # Remove directory
    color_info "Removing files..."
    
    # Try normal rm first
    if rm -rf "$deploy_dir" 2>/dev/null; then
        color_success "Deployment removed successfully"
    else
        # If failed, try with sudo
        color_warning "Permission denied, trying with sudo..."
        if sudo rm -rf "$deploy_dir" 2>/dev/null; then
            color_success "Deployment removed successfully (with sudo)"
        else
            color_error "Failed to remove deployment directory"
            echo "Please manually remove: $deploy_dir"
        fi
    fi
    
    pause
}
