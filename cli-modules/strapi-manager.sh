#!/bin/bash

# ═══════════════════════════════════════════════════════════════════════════════
# Strapi Manager Module
# ═══════════════════════════════════════════════════════════════════════════════
# Purpose: Complete Strapi lifecycle management
#   - Download from official source
#   - Install dependencies
#   - Configure for Docker environment
#   - Database setup
#   - Plugin management
# ═══════════════════════════════════════════════════════════════════════════════

# Colors for output
readonly STRAPI_COLOR='\033[1;35m'    # Purple for Strapi
readonly SUCCESS_COLOR='\033[1;32m'
readonly ERROR_COLOR='\033[1;31m'
readonly INFO_COLOR='\033[1;36m'
readonly WARNING_COLOR='\033[1;33m'
readonly NC='\033[0m'

# Strapi configuration
readonly STRAPI_DEFAULT_VERSION="5.6.0"
readonly STRAPI_FRESH_DIR="./strapi-fresh"           # نسخه اصلی (READ-ONLY)
readonly STRAPI_DEPLOYMENTS_DIR="./strapi-deployments"  # نسخه‌های دیپلوی شده
readonly STRAPI_TEMPLATE="blank"
readonly STRAPI_DB_CLIENT="postgres"

# ═══════════════════════════════════════════════════════════════════════════════
# Helper Functions
# ═══════════════════════════════════════════════════════════════════════════════

