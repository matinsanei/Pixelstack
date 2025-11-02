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

# ═══════════════════════════════════════════════════════════════════════════════
# Pre-flight Validation Functions
# ═══════════════════════════════════════════════════════════════════════════════

strapi_check_node_version() {
    strapi_log_info "Checking Node.js version..."
    
    if ! command -v node &> /dev/null; then
        strapi_log_error "Node.js is not installed"
        return 1
    fi
    
    local node_version=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
    
    if [ "$node_version" -lt 18 ]; then
        strapi_log_error "Node.js version must be >= 18 (current: $(node -v))"
        return 1
    fi
    
    if [ "$node_version" -gt 22 ]; then
        strapi_log_warning "Node.js version $(node -v) may not be compatible"
    fi
    
    strapi_log_success "Node.js $(node -v) is compatible"
    return 0
}

strapi_check_port_available() {
    local port="$1"
    
    strapi_log_info "Checking if port $port is available..."
    
    if lsof -Pi :$port -sTCP:LISTEN -t >/dev/null 2>&1; then
        strapi_log_error "Port $port is already in use"
        return 1
    fi
    
    strapi_log_success "Port $port is available"
    return 0
}

strapi_check_database_connection() {
    local db_host="${1:-postgres}"
    local db_port="${2:-5432}"
    local db_name="${3:-strapi}"
    local db_user="${4:-strapi}"
    local db_pass="${5:-strapi}"
    
    strapi_log_info "Checking database connection..."
    
    if ! command -v psql &> /dev/null; then
        strapi_log_warning "psql not installed, skipping database check"
        return 0
    fi
    
    # Try to connect via docker if postgres container exists
    if docker ps --format '{{.Names}}' | grep -q "^postgres$"; then
        if docker exec postgres psql -U "$db_user" -d "$db_name" -c '\q' 2>/dev/null; then
            strapi_log_success "Database connection successful"
            return 0
        else
            strapi_log_error "Cannot connect to database: $db_name"
            return 1
        fi
    fi
    
    strapi_log_warning "Database check skipped (container not running)"
    return 0
}

strapi_check_docker_available() {
    strapi_log_info "Checking Docker availability..."
    
    if ! command -v docker &> /dev/null; then
        strapi_log_error "Docker is not installed"
        return 1
    fi
    
    if ! docker info >/dev/null 2>&1; then
        strapi_log_error "Docker daemon is not running"
        return 1
    fi
    
    strapi_log_success "Docker is available"
    return 0
}

strapi_validate_deployment() {
    local deployment_dir="$1"
    local port="${2:-1337}"
    local db_name="${3:-strapi}"
    
    strapi_log_info "Running pre-deployment validation..."
    
    local validation_failed=0
    
    # Check Node.js
    if ! strapi_check_node_version; then
        validation_failed=1
    fi
    
    # Check port
    if ! strapi_check_port_available "$port"; then
        validation_failed=1
    fi
    
    # Check Docker
    if ! strapi_check_docker_available; then
        validation_failed=1
    fi
    
    # Check database (optional)
    strapi_check_database_connection "postgres" "5432" "$db_name"
    
    # Check if package.json exists
    if [ ! -f "$deployment_dir/package.json" ]; then
        strapi_log_error "package.json not found in $deployment_dir"
        validation_failed=1
    fi
    
    if [ $validation_failed -eq 1 ]; then
        strapi_log_error "Pre-deployment validation failed"
        return 1
    fi
    
    strapi_log_success "All pre-deployment checks passed!"
    return 0
}

strapi_log_info() {
    echo -e "${INFO_COLOR}[STRAPI INFO]${NC} $1" >&2
}

strapi_log_success() {
    echo -e "${SUCCESS_COLOR}[STRAPI SUCCESS]${NC} $1" >&2
}

strapi_log_error() {
    echo -e "${ERROR_COLOR}[STRAPI ERROR]${NC} $1" >&2
}

strapi_log_warning() {
    echo -e "${WARNING_COLOR}[STRAPI WARNING]${NC} $1" >&2
}

# ═══════════════════════════════════════════════════════════════════════════════
# Interactive Selection Functions
# ═══════════════════════════════════════════════════════════════════════════════