strapi_print_header() {
    echo -e "${STRAPI_COLOR}"
    echo "╔════════════════════════════════════════════════════════════════════╗"
    echo "║                    STRAPI MANAGER MODULE                           ║"
    echo "║                    Version: 1.0.0                                  ║"
    echo "╚════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

strapi_log_info() {
    echo -e "${INFO_COLOR}[STRAPI INFO]${NC} $1"
}

strapi_log_success() {
    echo -e "${SUCCESS_COLOR}[STRAPI SUCCESS]${NC} $1"
}

strapi_log_error() {
    echo -e "${ERROR_COLOR}[STRAPI ERROR]${NC} $1"
}

strapi_log_warning() {
    echo -e "${WARNING_COLOR}[STRAPI WARNING]${NC} $1"
}

strapi_check_prerequisites() {
    strapi_log_info "Checking prerequisites..."
    
    local missing_tools=()
    
    # Check Node.js (minimum version 18)
    if ! command -v node &> /dev/null; then
        missing_tools+=("node.js")
    else
        local node_version=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
        if [ "$node_version" -lt 18 ]; then
            strapi_log_error "Node.js version 18+ required. Current: $(node -v)"
            return 1
        fi
    fi
    
    # Check npm or pnpm
    if ! command -v npm &> /dev/null && ! command -v pnpm &> /dev/null; then
        missing_tools+=("npm or pnpm")
    fi
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        missing_tools+=("docker")
    fi
    
    if [ ${#missing_tools[@]} -gt 0 ]; then
        strapi_log_error "Missing required tools: ${missing_tools[*]}"
        return 1
    fi
    
    strapi_log_success "All prerequisites met!"
    return 0
}

# ═══════════════════════════════════════════════════════════════════════════════
# Configuration Management
# ═══════════════════════════════════════════════════════════════════════════════

strapi_configure_database() {
    local install_dir="$1"
    
    strapi_log_info "Configuring database connection..."
    
    cat > "$install_dir/config/database.ts" << 'EOF'
export default ({ env }) => ({
  connection: {
    client: 'postgres',
    connection: {
      host: env('DATABASE_HOST', 'postgres'),
      port: env.int('DATABASE_PORT', 5432),
      database: env('DATABASE_NAME', 'strapi'),
      user: env('DATABASE_USERNAME', 'strapi'),
      password: env('DATABASE_PASSWORD', 'strapi'),
      ssl: env.bool('DATABASE_SSL', false) && {
        rejectUnauthorized: env.bool('DATABASE_SSL_SELF', false),
      },
    },
    debug: false,
    pool: {
      min: 2,
      max: 10,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      destroyTimeoutMillis: 5000,
      idleTimeoutMillis: 30000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200,
    },
  },
});
EOF
    
    strapi_log_success "Database configuration created"
}

strapi_configure_server() {
    local install_dir="$1"
    
    strapi_log_info "Configuring server settings..."
    
    cat > "$install_dir/config/server.ts" << 'EOF'
export default ({ env }) => ({
  host: env('HOST', '0.0.0.0'),
  port: env.int('PORT', 1337),
  app: {
    keys: env.array('APP_KEYS', ['toBeModified1', 'toBeModified2']),
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
  // Public URL where Strapi is accessible (with subpath support)
  url: env('URL', 'http://localhost:1337'),
  
  // Enable proxy support - Strapi will trust X-Forwarded-* headers
  proxy: env.bool('IS_PROXIED', true),
  
  // Public directory for uploads
  dirs: {
    public: './public',
  },
});
EOF
    
    strapi_log_success "Server configuration created"
}

strapi_configure_admin() {
    local install_dir="$1"
    
    strapi_log_info "Configuring admin panel..."
    
    cat > "$install_dir/config/admin.ts" << 'EOF'
export default ({ env }) => ({
  auth: {
    secret: env('ADMIN_JWT_SECRET', 'defaultAdminJWTSecret'),
  },
  apiToken: {
    salt: env('API_TOKEN_SALT', 'defaultApiTokenSalt'),
  },
  transfer: {
    token: {
      salt: env('TRANSFER_TOKEN_SALT', 'defaultTransferTokenSalt'),
    },
  },
  flags: {
    nps: env.bool('FLAG_NPS', true),
    promoteEE: env.bool('FLAG_PROMOTE_EE', true),
  },
  // Admin panel URL (can be accessed via proxy)
  url: env('ADMIN_URL', '/admin'),
  path: env('ADMIN_PATH', '/admin'),
  serveAdminPanel: env.bool('SERVE_ADMIN', true),
});
EOF
    
    strapi_log_success "Admin configuration created"
}

strapi_configure_middlewares() {
    local install_dir="$1"
    
    strapi_log_info "Configuring middlewares..."
    
    cat > "$install_dir/config/middlewares.ts" << 'EOF'
export default [
  'strapi::logger',
  'strapi::errors',
  {
    name: 'strapi::security',
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'connect-src': ["'self'", 'https:'],
          'img-src': [
            "'self'",
            'data:',
            'blob:',
            'res.cloudinary.com', // Cloudinary images
          ],
          'media-src': [
            "'self'",
            'data:',
            'blob:',
            'res.cloudinary.com', // Cloudinary videos
          ],
          upgradeInsecureRequests: null,
        },
      },
    },
  },
  {
    name: 'strapi::cors',
    config: {
      enabled: true,
      headers: '*',
      origin: ['http://localhost:1337', 'http://localhost:*'],
    },
  },
  'strapi::poweredBy',
  'strapi::query',
  'strapi::body',
  'strapi::session',
  'strapi::favicon',
  'strapi::public',
];
EOF
    
    strapi_log_success "Middlewares configuration created"
}

strapi_create_env_file() {
    local install_dir="$1"
    
    strapi_log_info "Creating environment file..."
    
    cat > "$install_dir/.env" << 'EOF'
# Server Configuration
HOST=0.0.0.0
PORT=1337

# URLs (Important for proxy/nginx setup)
URL=http://localhost:1337
ADMIN_URL=/admin
ADMIN_PATH=/admin
SERVE_ADMIN=true
IS_PROXIED=true

# Security Keys (CHANGE THESE IN PRODUCTION!)
APP_KEYS=toBeModified1,toBeModified2,toBeModified3,toBeModified4
ADMIN_JWT_SECRET=defaultAdminJWTSecret
API_TOKEN_SALT=defaultApiTokenSalt
TRANSFER_TOKEN_SALT=defaultTransferTokenSalt
JWT_SECRET=defaultJWTSecret

# Database Configuration
DATABASE_CLIENT=postgres
DATABASE_HOST=postgres
DATABASE_PORT=5432
DATABASE_NAME=strapi
DATABASE_USERNAME=strapi
DATABASE_PASSWORD=strapi
DATABASE_SSL=false

# Feature Flags
FLAG_NPS=true
FLAG_PROMOTE_EE=true
WEBHOOKS_POPULATE_RELATIONS=false

# Node Environment
NODE_ENV=development
EOF
    
    strapi_log_success "Environment file created"
}

strapi_create_dockerfile() {
    local install_dir="$1"
    
    strapi_log_info "Creating Dockerfile..."
    
    cat > "$install_dir/Dockerfile" << 'EOF'
# Strapi Production Dockerfile
FROM node:18-alpine AS deps

WORKDIR /app

# Install dependencies only
COPY package.json package-lock.json* pnpm-lock.yaml* ./
RUN if [ -f pnpm-lock.yaml ]; then \
      corepack enable && pnpm install --frozen-lockfile; \
    elif [ -f package-lock.json ]; then \
      npm ci; \
    else \
      npm install; \
    fi

FROM node:18-alpine AS builder

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NODE_ENV=production

RUN npm run build

FROM node:18-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 strapi

COPY --from=builder --chown=strapi:nodejs /app ./

USER strapi

EXPOSE 1337

CMD ["npm", "run", "start"]
EOF
    
    strapi_log_success "Dockerfile created"
}

strapi_create_dockerignore() {
    local install_dir="$1"
    
    cat > "$install_dir/.dockerignore" << 'EOF'
node_modules/
.tmp/
.cache/
.git/
build/
dist/
*.log
.env.local
.env.*.local
.DS_Store
coverage/
.strapi-updater.json
EOF
    
    strapi_log_success ".dockerignore created"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Installation Functions
# ═══════════════════════════════════════════════════════════════════════════════

strapi_download_fresh() {
    local version="${1:-$STRAPI_DEFAULT_VERSION}"
    local use_typescript="${2:-yes}"
    
    strapi_log_info "Downloading fresh Strapi v$version to $STRAPI_FRESH_DIR..."
    
    # Check if fresh version already exists
    if [ -d "$STRAPI_FRESH_DIR" ]; then
        strapi_log_warning "Fresh Strapi already exists at $STRAPI_FRESH_DIR"
        read -p "Re-download? This will replace the existing version (yes/no): " redownload
        if [ "$redownload" != "yes" ]; then
            strapi_log_info "Using existing fresh version"
            return 0
        fi
        rm -rf "$STRAPI_FRESH_DIR"
    fi
    
    # Create Strapi project in fresh directory
    if command -v pnpm &> /dev/null; then
        strapi_log_info "Using pnpm for installation..."
        pnpm create strapi-app@latest "$STRAPI_FRESH_DIR" \
            --quickstart \
            --no-run \
            ${use_typescript:+--typescript}
    else
        strapi_log_info "Using npx for installation..."
        npx create-strapi-app@latest "$STRAPI_FRESH_DIR" \
            --quickstart \
            --no-run \
            ${use_typescript:+--typescript}
    fi
    
    if [ $? -eq 0 ]; then
        strapi_log_success "Fresh Strapi downloaded successfully!"
        strapi_log_info "Location: $STRAPI_FRESH_DIR (READ-ONLY)"
        return 0
    else
        strapi_log_error "Download failed"
        return 1
    fi
}

strapi_create_deployment() {
    local deployment_name="${1}"
    local source_dir="${2:-$STRAPI_FRESH_DIR}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    strapi_log_info "Creating deployment: $deployment_name"
    
    # Check if source exists
    if [ ! -d "$source_dir" ]; then
        strapi_log_error "Source directory not found: $source_dir"
        strapi_log_info "Please download fresh Strapi first (Option 1)"
        return 1
    fi
    
    # Check if deployment already exists
    if [ -d "$deployment_dir" ]; then
        strapi_log_warning "Deployment already exists: $deployment_name"
        read -p "Overwrite existing deployment? (yes/no): " overwrite
        if [ "$overwrite" != "yes" ]; then
            strapi_log_info "Deployment cancelled"
            return 1
        fi
        rm -rf "$deployment_dir"
    fi
    
    # Create deployments directory
    mkdir -p "$STRAPI_DEPLOYMENTS_DIR"
    
    # Copy fresh version to deployment
    strapi_log_info "Copying Strapi from $source_dir..."
    cp -r "$source_dir" "$deployment_dir"
    
    if [ $? -eq 0 ]; then
        strapi_log_success "Deployment created: $deployment_dir"
        return 0
    else
        strapi_log_error "Failed to create deployment"
        return 1
    fi
}

strapi_configure_for_docker() {
    local deployment_dir="${1}"
    
    if [ -z "$deployment_dir" ]; then
        strapi_log_error "Deployment directory is required"
        return 1
    fi
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_dir"
        return 1
    fi
    
    strapi_log_info "Configuring deployment for Docker..."
    
    # Create all configuration files
    strapi_configure_database "$deployment_dir"
    strapi_configure_server "$deployment_dir"
    strapi_configure_admin "$deployment_dir"
    strapi_configure_middlewares "$deployment_dir"
    strapi_create_env_file "$deployment_dir"
    strapi_create_dockerfile "$deployment_dir"
    strapi_create_dockerignore "$deployment_dir"
    
    strapi_log_success "Docker configuration complete!"
}

strapi_add_to_docker_compose() {
    local deployment_name="${1}"
    local port="${2:-1337}"
    local db_name="${3:-strapi_${deployment_name}}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_dir"
        return 1
    fi
    
    strapi_log_info "Adding $deployment_name to docker-compose.yml..."
    
    # Create service definition
    local service_def="
  strapi-${deployment_name}:
    build:
      context: ./${deployment_dir}
      dockerfile: Dockerfile
    container_name: ghaemplast_strapi_${deployment_name}
    ports:
      - \"${port}:1337\"
    environment:
      - NODE_ENV=production
      - DATABASE_HOST=postgres
      - DATABASE_PORT=5432
      - DATABASE_NAME=${db_name}
      - DATABASE_USERNAME=strapi
      - DATABASE_PASSWORD=strapi
      - PUBLIC_URL=http://localhost:${port}
      - ADMIN_URL=/admin
    depends_on:
      postgres:
        condition: service_healthy
    networks:
      - ignitestack_ghaemplast-network
    volumes:
      - ./${deployment_dir}/public/uploads:/app/public/uploads
    restart: unless-stopped
    healthcheck:
      test: [\"CMD\", \"wget\", \"--no-verbose\", \"--tries=1\", \"--spider\", \"http://localhost:1337/_health\"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s
"
    
    # Backup docker-compose.yml
    cp docker-compose.yml docker-compose.yml.backup
    
    # Add to docker-compose.yml (before networks section)
    if grep -q "strapi-${deployment_name}:" docker-compose.yml; then
        strapi_log_warning "Service already exists in docker-compose.yml"
        read -p "Replace existing service? (yes/no): " replace
        if [ "$replace" = "yes" ]; then
            # Remove old service and add new one
            sed -i "/strapi-${deployment_name}:/,/^  [a-z]/d" docker-compose.yml
        else
            return 1
        fi
    fi
    
    # Insert before networks section
    sed -i "/^networks:/i\\${service_def}" docker-compose.yml
    
    strapi_log_success "Service added to docker-compose.yml"
    strapi_log_info "Port: $port"
    strapi_log_info "Database: $db_name"
    
    return 0
}

# ═══════════════════════════════════════════════════════════════════════════════
# Plugin Management
# ═══════════════════════════════════════════════════════════════════════════════

strapi_install_plugin() {
    local install_dir="${1}"
    local plugin_name="${2}"
    
    strapi_log_info "Installing plugin: $plugin_name..."
    
    cd "$install_dir" || return 1
    
    if command -v pnpm &> /dev/null; then
        pnpm add "$plugin_name"
    else
        npm install "$plugin_name"
    fi
    
    if [ $? -eq 0 ]; then
        strapi_log_success "Plugin $plugin_name installed successfully"
        return 0
    else
        strapi_log_error "Failed to install plugin $plugin_name"
        return 1
    fi
}

strapi_install_common_plugins() {
    local install_dir="${1:-$STRAPI_INSTALL_DIR}"
    
    strapi_log_info "Installing common plugins..."
    
    local plugins=(
        "@strapi/plugin-graphql"
        "@strapi/plugin-documentation"
        "@strapi/plugin-seo"
        "@strapi/plugin-i18n"
    )
    
    for plugin in "${plugins[@]}"; do
        strapi_install_plugin "$install_dir" "$plugin"
    done
}

# ═══════════════════════════════════════════════════════════════════════════════
# Main Menu
# ═══════════════════════════════════════════════════════════════════════════════

strapi_manager_menu() {
    while true; do
        clear
        strapi_print_header
        
        echo -e "${INFO_COLOR}Strapi Deployment Pipeline:${NC}"
        echo ""
        echo -e "${SUCCESS_COLOR}═══ Step 1: Download Fresh Strapi ═══${NC}"
        echo "  1) Download Fresh Strapi (to strapi-fresh/)"
        echo "  2) Check Fresh Strapi Status"
        echo ""
        echo -e "${SUCCESS_COLOR}═══ Step 2: Create Deployment ═══${NC}"
        echo "  3) Create New Deployment"
        echo "  4) List All Deployments"
        echo "  5) Configure Deployment for Docker"
        echo ""
        echo -e "${SUCCESS_COLOR}═══ Step 3: Deploy to Docker ═══${NC}"
        echo "  6) Add Deployment to docker-compose.yml"
        echo "  7) Build & Start Deployment"
        echo "  8) Stop Deployment"
        echo "  9) Remove Deployment"
        echo ""
        echo -e "${INFO_COLOR}═══ Management Tools ═══${NC}"
        echo " 10) Install Plugins to Deployment"
        echo " 11) Generate Security Keys"
        echo " 12) View Deployment Logs"
        echo " 13) Rebuild Deployment"
        echo ""
        echo "  0) Back to Main Menu"
        echo ""
        
        read -p "Select option: " strapi_choice
        
        case $strapi_choice in
            1)
                # Download Fresh Strapi
                read -p "Strapi version (default: $STRAPI_DEFAULT_VERSION): " version
                version=${version:-$STRAPI_DEFAULT_VERSION}
                
                read -p "Use TypeScript? (yes/no, default: yes): " ts
                ts=${ts:-yes}
                
                strapi_download_fresh "$version" "$ts"
                
                read -p "Press Enter to continue..."
                ;;
            2)
                # Check Fresh Strapi Status
                if [ -d "$STRAPI_FRESH_DIR" ]; then
                    strapi_log_success "Fresh Strapi exists at: $STRAPI_FRESH_DIR"
                    if [ -f "$STRAPI_FRESH_DIR/package.json" ]; then
                        echo ""
                        strapi_log_info "Version:"
                        grep -A 1 "\"@strapi/strapi\":" "$STRAPI_FRESH_DIR/package.json"
                    fi
                else
                    strapi_log_error "Fresh Strapi not found!"
                    strapi_log_info "Please download it first (Option 1)"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            3)
                # Create New Deployment
                read -p "Deployment name (e.g., prod, dev, test): " name
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                else
                    strapi_create_deployment "$name"
                    
                    read -p "Configure for Docker now? (yes/no): " config_choice
                    if [ "$config_choice" = "yes" ]; then
                        strapi_configure_for_docker "$STRAPI_DEPLOYMENTS_DIR/$name"
                    fi
                    
                    read -p "Add to docker-compose.yml now? (yes/no): " compose_choice
                    if [ "$compose_choice" = "yes" ]; then
                        read -p "Port number (default: 1337): " port
                        port=${port:-1337}
                        strapi_add_to_docker_compose "$name" "$port"
                    fi
                fi
                
                read -p "Press Enter to continue..."
                ;;
            4)
                # List All Deployments
                if [ -d "$STRAPI_DEPLOYMENTS_DIR" ]; then
                    strapi_log_info "Deployments in $STRAPI_DEPLOYMENTS_DIR:"
                    echo ""
                    ls -1 "$STRAPI_DEPLOYMENTS_DIR" 2>/dev/null || echo "  No deployments found"
                else
                    strapi_log_warning "No deployments directory found"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            5)
                # Configure Deployment for Docker
                read -p "Deployment name: " name
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                else
                    strapi_configure_for_docker "$STRAPI_DEPLOYMENTS_DIR/$name"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            6)
                # Add to docker-compose.yml
                read -p "Deployment name: " name
                read -p "Port number (default: 1337): " port
                port=${port:-1337}
                read -p "Database name (default: strapi_${name}): " dbname
                dbname=${dbname:-strapi_${name}}
                
                strapi_add_to_docker_compose "$name" "$port" "$dbname"
                
                read -p "Press Enter to continue..."
                ;;
            7)
                # Build & Start Deployment
                read -p "Deployment name: " name
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                else
                    strapi_log_info "Building strapi-${name}..."
                    docker compose build "strapi-${name}"
                    
                    strapi_log_info "Starting strapi-${name}..."
                    docker compose up -d "strapi-${name}"
                    
                    strapi_log_success "Deployment started!"
                    strapi_log_info "Access at: http://localhost:[PORT]"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            8)
                # Stop Deployment
                read -p "Deployment name: " name
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                else
                    docker compose stop "strapi-${name}"
                    strapi_log_success "Deployment stopped"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            9)
                # Remove Deployment
                read -p "Deployment name: " name
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                else
                    strapi_log_warning "This will remove the Docker container, NOT the deployment files"
                    read -p "Continue? (yes/no): " confirm
                    
                    if [ "$confirm" = "yes" ]; then
                        docker compose down "strapi-${name}"
                        strapi_log_success "Container removed"
                        
                        read -p "Also delete deployment files? (yes/no): " delete_files
                        if [ "$delete_files" = "yes" ]; then
                            rm -rf "$STRAPI_DEPLOYMENTS_DIR/$name"
                            strapi_log_success "Deployment files deleted"
                        fi
                    fi
                fi
                
                read -p "Press Enter to continue..."
                ;;
            10)
                # Install Plugins
                read -p "Deployment name: " name
                
                if [ -d "$STRAPI_DEPLOYMENTS_DIR/$name" ]; then
                    strapi_install_common_plugins "$STRAPI_DEPLOYMENTS_DIR/$name"
                else
                    strapi_log_error "Deployment not found: $name"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            11)
                # Generate Security Keys
                strapi_log_info "Generating security keys..."
                echo ""
                echo "APP_KEYS=$(openssl rand -base64 32),$(openssl rand -base64 32),$(openssl rand -base64 32),$(openssl rand -base64 32)"
                echo "ADMIN_JWT_SECRET=$(openssl rand -base64 32)"
                echo "API_TOKEN_SALT=$(openssl rand -base64 32)"
                echo "TRANSFER_TOKEN_SALT=$(openssl rand -base64 32)"
                echo "JWT_SECRET=$(openssl rand -base64 32)"
                echo ""
                strapi_log_info "Copy these to your deployment's .env file"
                
                read -p "Press Enter to continue..."
                ;;
            12)
                # View Logs
                read -p "Deployment name: " name
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                else
                    docker logs -f "ghaemplast_strapi_${name}"
                fi
                ;;
            13)
                # Rebuild Deployment
                read -p "Deployment name: " name
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                else
                    strapi_log_info "Rebuilding strapi-${name}..."
                    cd "$STRAPI_DEPLOYMENTS_DIR/$name" && npm run build
                    strapi_log_success "Rebuild complete!"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            0)
                return 0
                ;;
            *)
                strapi_log_error "Invalid option!"
                sleep 1
                ;;
        esac
    done
}

# ═══════════════════════════════════════════════════════════════════════════════
# Export functions for use in main CLI
# ═══════════════════════════════════════════════════════════════════════════════

# If script is being sourced, don't run the menu
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    strapi_check_prerequisites && strapi_manager_menu
fi