strapi_select_deployment() {
    local prompt_message="${1:-Select deployment}"
    local allow_new="${2:-no}"
    
    if [ ! -d "$STRAPI_DEPLOYMENTS_DIR" ]; then
        if [ "$allow_new" = "yes" ]; then
            strapi_log_warning "No deployments found"
            read -p "Enter new deployment name: " deployment_name >&2
            echo "$deployment_name"
            return 0
        else
            strapi_log_error "No deployments found. Create one first (option 3)"
            return 1
        fi
    fi
    
    # Get list of deployments (exclude hidden files and .backups)
    local deployments=($(ls -1 "$STRAPI_DEPLOYMENTS_DIR" 2>/dev/null | grep -v '^\.' ))
    
    if [ ${#deployments[@]} -eq 0 ]; then
        if [ "$allow_new" = "yes" ]; then
            strapi_log_warning "No deployments found"
            read -p "Enter new deployment name: " deployment_name >&2
            echo "$deployment_name"
            return 0
        else
            strapi_log_error "No deployments found. Create one first (option 3)"
            return 1
        fi
    fi
    
    echo "" >&2
    strapi_log_info "$prompt_message:"
    echo "" >&2
    
    local index=1
    
    for deployment in "${deployments[@]}"; do
        # Get port and DB from .env if exists
        local port="?"
        local db_name="?"
        local env_file="$STRAPI_DEPLOYMENTS_DIR/$deployment/.env"
        
        if [ -f "$env_file" ]; then
            port=$(grep "^PORT=" "$env_file" 2>/dev/null | cut -d'=' -f2)
            db_name=$(grep "^DATABASE_NAME=" "$env_file" 2>/dev/null | cut -d'=' -f2)
        fi
        
        echo "  $index) $deployment (Port: $port, DB: $db_name)" >&2
        ((index++))
    done
    
    if [ "$allow_new" = "yes" ]; then
        echo "  $index) Create New Deployment" >&2
    fi
    
    echo "" >&2
    read -p "Select option: " selection >&2
    
    if [ "$allow_new" = "yes" ] && [ "$selection" = "$index" ]; then
        read -p "Enter new deployment name: " deployment_name >&2
        echo "$deployment_name"
        return 0
    fi
    
    if [ "$selection" -ge 1 ] && [ "$selection" -lt "$index" ]; then
        local selected="${deployments[$((selection-1))]}"
        echo "$selected"
        return 0
    else
        strapi_log_error "Invalid selection: $selection"
        return 1
    fi
}

strapi_get_deployment_info() {
    local deployment_name="$1"
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        return 1
    fi
    
    local port="1337"
    local db_name="strapi"
    local db_user="strapi"
    local db_pass="strapi"
    
    if [ -f "$deployment_dir/.env" ]; then
        port=$(grep "^PORT=" "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
        db_name=$(grep "^DATABASE_NAME=" "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
        db_user=$(grep "^DATABASE_USERNAME=" "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
        db_pass=$(grep "^DATABASE_PASSWORD=" "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
    fi
    
    # Return as space-separated values
    echo "$port $db_name $db_user $db_pass"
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

strapi_generate_secret() {
    # Generate cryptographically secure random string
    openssl rand -base64 32 | tr -d "=+/" | cut -c1-32
}

strapi_generate_uuid() {
    # Generate UUID v4
    cat /proc/sys/kernel/random/uuid
}

strapi_create_env_file() {
    local install_dir="$1"
    local deployment_name="${2:-strapi}"
    local domain="${3}"
    local port="${4:-1337}"
    local db_type="${5:-postgres}"
    local db_name="${6:-strapi_db}"
    local db_user="${7:-strapi}"
    local db_pass="${8:-strapi}"
    local node_env="${9:-development}"
    
    strapi_log_info "Creating intelligent environment file..."
    strapi_log_info "Deployment: $deployment_name | Domain: $domain | Port: $port | DB Type: $db_type"
    
    # Generate unique secrets for this deployment
    local app_key1=$(strapi_generate_secret)
    local app_key2=$(strapi_generate_secret)
    local app_key3=$(strapi_generate_secret)
    local app_key4=$(strapi_generate_secret)
    local admin_jwt=$(strapi_generate_secret)
    local api_token=$(strapi_generate_secret)
    local transfer_token=$(strapi_generate_secret)
    local jwt_secret=$(strapi_generate_secret)
    
    cat > "$install_dir/.env" << EOF
# ============================================
# Strapi Deployment: $deployment_name
# Generated: $(date '+%Y-%m-%d %H:%M:%S')
# ============================================

# Server Configuration
HOST=0.0.0.0
PORT=$port

# URLs (Important for proxy/nginx setup)
URL=https://$domain
ADMIN_URL=/admin
ADMIN_PATH=/admin
SERVE_ADMIN=true
IS_PROXIED=true

# Security Keys (Auto-generated - KEEP SECURE!)
APP_KEYS=$app_key1,$app_key2,$app_key3,$app_key4
ADMIN_JWT_SECRET=$admin_jwt
API_TOKEN_SALT=$api_token
TRANSFER_TOKEN_SALT=$transfer_token
JWT_SECRET=$jwt_secret

# Database Configuration
DATABASE_CLIENT=$db_type
EOF

    # Add database-specific configuration
    if [ "$db_type" = "sqlite" ]; then
        cat >> "$install_dir/.env" << EOF
DATABASE_FILENAME=.tmp/data.db

EOF
        strapi_log_info "SQLite database configured - no external database required"
    else
        cat >> "$install_dir/.env" << EOF
DATABASE_HOST=saleor-db
DATABASE_PORT=5432
DATABASE_NAME=$db_name
DATABASE_USERNAME=$db_user
DATABASE_PASSWORD=$db_pass
DATABASE_SSL=false

EOF
        strapi_log_info "PostgreSQL database configured - using saleor-db service"
    fi

    cat >> "$install_dir/.env" << EOF
# Feature Flags
FLAG_NPS=true
FLAG_PROMOTE_EE=true
WEBHOOKS_POPULATE_RELATIONS=false

# Node Environment
NODE_ENV=$node_env

# Deployment Metadata
DEPLOYMENT_NAME=$deployment_name
DEPLOYMENT_ID=$(strapi_generate_uuid)
CREATED_AT=$(date -Iseconds)
EOF
    
    strapi_log_success "Environment file created with unique secrets"
    strapi_log_warning "IMPORTANT: Secrets are auto-generated and unique to this deployment"
}

strapi_create_dockerfile() {
    local install_dir="$1"
    
    strapi_log_info "Creating ultra-optimized Dockerfile with BuildKit caching..."
    
    cat > "$install_dir/Dockerfile" << 'EOF'
# ═══════════════════════════════════════════════════════════════════════════════
# Strapi Production Dockerfile - Ultra Optimized Multi-Stage Build
# Features:
#   - BuildKit cache mounts for fast dependency installation
#   - Minimal final image size
#   - Security: Non-root user
#   - Health checks built-in
# Build: DOCKER_BUILDKIT=1 docker build -t strapi .
# ═══════════════════════════════════════════════════════════════════════════════

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 1: Dependencies Layer (Cached Aggressively)
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS deps

WORKDIR /app

# Install build dependencies for native modules
RUN apk add --no-cache \
    python3 \
    make \
    g++ \
    libc6-compat

# Copy only dependency files (better layer caching)
COPY package.json package-lock.json* pnpm-lock.yaml* ./

# Install dependencies with aggressive BuildKit caching
# Cache mounts significantly speed up rebuilds
RUN --mount=type=cache,target=/root/.npm,sharing=locked \
    --mount=type=cache,target=/root/.local/share/pnpm/store,sharing=locked \
    if [ -f pnpm-lock.yaml ]; then \
      corepack enable && \
      pnpm install --frozen-lockfile --prod=false; \
    elif [ -f package-lock.json ]; then \
      npm ci --prefer-offline --no-audit; \
    else \
      npm install --prefer-offline --no-audit; \
    fi

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 2: Builder (Build Strapi Admin Panel)
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS builder

WORKDIR /app

# Copy dependencies from deps stage
COPY --from=deps /app/node_modules ./node_modules

# Copy application source
COPY . .

ENV NODE_ENV=production

# Build Strapi admin panel
RUN npm run build

# Remove dev dependencies to reduce size
RUN npm prune --production

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 3: Production Runtime (Minimal Image)
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production \
    PORT=1337

# Create non-root user for security
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 strapi && \
    mkdir -p /app/public/uploads && \
    chown -R strapi:nodejs /app

# Copy built application and production dependencies
COPY --from=builder --chown=strapi:nodejs /app ./

# Switch to non-root user
USER strapi

EXPOSE 1337

# Health check for container orchestration
HEALTHCHECK --interval=30s --timeout=10s --start-period=60s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:1337/_health || exit 1

CMD ["npm", "run", "start"]
EOF
    
    strapi_log_success "Ultra-optimized Dockerfile created with BuildKit caching"
    strapi_log_info "Build with: DOCKER_BUILDKIT=1 docker build -t strapi ."
}

strapi_create_dockerignore() {
    local install_dir="$1"
    
    cat > "$install_dir/.dockerignore" << 'EOF'
# Git and version control
.git/
.gitignore

# Logs
*.log
logs/
npm-debug.log*
yarn-debug.log*
yarn-error.log*
pnpm-debug.log*

# OS files
.DS_Store
Thumbs.db

# IDE
.idea/
.vscode/
*.swp
*.swo

# Temporary files
.tmp/
.cache/
*.tmp

# Build outputs (will be rebuilt in Docker)
build/
dist/
.strapi/

# Test coverage
coverage/

# Environment files (use .env in docker-compose)
.env.local
.env.*.local

# Strapi specific
.strapi-updater.json
EOF
    
    strapi_log_success ".dockerignore created"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Smart Deployment - One Function to Rule Them All
# ═══════════════════════════════════════════════════════════════════════════════
# This function orchestrates the complete deployment workflow:
#   1. Create deployment from fresh copy
#   2. Configure all settings (DB, server, admin, middlewares)
#   3. Generate isolated docker-compose.yml with Traefik labels
#   4. Build and start the container
# ═══════════════════════════════════════════════════════════════════════════════

strapi_smart_deploy() {
    strapi_log_info "╔════════════════════════════════════════════════════════════════════╗"
    strapi_log_info "║           STRAPI SMART DEPLOY - Full Automation                   ║"
    strapi_log_info "╚════════════════════════════════════════════════════════════════════╝"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 0: Prerequisites Check
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[Step 0/7] Checking prerequisites..."
    
    if ! strapi_check_node_version; then
        strapi_log_error "Prerequisites check failed"
        return 1
    fi
    
    if ! strapi_check_docker_available; then
        strapi_log_error "Docker is not available"
        return 1
    fi
    
    # Check if git is available (needed for cloning)
    if ! command -v git &> /dev/null; then
        strapi_log_error "Git is not available. Please install git first."
        return 1
    fi
    
    strapi_log_success "Prerequisites OK!"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 1: Gather Deployment Information
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[Step 1/7] Deployment Configuration"
    echo ""
    
    # Deployment name
    read -p "Deployment name (e.g., prod, dev, myblog): " deployment_name
    deployment_name=$(echo "$deployment_name" | xargs | tr -cd '[:alnum:]-_' | tr '[:upper:]' '[:lower:]')
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    if [[ ! "$deployment_name" =~ ^[a-z0-9][a-z0-9_-]*$ ]]; then
        strapi_log_error "Invalid name: must start with letter/number, contain only: a-z, 0-9, -, _"
        return 1
    fi
    
    # Domain for Traefik
    read -p "Domain (e.g., strapi.example.com): " domain
    
    if [ -z "$domain" ]; then
        strapi_log_error "Domain is required for Traefik routing"
        return 1
    fi
    
    # Port (optional for Traefik-only access)
    echo ""
    echo "Port Configuration:"
    echo "  1) Traefik-only (Recommended - Access via domain only)"
    echo "  2) Direct + Traefik (Expose port for direct access)"
    read -p "Select (1 or 2): " port_choice
    
    local port=""
    local expose_port="no"
    if [ "$port_choice" = "2" ]; then
        read -p "Port for direct access (default: 1337): " port
        port=${port:-1337}
        expose_port="yes"
    fi
    
    # Database type selection
    echo ""
    echo "Select Database Type:"
    echo "  1) PostgreSQL (Production & Integration with saleor-db)"
    echo "  2) SQLite (Fast & Standalone for dev/testing)"
    read -p "Select (1 or 2): " db_choice
    
    local db_type="postgres"
    local db_name=""
    local db_user=""
    local db_pass=""
    
    if [ "$db_choice" = "2" ]; then
        db_type="sqlite"
        strapi_log_info "Using SQLite - No database configuration needed"
    else
        # PostgreSQL configuration
        db_type="postgres"
        read -p "Database name (default: strapi_${deployment_name}): " db_name
        db_name=${db_name:-strapi_${deployment_name}}
        
        read -p "Database user (default: strapi): " db_user
        db_user=${db_user:-strapi}
        
        read -p "Database password (default: strapi): " db_pass
        db_pass=${db_pass:-strapi}
    fi
    
    # Node environment
    echo ""
    echo "Environment mode:"
    echo "  1) Production  (default, optimized)"
    echo "  2) Development (with hot-reload)"
    read -p "Select (1 or 2): " env_choice
    
    local node_env="production"
    if [ "$env_choice" = "2" ]; then
        node_env="development"
    fi
    
    # Strapi version selection
    echo ""
    read -p "Strapi version (default: 5.6.0): " strapi_version
    strapi_version=${strapi_version:-5.6.0}
    
    # Template selection
    echo ""
    echo "Select Strapi Template:"
    echo "  1) Blank (Empty Strapi project)"
    echo "  2) Corporate Starter (TypeScript + Corporate theme)"
    echo "  3) Blog Starter (TypeScript + Blog theme)"
    echo "  4) E-commerce Starter (TypeScript + E-commerce theme)"
    read -p "Select (1-4): " template_choice
    
    local starter_template="blank"
    case "$template_choice" in
        2) starter_template="strapi-starter-corporate-ts" ;;
        3) starter_template="strapi-starter-blog-ts" ;;
        4) starter_template="strapi-starter-ecommerce-ts" ;;
        *) starter_template="blank" ;;
    esac
    
    # Build mode selection
    echo ""
    strapi_log_info "Select Build Mode:"
    echo "  1) Safe Build (Recommended for Production)"
    echo "     - Builds completely inside Docker"
    echo "     - Portable & reproducible"
    echo "     - Slower but safer"
    echo ""
    echo "  2) Fast Build (Recommended for Dev/Testing)"
    echo "     - Builds locally on host machine"
    echo "     - Then copies to Docker"
    echo "     - Much faster (seconds vs minutes)"
    read -p "Select (1 or 2): " build_choice
    
    local use_local_build=false
    if [ "$build_choice" = "2" ]; then
        use_local_build=true
        strapi_log_info "✓ Fast Local Build selected"
    else
        strapi_log_info "✓ Safe Docker Build selected"
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    # Check if deployment exists
    if [ -d "$deployment_dir" ]; then
        strapi_log_warning "Deployment '$deployment_name' already exists!"
        read -p "Overwrite? (yes/no): " overwrite
        if [ "$overwrite" != "yes" ]; then
            strapi_log_info "Cancelled"
            return 1
        fi
        # Create backup before overwrite
        strapi_backup_deployment "$deployment_name" 2>/dev/null || true
        rm -rf "$deployment_dir"
    fi
    
    echo ""
    strapi_log_info "Configuration Summary:"
    echo "  Name:        $deployment_name"
    echo "  Domain:      https://$domain"
    if [ "$expose_port" = "yes" ]; then
        echo "  Port:        $port (direct access enabled)"
    else
        echo "  Port:        N/A (Traefik-only access)"
    fi
    echo "  Database:    $db_type"
    if [ "$db_type" = "postgres" ]; then
        echo "  DB Name:     $db_name"
    fi
    echo "  Environment: $node_env"
    echo "  Strapi Ver:  $strapi_version"
    echo "  Template:    $starter_template"
    if [ "$use_local_build" = true ]; then
        echo "  Build Mode:  Fast (local pre-build)"
    else
        echo "  Build Mode:  Safe (Docker build)"
    fi
    echo ""
    
    read -p "Proceed with deployment? (yes/no): " confirm
    if [ "$confirm" != "yes" ]; then
        strapi_log_info "Cancelled"
        return 1
    fi
    
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 2: Clone Fresh Strapi from Official Repository
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[Step 2/7] Cloning fresh Strapi from official repository..."
    
    if ! strapi_clone_from_official "$deployment_name" "$strapi_version" "$starter_template"; then
        strapi_log_error "Failed to clone Strapi from official repository"
        return 1
    fi
    
    strapi_log_success "Fresh Strapi cloned at: $deployment_dir"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 3: Generate Configuration Files
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[Step 3/7] Generating configuration files..."
    
    # Update package.json
    if [ -f "$deployment_dir/package.json" ]; then
        sed -i "s/\"name\": \".*\"/\"name\": \"$deployment_name\"/" "$deployment_dir/package.json"
        local new_uuid=$(strapi_generate_uuid)
        sed -i "s/\"uuid\": \".*\"/\"uuid\": \"$new_uuid\"/" "$deployment_dir/package.json"
    fi
    
    # Create .env with unique secrets
    if [ "$db_type" = "sqlite" ]; then
        # Create .tmp directory for SQLite database
        mkdir -p "$deployment_dir/.tmp"
        strapi_create_env_file "$deployment_dir" "$deployment_name" "$domain" "${port:-1337}" "sqlite" "" "" "" "$node_env"
    else
        strapi_create_env_file "$deployment_dir" "$deployment_name" "$domain" "${port:-1337}" "postgres" "$db_name" "$db_user" "$db_pass" "$node_env"
    fi
    
    # Create Strapi config files
    strapi_configure_database "$deployment_dir"
    strapi_configure_server "$deployment_dir"
    strapi_configure_admin "$deployment_dir"
    strapi_configure_middlewares "$deployment_dir"
    
    # CRITICAL FIX: Override database.ts based on selected database type
    # The npx strapi configuration:dump always creates PostgreSQL config
    # We need to regenerate it for SQLite if that was selected
    if [ "$db_type" = "sqlite" ]; then
        strapi_log_info "Overriding database.ts for SQLite configuration..."
        cat > "$deployment_dir/config/database.ts" << 'EOF'
export default ({ env }) => ({
  connection: {
    client: env('DATABASE_CLIENT', 'sqlite'),
    connection: {
      filename: env('DATABASE_FILENAME', '.tmp/data.db'),
    },
    useNullAsDefault: true,
  },
});
EOF
        strapi_log_success "Database configuration overridden for SQLite"
    else
        strapi_log_info "Using PostgreSQL database configuration"
    fi
    
    # Create Docker files based on build mode
    if [ "$use_local_build" = true ]; then
        strapi_log_info "Using Fast Build Dockerfile template..."
        cp "./strapi-modules/templates/Dockerfile-fast.template" "$deployment_dir/Dockerfile"
    else
        strapi_log_info "Using Safe Build Dockerfile template..."
        cp "./strapi-modules/templates/Dockerfile-safe.template" "$deployment_dir/Dockerfile"
    fi
    strapi_create_dockerignore "$deployment_dir"
    
    strapi_log_success "All configuration files generated"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 4: Create Isolated docker-compose.yml with Traefik
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[Step 4/7] Creating isolated docker-compose.yml with Traefik..."
    
    if ! strapi_create_isolated_compose_file "$deployment_name" "$domain" "$expose_port" "${port:-1337}" "$db_name"; then
        strapi_log_error "Failed to create docker-compose.yml"
        return 1
    fi
    
    strapi_log_success "Isolated docker-compose.yml created"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 5: Validate Pre-Deployment
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[Step 5/7] Running pre-deployment validation..."
    
    if ! strapi_check_port_available "$port"; then
        strapi_log_warning "Port $port is in use, but continuing (Docker will handle it)"
    fi
    
    strapi_check_database_connection "postgres" "5432" "$db_name" "$db_user" "$db_pass"
    
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 6: Build and Deploy
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[Step 6/7] Building and deploying container..."
    echo ""
    
    cd "$deployment_dir" || return 1
    
    # If using fast build, run build commands locally first
    if [ "$use_local_build" = true ]; then
        strapi_log_warning "⚡ Fast Build Mode: Building locally before Docker..."
        echo ""
        
        # CRITICAL: Clean old build artifacts to ensure fresh compilation
        strapi_log_info "Cleaning old build artifacts..."
        rm -rf dist/ build/ .strapi/
        strapi_log_success "Build cache cleared"
        echo ""
        
        strapi_log_info "[1/2] Installing dependencies locally..."
        if [ -f "pnpm-lock.yaml" ]; then
            if ! corepack enable && pnpm install --frozen-lockfile; then
                strapi_log_error "Local 'pnpm install' failed!"
                cd - > /dev/null
                return 1
            fi
        elif [ -f "package-lock.json" ]; then
            if ! npm ci --prefer-offline --no-audit; then
                strapi_log_error "Local 'npm ci' failed!"
                cd - > /dev/null
                return 1
            fi
        else
            if ! npm install --prefer-offline --no-audit; then
                strapi_log_error "Local 'npm install' failed!"
                cd - > /dev/null
                return 1
            fi
        fi
        strapi_log_success "Dependencies installed ✓"
        echo ""
        
        strapi_log_info "[2/2] Building Strapi admin panel locally..."
        if ! npm run build; then
            strapi_log_error "Local 'npm run build' failed!"
            cd - > /dev/null
            return 1
        fi
        strapi_log_success "Local build complete ✓"
        echo ""
        
        strapi_log_info "Now Docker will just copy pre-built files (very fast)..."
    fi
    
    strapi_log_info "Building Docker image..."
    if ! DOCKER_BUILDKIT=1 docker compose build; then
        strapi_log_error "Docker build failed!"
        cd - > /dev/null
        return 1
    fi
    
    strapi_log_success "Build complete!"
    echo ""
    
    strapi_log_info "Starting container..."
    if ! docker compose up -d; then
        strapi_log_error "Failed to start container!"
        cd - > /dev/null
        return 1
    fi
    
    cd - > /dev/null
    
    strapi_log_success "Container started!"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # Step 7: Health Check and Summary
    # ═══════════════════════════════════════════════════════════════════
    echo ""
    strapi_log_success "╔════════════════════════════════════════════════════════════════════╗"
    strapi_log_success "║              DEPLOYMENT SUCCESSFUL! 🎉                            ║"
    strapi_log_success "╚════════════════════════════════════════════════════════════════════╝"
    echo ""
    strapi_log_info "Deployment Details:"
    echo "  Name:       $deployment_name"
    echo "  Container:  strapi_${deployment_name}"
    echo "  Domain:     https://${domain} (via Traefik)"
    echo "  Direct URL: http://localhost:${port}"
    echo "  Admin:      https://${domain}/admin"
    echo ""
    strapi_log_info "Useful Commands:"
    echo "  View logs:     docker logs -f strapi_${deployment_name}"
    echo "  Stop:          cd $deployment_dir && docker compose stop"
    echo "  Restart:       cd $deployment_dir && docker compose restart"
    echo "  Remove:        cd $deployment_dir && docker compose down"
    echo ""
    
    strapi_log_info "Running health check in 30 seconds..."
    sleep 30
    
    strapi_health_check_api "http://localhost:${port}" 15 2
    
    echo ""
    strapi_log_success "Smart deployment complete! Your Strapi is ready! 🚀"
    
    return 0
}

# ═══════════════════════════════════════════════════════════════════════════════
# Installation Functions
# ═══════════════════════════════════════════════════════════════════════════════

strapi_clone_from_official() {
    local deployment_name="${1}"
    local strapi_version="${2:-5.6.0}"
    local starter_template="${3:-blank}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    strapi_log_info "╔════════════════════════════════════════════════════════════════════╗"
    strapi_log_info "║     Creating Fresh Strapi Project Using Official Tools           ║"
    strapi_log_info "╚════════════════════════════════════════════════════════════════════╝"
    echo ""
    
    # Check if deployment already exists
    if [ -d "$deployment_dir" ]; then
        strapi_log_error "Deployment directory already exists: $deployment_dir"
        return 1
    fi
    
    # Create deployments directory
    mkdir -p "$STRAPI_DEPLOYMENTS_DIR"
    
    # ═══════════════════════════════════════════════════════════════════
    # STEP 1: Create initial project structure using official CLI
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[1/4] Creating initial project structure..."
    echo ""
    
    # Build create-strapi-app arguments with --quickstart to prevent any interactive prompts
    local create_args=("$deployment_dir" "--quickstart" "--no-run" "--typescript")
    
    if [ "$starter_template" != "blank" ]; then
        create_args+=("--template" "$starter_template")
        strapi_log_info "Using starter template: $starter_template"
    else
        strapi_log_info "Using blank template"
    fi
    
    strapi_log_info "Running: npx create-strapi-app@latest ${create_args[*]}"
    
    if ! npx create-strapi-app@latest "${create_args[@]}"; then
        strapi_log_error "Failed to create Strapi project structure"
        return 1
    fi
    
    strapi_log_success "Initial project structure created!"
    echo ""
    
    # Navigate to the new project directory
    cd "$deployment_dir" || return 1
    
    # ═══════════════════════════════════════════════════════════════════
    # STEP 2: Generate default configuration files (THE KEY STEP!)
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[2/4] Generating default configuration files..."
    echo ""
    
    # Install minimal dependencies to access Strapi CLI
    strapi_log_info "Installing core Strapi dependencies..."
    if ! npm install --only=production @strapi/strapi; then
        strapi_log_error "Failed to install core Strapi dependencies"
        cd - > /dev/null
        return 1
    fi
    
    strapi_log_success "Core dependencies installed!"
    echo ""
    
    # Generate configuration files using Strapi CLI
    strapi_log_info "Dumping default configurations (database.ts, server.ts, etc.)..."
    if ! npx strapi configuration:dump -f ts; then
        strapi_log_error "Failed to dump default configurations"
        cd - > /dev/null
        return 1
    fi
    
    strapi_log_success "Default configuration files generated!"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # STEP 3: Install database drivers & Synchronize all dependencies
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[3/4] Installing database drivers and synchronizing dependencies..."
    echo ""
    
    # Install PostgreSQL driver (pg package)
    strapi_log_info "Adding 'pg' driver for PostgreSQL support..."
    if ! npm install pg; then
        strapi_log_error "Failed to install 'pg' driver"
        cd - > /dev/null
        return 1
    fi
    
    strapi_log_success "PostgreSQL driver added to package.json!"
    echo ""
    
    # Remove minimal installation for clean slate
    strapi_log_info "Cleaning up previous installations..."
    rm -rf node_modules package-lock.json
    
    # Full clean install (now includes pg driver)
    strapi_log_info "Running final dependency installation..."
    if ! npm install; then
        strapi_log_error "Failed to install all project dependencies"
        cd - > /dev/null
        return 1
    fi
    
    strapi_log_success "Dependencies synchronized with PostgreSQL driver! ✓"
    echo ""
    
    # ═══════════════════════════════════════════════════════════════════
    # STEP 4: Cleanup unnecessary files
    # ═══════════════════════════════════════════════════════════════════
    strapi_log_info "[4/4] Cleaning up unnecessary files..."
    echo ""
    
    # Remove git history (we want a fresh start)
    rm -rf .git .github
    
    # Remove CI/CD files
    rm -f .gitlab-ci.yml .travis.yml .circleci/config.yml 2>/dev/null
    
    # Remove documentation and examples (optional)
    rm -rf docs/ examples/ 2>/dev/null
    
    # Remove test files (optional for production)
    # rm -rf tests/ **/*.test.js **/*.spec.js 2>/dev/null
    
    strapi_log_success "Cleanup complete!"
    echo ""
    
    # Return to original directory
    cd - > /dev/null
    
    strapi_log_success "╔════════════════════════════════════════════════════════════════════╗"
    strapi_log_success "║    Fresh Strapi Project Created Successfully! ✓                  ║"
    strapi_log_success "╚════════════════════════════════════════════════════════════════════╝"
    echo ""
    strapi_log_info "Summary:"
    echo "  Location:      $deployment_dir"
    echo "  Template:      $starter_template"
    echo "  Config Files:  ✓ Generated (database.ts, server.ts, admin.ts, middlewares.ts)"
    echo "  Dependencies:  ✓ Fully synchronized"
    echo ""
    strapi_log_info "Next: CLI will configure environment and deploy this instance"
    echo ""
    
    return 0
}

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

# ═══════════════════════════════════════════════════════════════════════════════
# Dockerization Process
# ═══════════════════════════════════════════════════════════════════════════════

strapi_prepare_for_docker() {
    local deployment_dir="$1"
    local deployment_name="${2:-strapi}"
    local port="${3:-1337}"
    local db_name="${4:-strapi_db}"
    
    strapi_log_info "Preparing deployment for Docker..."
    
    # 1. Read package.json to understand dependencies
    if [ ! -f "$deployment_dir/package.json" ]; then
        strapi_log_error "package.json not found!"
        return 1
    fi
    
    local strapi_version=$(grep -oP '"@strapi/strapi":\s*"\K[^"]+' "$deployment_dir/package.json")
    strapi_log_info "Detected Strapi version: $strapi_version"
    
    # 2. Update package.json name
    sed -i "s/\"name\": \".*\"/\"name\": \"$deployment_name\"/" "$deployment_dir/package.json"
    
    # 3. Generate unique UUID for this deployment
    local new_uuid=$(strapi_generate_uuid)
    sed -i "s/\"uuid\": \".*\"/\"uuid\": \"$new_uuid\"/" "$deployment_dir/package.json"
    
    strapi_log_success "package.json updated for deployment"
    
    # 4. Create deployment-specific .env
    strapi_create_env_file "$deployment_dir" "$deployment_name" "$port" "$db_name"
    
    # 5. Build admin panel (if in development mode)
    if [ -d "$deployment_dir/node_modules" ]; then
        strapi_log_info "Building Strapi admin panel..."
        (cd "$deployment_dir" && npm run build 2>&1 | tail -20) || {
            strapi_log_warning "Build skipped (will build in Docker)"
        }
    fi
    
    strapi_log_success "Deployment prepared for dockerization"
    return 0
}

strapi_configure_for_docker() {
    local deployment_dir="${1}"
    local deployment_name="${2}"
    local port="${3:-1337}"
    local db_name="${4:-strapi}"
    
    if [ -z "$deployment_dir" ]; then
        strapi_log_error "Deployment directory is required"
        return 1
    fi
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_dir"
        return 1
    fi
    
    # Extract deployment name from path if not provided
    if [ -z "$deployment_name" ]; then
        deployment_name=$(basename "$deployment_dir")
    fi
    
    strapi_log_info "Configuring deployment for Docker..."
    
    # Create all configuration files
    strapi_configure_database "$deployment_dir"
    strapi_configure_server "$deployment_dir"
    strapi_configure_admin "$deployment_dir"
    strapi_configure_middlewares "$deployment_dir"
    
    # Only create .env if it doesn't exist (strapi_prepare_for_docker might have created it)
    if [ ! -f "$deployment_dir/.env" ]; then
        strapi_create_env_file "$deployment_dir" "$deployment_name" "$port" "$db_name"
    else
        strapi_log_info ".env already exists, skipping..."
    fi
    
    strapi_create_dockerfile "$deployment_dir"
    strapi_create_dockerignore "$deployment_dir"
    
    strapi_log_success "Docker configuration complete!"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Fast Build - Prebuild Locally
# ═══════════════════════════════════════════════════════════════════════════════

strapi_prebuild_deployment() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_dir"
        return 1
    fi
    
    strapi_log_info "╔════════════════════════════════════════════════════════════════════╗"
    strapi_log_info "║              FAST BUILD - Local Prebuild                          ║"
    strapi_log_info "╚════════════════════════════════════════════════════════════════════╝"
    strapi_log_info ""
    strapi_log_info "Building Strapi locally (faster than Docker build)..."
    strapi_log_info "Location: $deployment_dir"
    strapi_log_info ""
    
    cd "$deployment_dir" || return 1
    
    # Step 1: Install dependencies
    if [ ! -d "node_modules" ]; then
        strapi_log_info "[1/2] Installing dependencies..."
        if [ -f "pnpm-lock.yaml" ]; then
            corepack enable && pnpm install --frozen-lockfile || return 1
        elif [ -f "package-lock.json" ]; then
            npm ci --prefer-offline --no-audit || return 1
        else
            npm install --prefer-offline --no-audit || return 1
        fi
        strapi_log_success "Dependencies installed ✓"
    else
        strapi_log_info "[1/2] Dependencies already installed, skipping..."
    fi
    
    # Step 2: Build admin panel
    strapi_log_info "[2/2] Building Strapi admin panel..."
    npm run build || {
        strapi_log_error "Build failed!"
        return 1
    }
    strapi_log_success "Admin panel built ✓"
    
    cd - > /dev/null
    
    strapi_log_success ""
    strapi_log_success "╔════════════════════════════════════════════════════════════════════╗"
    strapi_log_success "║          Prebuild Complete! Ready for Fast Docker Build          ║"
    strapi_log_success "╚════════════════════════════════════════════════════════════════════╝"
    strapi_log_info ""
    strapi_log_info "Next: Docker will use pre-built files (much faster!)"
    
    return 0
}

# ═══════════════════════════════════════════════════════════════════════════════
# Post-Deployment Health Checks
# ═══════════════════════════════════════════════════════════════════════════════

strapi_health_check_api() {
    local url="${1:-http://localhost:1337}"
    local max_attempts="${2:-30}"
    local wait_time="${3:-2}"
    
    strapi_log_info "Checking API health at $url..."
    
    for ((i=1; i<=max_attempts; i++)); do
        if curl -sf "$url/_health" >/dev/null 2>&1 || \
           curl -sf "$url/admin" >/dev/null 2>&1 || \
           curl -sf "$url" >/dev/null 2>&1; then
            strapi_log_success "API is responding! (attempt $i/$max_attempts)"
            return 0
        fi
        
        if [ $i -lt $max_attempts ]; then
            echo -ne "\r${INFO_COLOR}[STRAPI INFO]${NC} Waiting for API... ($i/$max_attempts)"
            sleep $wait_time
        fi
    done
    
    echo ""
    strapi_log_error "API health check failed after $max_attempts attempts"
    return 1
}

strapi_health_check_admin() {
    local url="${1:-http://localhost:1337/admin}"
    
    strapi_log_info "Checking admin panel at $url..."
    
    local response=$(curl -sL -w "%{http_code}" -o /dev/null "$url")
    
    if [ "$response" = "200" ] || [ "$response" = "301" ] || [ "$response" = "302" ]; then
        strapi_log_success "Admin panel is accessible (HTTP $response)"
        return 0
    else
        strapi_log_error "Admin panel not accessible (HTTP $response)"
        return 1
    fi
}

strapi_health_check_database() {
    local container_name="${1:-postgres}"
    local db_name="${2:-strapi}"
    
    strapi_log_info "Checking database connection..."
    
    if ! docker ps --format '{{.Names}}' | grep -q "^$container_name$"; then
        strapi_log_warning "Database container '$container_name' not running"
        return 1
    fi
    
    if docker exec "$container_name" psql -U strapi -d "$db_name" -c '\dt' >/dev/null 2>&1; then
        local table_count=$(docker exec "$container_name" psql -U strapi -d "$db_name" -t -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public'" 2>/dev/null | tr -d ' ')
        strapi_log_success "Database connected ($table_count tables found)"
        return 0
    else
        strapi_log_error "Database connection failed"
        return 1
    fi
}

strapi_full_health_check() {
    local deployment_name="$1"
    local port="${2:-1337}"
    local db_name="${3:-strapi}"
    
    strapi_log_info "Running full health check for: $deployment_name"
    
    echo ""
    strapi_health_check_database "postgres" "$db_name"
    echo ""
    strapi_health_check_api "http://localhost:$port"
    echo ""
    strapi_health_check_admin "http://localhost:$port/admin"
    echo ""
    
    strapi_log_success "Health check complete!"
}

# ═══════════════════════════════════════════════════════════════════════════════
# Backup and Rollback System
# ═══════════════════════════════════════════════════════════════════════════════

strapi_backup_deployment() {
    local deployment_name="$1"
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    local backup_dir="$STRAPI_DEPLOYMENTS_DIR/.backups"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_name"
        return 1
    fi
    
    mkdir -p "$backup_dir"
    
    local timestamp=$(date +%Y%m%d_%H%M%S)
    local backup_name="${deployment_name}_${timestamp}"
    local backup_path="$backup_dir/$backup_name"
    
    strapi_log_info "Creating backup: $backup_name"
    
    cp -r "$deployment_dir" "$backup_path"
    
    if [ $? -eq 0 ]; then
        # Keep only last 5 backups per deployment
        ls -t "$backup_dir" | grep "^${deployment_name}_" | tail -n +6 | xargs -I {} rm -rf "$backup_dir/{}" 2>/dev/null
        
        strapi_log_success "Backup created: $backup_path"
        return 0
    else
        strapi_log_error "Backup failed"
        return 1
    fi
}

strapi_list_backups() {
    local deployment_name="$1"
    local backup_dir="$STRAPI_DEPLOYMENTS_DIR/.backups"
    
    if [ ! -d "$backup_dir" ]; then
        strapi_log_warning "No backups found"
        return 1
    fi
    
    strapi_log_info "Available backups:"
    echo ""
    
    local backups=$(ls -t "$backup_dir" | grep "^${deployment_name}_" 2>/dev/null)
    
    if [ -z "$backups" ]; then
        echo "  No backups found for: $deployment_name"
        return 1
    fi
    
    local index=1
    while IFS= read -r backup; do
        local size=$(du -sh "$backup_dir/$backup" 2>/dev/null | cut -f1)
        echo "  $index) $backup ($size)"
        ((index++))
    done <<< "$backups"
    
    echo ""
}

strapi_rollback_deployment() {
    local deployment_name="$1"
    local backup_index="${2:-1}"
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    local backup_dir="$STRAPI_DEPLOYMENTS_DIR/.backups"
    
    if [ ! -d "$backup_dir" ]; then
        strapi_log_error "No backups available"
        return 1
    fi
    
    # Get backup by index
    local backup_name=$(ls -t "$backup_dir" | grep "^${deployment_name}_" | sed -n "${backup_index}p")
    
    if [ -z "$backup_name" ]; then
        strapi_log_error "Backup #$backup_index not found"
        return 1
    fi
    
    local backup_path="$backup_dir/$backup_name"
    
    strapi_log_warning "Rolling back to: $backup_name"
    read -p "This will replace current deployment. Continue? (yes/no): " confirm
    
    if [ "$confirm" != "yes" ]; then
        strapi_log_info "Rollback cancelled"
        return 1
    fi
    
    # Create emergency backup of current state
    if [ -d "$deployment_dir" ]; then
        strapi_log_info "Creating emergency backup..."
        strapi_backup_deployment "$deployment_name"
    fi
    
    # Restore from backup
    rm -rf "$deployment_dir"
    cp -r "$backup_path" "$deployment_dir"
    
    if [ $? -eq 0 ]; then
        strapi_log_success "Rollback complete!"
        return 0
    else
        strapi_log_error "Rollback failed"
        return 1
    fi
}

# ═══════════════════════════════════════════════════════════════════════════════
# Deployment Lifecycle Management
# ═══════════════════════════════════════════════════════════════════════════════
# Manage individual deployments using their isolated docker-compose.yml
# All operations use: docker compose -f <deployment>/docker-compose.yml
# ═══════════════════════════════════════════════════════════════════════════════

strapi_deployment_start() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_name"
        return 1
    fi
    
    if [ ! -f "$deployment_dir/docker-compose.yml" ]; then
        strapi_log_error "docker-compose.yml not found in deployment"
        strapi_log_info "This deployment may not be configured yet"
        return 1
    fi
    
    strapi_log_info "Starting deployment: $deployment_name"
    
    cd "$deployment_dir" || return 1
    docker compose up -d
    local result=$?
    cd - > /dev/null
    
    if [ $result -eq 0 ]; then
        strapi_log_success "Deployment started!"
        return 0
    else
        strapi_log_error "Failed to start deployment"
        return 1
    fi
}

strapi_deployment_stop() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_name"
        return 1
    fi
    
    if [ ! -f "$deployment_dir/docker-compose.yml" ]; then
        strapi_log_error "docker-compose.yml not found"
        return 1
    fi
    
    strapi_log_info "Stopping deployment: $deployment_name"
    
    cd "$deployment_dir" || return 1
    docker compose stop
    local result=$?
    cd - > /dev/null
    
    if [ $result -eq 0 ]; then
        strapi_log_success "Deployment stopped!"
        return 0
    else
        strapi_log_error "Failed to stop deployment"
        return 1
    fi
}

strapi_deployment_restart() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_name"
        return 1
    fi
    
    if [ ! -f "$deployment_dir/docker-compose.yml" ]; then
        strapi_log_error "docker-compose.yml not found"
        return 1
    fi
    
    strapi_log_info "Restarting deployment: $deployment_name"
    
    cd "$deployment_dir" || return 1
    docker compose restart
    local result=$?
    cd - > /dev/null
    
    if [ $result -eq 0 ]; then
        strapi_log_success "Deployment restarted!"
        return 0
    else
        strapi_log_error "Failed to restart deployment"
        return 1
    fi
}

strapi_deployment_rebuild() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_name"
        return 1
    fi
    
    if [ ! -f "$deployment_dir/docker-compose.yml" ]; then
        strapi_log_error "docker-compose.yml not found"
        return 1
    fi
    
    strapi_log_info "Rebuilding deployment: $deployment_name"
    
    # Create backup first
    strapi_backup_deployment "$deployment_name"
    
    cd "$deployment_dir" || return 1
    
    strapi_log_info "Building Docker image..."
    if ! DOCKER_BUILDKIT=1 docker compose build --no-cache; then
        strapi_log_error "Build failed!"
        cd - > /dev/null
        return 1
    fi
    
    strapi_log_info "Recreating container..."
    docker compose up -d --force-recreate
    local result=$?
    cd - > /dev/null
    
    if [ $result -eq 0 ]; then
        strapi_log_success "Deployment rebuilt successfully!"
        return 0
    else
        strapi_log_error "Failed to rebuild deployment"
        return 1
    fi
}

strapi_deployment_remove() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_name"
        return 1
    fi
    
    strapi_log_warning "This will:"
    strapi_log_warning "  1. Stop and remove Docker containers"
    strapi_log_warning "  2. Remove Docker images"
    strapi_log_warning "  3. DELETE the entire deployment directory"
    strapi_log_warning "  (Uploads and database data will be preserved in volumes)"
    echo ""
    read -p "Are you absolutely sure? Type 'DELETE' to confirm: " confirm
    
    if [ "$confirm" != "DELETE" ]; then
        strapi_log_info "Cancelled"
        return 1
    fi
    
    # Create final backup
    strapi_log_info "Creating final backup..."
    strapi_backup_deployment "$deployment_name"
    
    # Stop and remove containers
    if [ -f "$deployment_dir/docker-compose.yml" ]; then
        strapi_log_info "Removing Docker containers..."
        cd "$deployment_dir" || return 1
        docker compose down --rmi local
        cd - > /dev/null
    fi
    
    # Remove deployment directory
    strapi_log_info "Removing deployment directory..."
    rm -rf "$deployment_dir"
    
    strapi_log_success "Deployment removed: $deployment_name"
    strapi_log_info "Backup preserved in: $STRAPI_DEPLOYMENTS_DIR/.backups/"
    
    return 0
}

strapi_deployment_logs() {
    local deployment_name="${1}"
    local follow="${2:-yes}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local container_name="strapi_${deployment_name}"
    
    if ! docker ps -a --format '{{.Names}}' | grep -q "^${container_name}$"; then
        strapi_log_error "Container not found: $container_name"
        return 1
    fi
    
    strapi_log_info "Viewing logs for: $deployment_name"
    strapi_log_warning "Press Ctrl+C to exit"
    echo ""
    
    if [ "$follow" = "yes" ]; then
        docker logs -f "$container_name"
    else
        docker logs "$container_name" --tail 100
    fi
}

strapi_deployment_status() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    local container_name="strapi_${deployment_name}"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_name"
        return 1
    fi
    
    echo ""
    strapi_log_info "═══════════════════════════════════════════"
    strapi_log_info "  Deployment Status: $deployment_name"
    strapi_log_info "═══════════════════════════════════════════"
    echo ""
    
    # Read config from .env
    local port="?"
    local domain="?"
    local db_name="?"
    local node_env="?"
    
    if [ -f "$deployment_dir/.env" ]; then
        port=$(grep "^PORT=" "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
        db_name=$(grep "^DATABASE_NAME=" "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
        node_env=$(grep "^NODE_ENV=" "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
    fi
    
    if [ -f "$deployment_dir/docker-compose.yml" ]; then
        domain=$(grep "Host(" "$deployment_dir/docker-compose.yml" 2>/dev/null | head -1 | grep -oP 'Host\(\`\K[^`]+')
    fi
    
    echo "Configuration:"
    echo "  Port:        $port"
    echo "  Domain:      $domain"
    echo "  Database:    $db_name"
    echo "  Environment: $node_env"
    echo ""
    
    # Container status
    if docker ps --format '{{.Names}}' | grep -q "^${container_name}$"; then
        echo -e "${SUCCESS_COLOR}Container Status: RUNNING ✓${NC}"
        
        local status=$(docker inspect --format='{{.State.Status}}' "$container_name" 2>/dev/null)
        local health=$(docker inspect --format='{{.State.Health.Status}}' "$container_name" 2>/dev/null)
        local uptime=$(docker inspect --format='{{.State.StartedAt}}' "$container_name" 2>/dev/null)
        
        echo "  Status:  $status"
        echo "  Health:  $health"
        echo "  Started: $uptime"
    elif docker ps -a --format '{{.Names}}' | grep -q "^${container_name}$"; then
        echo -e "${WARNING_COLOR}Container Status: STOPPED${NC}"
    else
        echo -e "${ERROR_COLOR}Container Status: NOT CREATED${NC}"
    fi
    
    echo ""
    
    # Files
    echo "Files:"
    echo "  Directory:      $deployment_dir"
    echo "  Compose:        $([ -f "$deployment_dir/docker-compose.yml" ] && echo "✓" || echo "✗")"
    echo "  Dockerfile:     $([ -f "$deployment_dir/Dockerfile" ] && echo "✓" || echo "✗")"
    echo "  Environment:    $([ -f "$deployment_dir/.env" ] && echo "✓" || echo "✗")"
    echo ""
    
    return 0
}

# ═══════════════════════════════════════════════════════════════════════════════
# Isolated Docker Compose - Traefik Integration
# ═══════════════════════════════════════════════════════════════════════════════
# Philosophy: NEVER touch main docker-compose.yml
# Each deployment gets its own docker-compose.yml with Traefik labels
# ═══════════════════════════════════════════════════════════════════════════════

strapi_create_isolated_compose_file() {
    local deployment_name="${1}"
    local domain="${2}"
    local expose_port="${3:-no}"
    local port="${4:-1337}"
    local db_name="${5:-strapi_${deployment_name}}"
    
    if [ -z "$deployment_name" ] || [ -z "$domain" ]; then
        strapi_log_error "Deployment name and domain are required"
        return 1
    fi
    
    local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment_name"
    
    if [ ! -d "$deployment_dir" ]; then
        strapi_log_error "Deployment not found: $deployment_dir"
        return 1
    fi
    
    strapi_log_info "Creating isolated docker-compose.yml for $deployment_name..."
    
    # Determine NODE_ENV from deployment .env
    local node_env="production"
    if [ -f "$deployment_dir/.env" ]; then
        node_env=$(grep -E '^NODE_ENV=' "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
        node_env=${node_env:-production}
    fi
    
    # Create docker-compose.yml inside deployment directory
    cat > "$deployment_dir/docker-compose.yml" << EOF
# ═══════════════════════════════════════════════════════════════════════════════
# Strapi Deployment: ${deployment_name}
# Domain: ${domain}
# Auto-generated by Strapi Manager CLI
# ═══════════════════════════════════════════════════════════════════════════════

version: '3.8'

services:
  strapi:
    build:
      context: .
      dockerfile: Dockerfile
      network: host
    container_name: strapi_${deployment_name}
    restart: unless-stopped
    
    env_file:
      - .env
EOF

    # Add ports only if expose_port is yes
    if [ "$expose_port" = "yes" ]; then
        cat >> "$deployment_dir/docker-compose.yml" << EOF
    
    ports:
      - "${port}:1337"
EOF
    fi

    cat >> "$deployment_dir/docker-compose.yml" << EOF
    
    volumes:
EOF

    if [ "${node_env}" = "development" ]; then
        cat >> "$deployment_dir/docker-compose.yml" << EOF
      # Development mode: mount full project for hot-reload
      - .:/app:rw
      - ./public/uploads:/app/public/uploads
      - /app/node_modules  # Prevent overwriting
      - /app/.tmp  # Use container's .tmp (with correct permissions)
EOF
    else
        cat >> "$deployment_dir/docker-compose.yml" << EOF
      # Production mode: only mount uploads and .tmp
      - ./public/uploads:/app/public/uploads
      - /app/.tmp  # Use container's .tmp (with correct permissions)
EOF
    fi

    cat >> "$deployment_dir/docker-compose.yml" << EOF
    
    networks:
      - ignitestack-network
    
    labels:
      # Traefik Configuration
      - "traefik.enable=true"
      
      # HTTP Router
      - "traefik.http.routers.strapi-${deployment_name}.rule=Host(\`${domain}\`)"
      - "traefik.http.routers.strapi-${deployment_name}.entrypoints=web"
      - "traefik.http.routers.strapi-${deployment_name}.middlewares=redirect-to-https@docker"
      
      # HTTPS Router
      - "traefik.http.routers.strapi-${deployment_name}-secure.rule=Host(\`${domain}\`)"
      - "traefik.http.routers.strapi-${deployment_name}-secure.entrypoints=websecure"
      - "traefik.http.routers.strapi-${deployment_name}-secure.tls=true"
      - "traefik.http.routers.strapi-${deployment_name}-secure.tls.certresolver=letsencrypt"
      
      # Service Configuration
      - "traefik.http.services.strapi-${deployment_name}.loadbalancer.server.port=1337"
      
      # CORS & Security Headers
      - "traefik.http.middlewares.strapi-${deployment_name}-headers.headers.accesscontrolallowmethods=GET,POST,PUT,DELETE,OPTIONS"
      - "traefik.http.middlewares.strapi-${deployment_name}-headers.headers.accesscontrolalloworiginlist=https://${domain}"
      - "traefik.http.middlewares.strapi-${deployment_name}-headers.headers.accesscontrolallowcredentials=true"
      - "traefik.http.routers.strapi-${deployment_name}-secure.middlewares=strapi-${deployment_name}-headers"
    
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://127.0.0.1:1337/_health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

networks:
  ignitestack-network:
    external: true
EOF
    
    strapi_log_success "Isolated docker-compose.yml created!"
    strapi_log_info "Location: $deployment_dir/docker-compose.yml"
    strapi_log_info "Domain: https://${domain}"
    if [ "$expose_port" = "yes" ]; then
        strapi_log_info "Direct access: http://localhost:${port}"
    else
        strapi_log_info "Access: Traefik-only (via domain)"
    fi
    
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
# Main Menu - Redesigned for Simplicity
# ═══════════════════════════════════════════════════════════════════════════════

strapi_manager_menu() {
    while true; do
        clear
        strapi_print_header
        
        echo -e "${INFO_COLOR}New Philosophy: Each deployment is 100% isolated${NC}"
        echo -e "${INFO_COLOR}No modification to main docker-compose.yml ✓${NC}"
        echo ""
        echo -e "${SUCCESS_COLOR}╔══════════════════════════════════════════════════════╗${NC}"
        echo -e "${SUCCESS_COLOR}║           🚀 SMART DEPLOY (RECOMMENDED)             ║${NC}"
        echo -e "${SUCCESS_COLOR}╚══════════════════════════════════════════════════════╝${NC}"
        echo "  1) Create & Deploy New Strapi Instance (All-in-One)"
        echo "     → Downloads, configures, builds, and starts automatically"
        echo ""
        echo -e "${INFO_COLOR}═══ Manage Existing Deployments ═══${NC}"
        echo "  2) List All Deployments"
        echo "  3) View Deployment Status & Info"
        echo "  4) Start Deployment"
        echo "  5) Stop Deployment"
        echo "  6) Restart Deployment"
        echo "  7) View Deployment Logs"
        echo "  8) Rebuild Deployment"
        echo "  9) Remove Deployment"
        echo ""
        echo -e "${WARNING_COLOR}═══ Backup & Recovery ═══${NC}"
        echo " 10) Create Backup"
        echo " 11) List Backups"
        echo " 12) Rollback from Backup"
        echo ""
        echo -e "${INFO_COLOR}═══ Advanced Options ═══${NC}"
        echo " 13) Download Fresh Strapi (Update Template)"
        echo " 14) Run Health Check"
        echo " 15) Generate Security Keys"
        echo ""
        echo "  0) Back to Main Menu"
        echo ""
        
        read -p "Select option: " strapi_choice
        
        case $strapi_choice in
            1)
                # Smart Deploy - All-in-One
                strapi_smart_deploy
                read -p "Press Enter to continue..."
                ;;
            2)
                # List All Deployments
                if [ -d "$STRAPI_DEPLOYMENTS_DIR" ]; then
                    strapi_log_info "═══════════════════════════════════════════"
                    strapi_log_info "  All Deployments"
                    strapi_log_info "═══════════════════════════════════════════"
                    echo ""
                    
                    local deployments=($(ls -1 "$STRAPI_DEPLOYMENTS_DIR" 2>/dev/null | grep -v '^\.' | grep -v '^\.backups$'))
                    
                    if [ ${#deployments[@]} -eq 0 ]; then
                        echo "  No deployments found"
                        echo "  Use option 1 to create your first deployment"
                    else
                        for deployment in "${deployments[@]}"; do
                            local env_file="$STRAPI_DEPLOYMENTS_DIR/$deployment/.env"
                            local compose_file="$STRAPI_DEPLOYMENTS_DIR/$deployment/docker-compose.yml"
                            local port="?"
                            local domain="?"
                            local status="Not Running"
                            
                            if [ -f "$env_file" ]; then
                                port=$(grep "^PORT=" "$env_file" 2>/dev/null | cut -d'=' -f2)
                            fi
                            
                            if [ -f "$compose_file" ]; then
                                domain=$(grep "Host(" "$compose_file" 2>/dev/null | head -1 | grep -oP 'Host\(\`\K[^`]+')
                            fi
                            
                            if docker ps --format '{{.Names}}' | grep -q "^strapi_${deployment}$"; then
                                status="${SUCCESS_COLOR}Running ✓${NC}"
                            elif docker ps -a --format '{{.Names}}' | grep -q "^strapi_${deployment}$"; then
                                status="${WARNING_COLOR}Stopped${NC}"
                            fi
                            
                            echo -e "  ${SUCCESS_COLOR}▸${NC} ${STRAPI_COLOR}$deployment${NC}"
                            echo -e "    Domain: $domain | Port: $port"
                            echo -e "    Status: $status"
                            echo ""
                        done
                    fi
                else
                    strapi_log_warning "No deployments directory found"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            3)
                # View Deployment Status
                deployment=$(strapi_select_deployment "Select deployment to view status")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_deployment_status "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            4)
                # Start Deployment
                deployment=$(strapi_select_deployment "Select deployment to start")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_deployment_start "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            5)
                # Stop Deployment
                deployment=$(strapi_select_deployment "Select deployment to stop")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_deployment_stop "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            6)
                # Restart Deployment
                deployment=$(strapi_select_deployment "Select deployment to restart")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_deployment_restart "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            7)
                # View Logs
                deployment=$(strapi_select_deployment "Select deployment to view logs")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_deployment_logs "$deployment" "yes"
                fi
                ;;
            8)
                # Rebuild Deployment
                deployment=$(strapi_select_deployment "Select deployment to rebuild")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_deployment_rebuild "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            9)
                # Remove Deployment
                deployment=$(strapi_select_deployment "Select deployment to remove")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_deployment_remove "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            10)
                # Create Backup
                deployment=$(strapi_select_deployment "Select deployment to backup")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_backup_deployment "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            11)
                # List Backups
                deployment=$(strapi_select_deployment "Select deployment to list backups")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_list_backups "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            12)
                # Rollback from Backup
                deployment=$(strapi_select_deployment "Select deployment to rollback")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_list_backups "$deployment"
                    echo ""
                    read -p "Backup number to restore: " backup_index
                    
                    if [ -n "$backup_index" ]; then
                        strapi_rollback_deployment "$deployment" "$backup_index"
                    fi
                fi
                
                read -p "Press Enter to continue..."
                ;;
            13)
                # Download Fresh Strapi
                read -p "Strapi version (default: $STRAPI_DEFAULT_VERSION): " version
                version=${version:-$STRAPI_DEFAULT_VERSION}
                
                read -p "Use TypeScript? (yes/no, default: yes): " ts
                ts=${ts:-yes}
                
                strapi_download_fresh "$version" "$ts"
                
                read -p "Press Enter to continue..."
                ;;
            14)
                # Health Check
                deployment=$(strapi_select_deployment "Select deployment for health check")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    read port db_name db_user db_pass <<< $(strapi_get_deployment_info "$deployment")
                    echo ""
                    strapi_full_health_check "$deployment" "$port" "$db_name"
                fi
                
                echo ""
                read -p "Press Enter to continue..."
                ;;
            15)
                # Generate Security Keys
                strapi_log_info "Generating new security keys..."
                echo ""
                echo "APP_KEY_1=$(strapi_generate_secret)"
                echo "APP_KEY_2=$(strapi_generate_secret)"
                echo "APP_KEY_3=$(strapi_generate_secret)"
                echo "APP_KEY_4=$(strapi_generate_secret)"
                echo "ADMIN_JWT_SECRET=$(strapi_generate_secret)"
                echo "API_TOKEN_SALT=$(strapi_generate_secret)"
                echo "TRANSFER_TOKEN_SALT=$(strapi_generate_secret)"
                echo "JWT_SECRET=$(strapi_generate_secret)"
                echo ""
                strapi_log_warning "Copy these to your .env file manually"
                
                read -p "Press Enter to continue..."
                ;;
            0)
                strapi_log_info "Returning to main menu..."
                break
                ;;
            *)
                strapi_log_error "Invalid option"
                read -p "Press Enter to continue..."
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
