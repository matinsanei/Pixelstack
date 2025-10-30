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
    local port="${3:-1337}"
    local db_name="${4:-strapi_db}"
    local db_user="${5:-strapi}"
    local db_pass="${6:-strapi}"
    local node_env="${7:-development}"
    
    strapi_log_info "Creating intelligent environment file..."
    strapi_log_info "Deployment: $deployment_name | Port: $port | DB: $db_name"
    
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
URL=http://localhost:$port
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
DATABASE_CLIENT=postgres
DATABASE_HOST=postgres
DATABASE_PORT=5432
DATABASE_NAME=$db_name
DATABASE_USERNAME=$db_user
DATABASE_PASSWORD=$db_pass
DATABASE_SSL=false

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
    
    strapi_log_info "Creating optimized Dockerfile..."
    
    cat > "$install_dir/Dockerfile" << 'EOF'
# ═══════════════════════════════════════════════════════════════════════════════
# Strapi Production Dockerfile - Optimized Build
# Supports both modes:
#   1. Normal Build: All deps installed in Docker (CI/Production ready)
#   2. Fast Build: Use pre-built node_modules from host (Dev/Testing)
# ═══════════════════════════════════════════════════════════════════════════════

ARG PREBUILD=false

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 1: Dependencies
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS deps

WORKDIR /app

# Install build dependencies (with retry logic for network issues)
RUN apk update --no-cache && \
    apk add --no-cache python3 make g++ || \
    (sleep 5 && apk update --no-cache && apk add --no-cache python3 make g++)

# Copy package files
COPY package.json package-lock.json* pnpm-lock.yaml* ./

# Install dependencies with BuildKit cache mount (speeds up rebuilds)
RUN --mount=type=cache,target=/root/.npm \
    --mount=type=cache,target=/root/.local/share/pnpm/store \
    if [ -f pnpm-lock.yaml ]; then \
      corepack enable && pnpm install --frozen-lockfile; \
    elif [ -f package-lock.json ]; then \
      npm ci --prefer-offline --no-audit; \
    else \
      npm install --prefer-offline --no-audit; \
    fi

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 2: Builder (Build Strapi Admin)
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS builder

WORKDIR /app

ARG PREBUILD

# If PREBUILD=true, copy from host; else copy from deps stage
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NODE_ENV=production

# Build admin panel
RUN npm run build

# ═══════════════════════════════════════════════════════════════════════════════
# Stage 3: Production Runner
# ═══════════════════════════════════════════════════════════════════════════════
FROM node:18-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 strapi

# Copy built application
COPY --from=builder --chown=strapi:nodejs /app ./

USER strapi

EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:1337/_health || exit 1

CMD ["npm", "run", "start"]
EOF
    
    strapi_log_success "Optimized Dockerfile created"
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
# Docker Compose Integration
# ═══════════════════════════════════════════════════════════════════════════════

strapi_remove_from_compose() {
    local deployment_name="${1}"
    
    if [ -z "$deployment_name" ]; then
        strapi_log_error "Deployment name is required"
        return 1
    fi
    
    # Check if service exists between markers
    if ! awk '/# STRAPI_DEPLOYMENTS_START/,/# STRAPI_DEPLOYMENTS_END/' docker-compose.yml | grep -q "^  strapi-${deployment_name}:" 2>/dev/null; then
        strapi_log_warning "Service 'strapi-${deployment_name}' not found in deployment zone"
        return 1
    fi
    
    strapi_log_info "Removing service 'strapi-${deployment_name}' from docker-compose.yml..."
    
    # Backup
    cp docker-compose.yml docker-compose.yml.backup 2>/dev/null || true
    
    # Remove service only from between markers using awk
    awk -v service="  strapi-${deployment_name}:" '
        BEGIN { 
            skip=0
            in_zone=0
        }
        # Track when we enter/exit the strapi zone
        /^# STRAPI_DEPLOYMENTS_START/ { in_zone=1; print; next }
        /^# STRAPI_DEPLOYMENTS_END/ { in_zone=0 }
        
        # Only process removal inside the zone
        in_zone && $0 == service { skip=1; next }
        in_zone && skip && /^  [a-zA-Z]/ { skip=0 }
        in_zone && skip && /^# STRAPI_DEPLOYMENTS_END/ { skip=0 }
        
        !skip { print }
    ' docker-compose.yml > docker-compose.yml.tmp
    
    mv docker-compose.yml.tmp docker-compose.yml
    
    strapi_log_success "Service removed from docker-compose.yml"
    return 0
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
    
    # Ask if this should be the primary Strapi (accessible via nginx)
    echo ""
    strapi_log_info "Should this deployment be accessible via nginx at /strapi/?"
    strapi_log_info "  - YES: nginx will route /strapi/ → this deployment"
    strapi_log_info "  - NO:  accessible only via direct port ($port)"
    echo ""
    read -p "Make this the primary Strapi? (yes/no, default: yes): " is_primary
    is_primary=${is_primary:-yes}
    
    # Determine NODE_ENV from deployment .env (default to production when not set)
    local node_env="production"
    if [ -f "$deployment_dir/.env" ]; then
        node_env=$(grep -E '^NODE_ENV=' "$deployment_dir/.env" 2>/dev/null | cut -d'=' -f2)
        node_env=${node_env:-production}
    fi

    # Create service definition. Prefer using env_file so the deployment's .env controls NODE_ENV and other vars.
    # When NODE_ENV=development, mount the deployment directory for live development (hot-reload).
    local service_def=""
    service_def+=$'  strapi-'"${deployment_name}"$':\n'
    service_def+=$'    build:\n'
    service_def+=$'      context: ./strapi-deployments/'"${deployment_name}"$'\n'
    service_def+=$'      dockerfile: Dockerfile\n'
    service_def+=$'    container_name: ignitestack_strapi_'"${deployment_name}"$'\n'
    service_def+=$'    ports:\n'
    service_def+=$'      - "'"${port}"$':1337"\n'
    service_def+=$'    env_file:\n'
    service_def+=$'      - ./strapi-deployments/'"${deployment_name}"$'/.env\n'
    service_def+=$'    depends_on:\n'
    service_def+=$'      saleor-db:\n'
    service_def+=$'        condition: service_healthy\n'
    
    # Add network with optional alias for nginx routing
    if [ "$is_primary" = "yes" ]; then
        service_def+=$'    networks:\n'
        service_def+=$'      ignitestack-network:\n'
        service_def+=$'        aliases:\n'
        service_def+=$'          - strapi\n'
    else
        service_def+=$'    networks:\n'
        service_def+=$'      - ignitestack-network\n'
    fi
    
    service_def+=$'    volumes:\n'

    if [ "${node_env}" = "development" ]; then
        # Mount full project for live development (but keep uploads mapped separately)
        service_def+=$'      - ./strapi-deployments/'"${deployment_name}"$':/app:rw\n'
        service_def+=$'      - ./strapi-deployments/'"${deployment_name}"$'/public/uploads:/app/public/uploads\n'
    else
        # Production: only mount uploads
        service_def+=$'      - ./strapi-deployments/'"${deployment_name}"$'/public/uploads:/app/public/uploads\n'
    fi

    service_def+=$'    restart: unless-stopped\n'
    service_def+=$'    healthcheck:\n'
    service_def+=$'      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://127.0.0.1:1337/_health"]\n'
    service_def+=$'      interval: 30s\n'
    service_def+=$'      timeout: 10s\n'
    service_def+=$'      retries: 3\n'
    service_def+=$'      start_period: 40s\n'
    
    # Backup docker-compose.yml
    cp docker-compose.yml docker-compose.yml.backup 2>/dev/null || true
    
    # Check if markers exist, if not create them
    if ! grep -q "# STRAPI_DEPLOYMENTS_START" docker-compose.yml; then
        strapi_log_warning "Strapi deployment markers not found in docker-compose.yml"
        strapi_log_info "Adding markers..."
        
        # Add markers before volumes section
        awk '
            /^# =================== Volumes/ {
                print "# ╔════════════════════════════════════════════════════════════════════╗"
                print "# ║  STRAPI DEPLOYMENTS ZONE - Managed by CLI (DO NOT EDIT MANUALLY)  ║"
                print "# ║  Marker ID: STRAPI_DEPLOYMENTS_START                              ║"
                print "# ╚════════════════════════════════════════════════════════════════════╝"
                print "# STRAPI_DEPLOYMENTS_START"
                print ""
                print "# STRAPI_DEPLOYMENTS_END"
                print "# ╚════════════════════════════════════════════════════════════════════╝"
                print ""
            }
            { print }
        ' docker-compose.yml > docker-compose.yml.tmp
        mv docker-compose.yml.tmp docker-compose.yml
    fi
    
    # Check if service already exists between markers
    if awk '/# STRAPI_DEPLOYMENTS_START/,/# STRAPI_DEPLOYMENTS_END/' docker-compose.yml | grep -q "^  strapi-${deployment_name}:" 2>/dev/null; then
        strapi_log_error "Service 'strapi-${deployment_name}' already exists in docker-compose.yml!" >&2
        strapi_log_info "To rebuild, first remove it (option 9) then add again" >&2
        return 1
    fi
    
    # Create temporary file with service definition
    cat > /tmp/strapi-service-$$.yml << EOF
${service_def}
EOF
    
    # Insert service between STRAPI_DEPLOYMENTS_START and STRAPI_DEPLOYMENTS_END markers
    awk -v service_file="/tmp/strapi-service-$$.yml" '
        # Print everything before END marker
        /^# STRAPI_DEPLOYMENTS_END/ {
            # Insert new service before the END marker
            while ((getline line < service_file) > 0) {
                print line
            }
            close(service_file)
            print ""
        }
        # Print all lines
        { print }
    ' docker-compose.yml > docker-compose.yml.tmp
    
    mv docker-compose.yml.tmp docker-compose.yml
    rm -f /tmp/strapi-service-$$.yml
    
    strapi_log_success "Service added to docker-compose.yml (between markers)"
    strapi_log_info "Service name: strapi-${deployment_name}"
    strapi_log_info "Port: $port"
    strapi_log_info "Database: $db_name"
    strapi_log_info ""
    strapi_log_info "Next steps:"
    strapi_log_info "  1. Review docker-compose.yml"
    strapi_log_info "  2. Run option 7 to build & start"
    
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
        echo "  3) Create New Deployment (Smart)"
        echo "  4) List All Deployments"
        echo "  5) Configure Deployment for Docker"
        echo ""
        echo -e "${SUCCESS_COLOR}═══ Step 3: Deploy to Docker ═══${NC}"
        echo "  6) Add Deployment to docker-compose.yml"
        echo "  7) Build & Start Deployment"
        echo "  8) Stop Deployment"
        echo "  9) Remove Deployment"
        echo ""
        echo -e "${INFO_COLOR}═══ Validation & Health ═══${NC}"
        echo " 10) Validate Pre-Deployment (Node, Docker, Port)"
        echo " 11) Run Health Check (API, Admin, DB)"
        echo " 12) View Deployment Logs"
        echo ""
        echo -e "${WARNING_COLOR}═══ Backup & Rollback ═══${NC}"
        echo " 13) Create Backup"
        echo " 14) List Backups"
        echo " 15) Rollback to Backup"
        echo ""
        echo -e "${INFO_COLOR}═══ Management Tools ═══${NC}"
        echo " 16) Install Plugins to Deployment"
        echo " 17) Generate Security Keys"
        echo " 18) Rebuild Deployment"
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
                # Create New Deployment (SMART)
                read -p "Deployment name (e.g., prod, dev, test): " name
                
                # Sanitize input: trim whitespace, remove special chars, lowercase
                name=$(echo "$name" | xargs | tr -cd '[:alnum:]-_' | tr '[:upper:]' '[:lower:]')
                
                if [ -z "$name" ]; then
                    strapi_log_error "Deployment name is required!"
                    strapi_log_info "Name must contain only letters, numbers, hyphens, or underscores"
                    read -p "Press Enter to continue..."
                    continue
                fi
                
                # Validate name format
                if [[ ! "$name" =~ ^[a-z0-9][a-z0-9_-]*$ ]]; then
                    strapi_log_error "Invalid deployment name: '$name'"
                    strapi_log_info "Must start with letter/number, contain only: a-z, 0-9, -, _"
                    read -p "Press Enter to continue..."
                    continue
                fi
                
                strapi_log_info "Sanitized deployment name: '$name'"
                
                read -p "Port number (default: 1337): " port
                port=${port:-1337}
                
                read -p "Database name (default: strapi_$name): " db_name
                db_name=${db_name:-strapi_$name}
                
                read -p "Database user (default: strapi): " db_user
                db_user=${db_user:-strapi}
                
                read -p "Database password (default: strapi): " db_pass
                db_pass=${db_pass:-strapi}
                
                # Create deployment
                strapi_create_deployment "$name"
                
                if [ $? -eq 0 ]; then
                    # Prepare for Docker (updates package.json, creates .env with unique secrets)
                    strapi_prepare_for_docker "$STRAPI_DEPLOYMENTS_DIR/$name" "$name" "$port" "$db_name"
                    
                    # Configure for Docker
                    strapi_configure_for_docker "$STRAPI_DEPLOYMENTS_DIR/$name"
                    
                    # Create initial backup
                    strapi_backup_deployment "$name"
                    
                    strapi_log_success "Deployment '$name' ready!"
                    
                    read -p "Add to docker-compose.yml now? (yes/no): " compose_choice
                    if [ "$compose_choice" = "yes" ]; then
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
                    
                    local deployments=($(ls -1 "$STRAPI_DEPLOYMENTS_DIR" 2>/dev/null | grep -v '^\.' | grep -v '^\.'))
                    
                    if [ ${#deployments[@]} -eq 0 ]; then
                        echo "  No deployments found"
                    else
                        for deployment in "${deployments[@]}"; do
                            local env_file="$STRAPI_DEPLOYMENTS_DIR/$deployment/.env"
                            local port="?"
                            local db_name="?"
                            local created="?"
                            
                            if [ -f "$env_file" ]; then
                                port=$(grep "^PORT=" "$env_file" 2>/dev/null | cut -d'=' -f2)
                                db_name=$(grep "^DATABASE_NAME=" "$env_file" 2>/dev/null | cut -d'=' -f2)
                                created=$(grep "^CREATED_AT=" "$env_file" 2>/dev/null | cut -d'=' -f2)
                            fi
                            
                            echo -e "  ${SUCCESS_COLOR}▸${NC} $deployment"
                            echo "    Port: $port | DB: $db_name"
                            echo "    Created: $created"
                            echo ""
                        done
                    fi
                else
                    strapi_log_warning "No deployments directory found"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            5)
                # Configure Deployment for Docker
                deployment=$(strapi_select_deployment "Select deployment to configure")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_configure_for_docker "$STRAPI_DEPLOYMENTS_DIR/$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            6)
                # Add to docker-compose.yml
                echo ""
                echo -e "${SUCCESS_COLOR}═══════════════════════════════════════════${NC}"
                echo -e "${SUCCESS_COLOR}  Add Deployment to docker-compose.yml${NC}"
                echo -e "${SUCCESS_COLOR}═══════════════════════════════════════════${NC}"
                echo ""
                
                deployment=$(strapi_select_deployment "Select deployment to add to docker-compose")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    # Get info from .env
                    read port db_name db_user db_pass <<< $(strapi_get_deployment_info "$deployment")
                    
                    echo ""
                    echo -e "${INFO_COLOR}═══ Deployment Configuration ═══${NC}"
                    echo "  Name:     $deployment"
                    echo "  Port:     $port"
                    echo "  Database: $db_name"
                    echo "  User:     $db_user"
                    echo ""
                    
                    read -p "Confirm and add to docker-compose.yml? (yes/no): " confirm
                    
                    if [ "$confirm" = "yes" ]; then
                        strapi_add_to_docker_compose "$deployment" "$port" "$db_name"
                    else
                        strapi_log_info "Cancelled"
                    fi
                fi
                
                echo ""
                read -p "Press Enter to continue..."
                ;;
            7)
                # Build & Start Deployment
                echo ""
                echo -e "${SUCCESS_COLOR}═══════════════════════════════════════════${NC}"
                echo -e "${SUCCESS_COLOR}  Build & Start Deployment${NC}"
                echo -e "${SUCCESS_COLOR}═══════════════════════════════════════════${NC}"
                echo ""
                
                deployment=$(strapi_select_deployment "Select deployment to build & start")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    echo ""
                    echo -e "${INFO_COLOR}Select build mode:${NC}"
                    echo "  1) Normal Build  (All in Docker - CI/Production ready)"
                    echo "  2) Fast Build    (Prebuild locally - Much faster for testing)"
                    echo ""
                    read -p "Select mode (1 or 2, default: 1): " build_mode
                    build_mode=${build_mode:-1}
                    
                    case $build_mode in
                        2)
                            # Fast Build: Prebuild locally first
                            strapi_log_info "Fast Build Mode Selected"
                            echo ""
                            
                            # Backup original Dockerfile and use fast version
                            local deployment_dir="$STRAPI_DEPLOYMENTS_DIR/$deployment"
                            cp "$deployment_dir/Dockerfile" "$deployment_dir/Dockerfile.normal" 2>/dev/null || true
                            
                            # Create fast Dockerfile
                            cat > "$deployment_dir/Dockerfile" << 'FASTEOF'
# ═══════════════════════════════════════════════════════════════════════════════
# Strapi Fast Build Dockerfile - No dependencies install needed!
# ═══════════════════════════════════════════════════════════════════════════════

FROM node:18-alpine

WORKDIR /app

ENV NODE_ENV=production

# Create non-root user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 strapi

# Copy everything (already built locally)
COPY --chown=strapi:nodejs . .

USER strapi

EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:1337/_health || exit 1

CMD ["npm", "run", "start"]
FASTEOF
                            
                            # Run prebuild
                            if strapi_prebuild_deployment "$deployment"; then
                                strapi_log_info "Starting Docker build (using fast Dockerfile)..."
                                docker compose build "strapi-$deployment" && \
                                docker compose up -d "strapi-$deployment"
                                
                                # Restore normal Dockerfile
                                if [ -f "$deployment_dir/Dockerfile.normal" ]; then
                                    mv "$deployment_dir/Dockerfile.normal" "$deployment_dir/Dockerfile"
                                fi
                            else
                                strapi_log_error "Prebuild failed! Aborting..."
                                # Restore normal Dockerfile
                                if [ -f "$deployment_dir/Dockerfile.normal" ]; then
                                    mv "$deployment_dir/Dockerfile.normal" "$deployment_dir/Dockerfile"
                                fi
                            fi
                            ;;
                        1|*)
                            # Normal Build: Everything in Docker
                            strapi_log_info "Normal Build Mode Selected"
                            echo ""
                            strapi_log_info "Building and starting: $deployment"
                            DOCKER_BUILDKIT=1 docker compose build "strapi-$deployment" && \
                            docker compose up -d "strapi-$deployment"
                            ;;
                    esac
                fi
                
                echo ""
                read -p "Press Enter to continue..."
                ;;
            8)
                # Stop Deployment
                echo ""
                echo -e "${WARNING_COLOR}═══════════════════════════════════════════${NC}"
                echo -e "${WARNING_COLOR}  Stop Deployment${NC}"
                echo -e "${WARNING_COLOR}═══════════════════════════════════════════${NC}"
                echo ""
                
                deployment=$(strapi_select_deployment "Select deployment to stop")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    echo ""
                    strapi_log_info "Stopping: $deployment"
                    docker compose stop "strapi-$deployment"
                fi
                
                echo ""
                read -p "Press Enter to continue..."
                ;;
            9)
                # Remove Deployment
                deployment=$(strapi_select_deployment "Select deployment to remove")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_log_warning "This will:"
                    strapi_log_warning "  1. Stop & remove Docker container"
                    strapi_log_warning "  2. Remove from docker-compose.yml"
                    strapi_log_warning "  3. Delete deployment directory"
                    echo ""
                    read -p "Are you sure? (yes/no): " confirm
                    
                    if [ "$confirm" = "yes" ]; then
                        # Stop and remove container
                        strapi_log_info "Stopping container..."
                        docker compose stop "strapi-$deployment" 2>/dev/null
                        docker compose rm -f "strapi-$deployment" 2>/dev/null
                        
                        # Remove from docker-compose.yml
                        strapi_log_info "Removing from docker-compose.yml..."
                        strapi_remove_from_compose "$deployment"
                        
                        # Delete directory
                        strapi_log_info "Deleting deployment directory..."
                        rm -rf "$STRAPI_DEPLOYMENTS_DIR/$deployment"
                        
                        strapi_log_success "Deployment completely removed: $deployment"
                    else
                        strapi_log_info "Cancelled"
                    fi
                fi
                
                read -p "Press Enter to continue..."
                ;;
            10)
                # Validate Pre-Deployment
                deployment=$(strapi_select_deployment "Select deployment to validate")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    read port db_name db_user db_pass <<< $(strapi_get_deployment_info "$deployment")
                    strapi_validate_deployment "$STRAPI_DEPLOYMENTS_DIR/$deployment" "$port" "$db_name"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            11)
                # Run Health Check
                echo ""
                echo -e "${INFO_COLOR}═══════════════════════════════════════════${NC}"
                echo -e "${INFO_COLOR}  Health Check${NC}"
                echo -e "${INFO_COLOR}═══════════════════════════════════════════${NC}"
                echo ""
                
                deployment=$(strapi_select_deployment "Select deployment for health check")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    read port db_name db_user db_pass <<< $(strapi_get_deployment_info "$deployment")
                    echo ""
                    strapi_full_health_check "$deployment" "$port" "$db_name"
                fi
                
                echo ""
                read -p "Press Enter to continue..."
                ;;
            12)
                # View Deployment Logs
                echo ""
                echo -e "${INFO_COLOR}═══════════════════════════════════════════${NC}"
                echo -e "${INFO_COLOR}  View Deployment Logs${NC}"
                echo -e "${INFO_COLOR}═══════════════════════════════════════════${NC}"
                echo -e "${WARNING_COLOR}  Press Ctrl+C to exit logs${NC}"
                echo ""
                
                deployment=$(strapi_select_deployment "Select deployment to view logs")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    echo ""
                    strapi_log_info "Showing logs for: $deployment"
                    echo ""
                    docker logs -f "strapi-$deployment" 2>/dev/null || strapi_log_error "Container not running"
                fi
                ;;
            13)
                # Create Backup
                deployment=$(strapi_select_deployment "Select deployment to backup")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_backup_deployment "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            14)
                # List Backups
                deployment=$(strapi_select_deployment "Select deployment to list backups")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_list_backups "$deployment"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            15)
                # Rollback to Backup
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
            16)
                # Install Plugins
                deployment=$(strapi_select_deployment "Select deployment for plugin installation")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    strapi_log_info "Available plugins:"
                    echo "  1) @strapi/plugin-seo"
                    echo "  2) @strapi/plugin-graphql"
                    echo "  3) @strapi/plugin-documentation"
                    echo "  4) @strapi/plugin-i18n"
                    echo "  5) Custom plugin"
                    
                    read -p "Select plugin: " plugin_choice
                    
                    # TODO: Implement plugin installation
                    strapi_log_warning "Feature coming soon..."
                fi
                
                read -p "Press Enter to continue..."
                ;;
            17)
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
            18)
                # Rebuild Deployment
                deployment=$(strapi_select_deployment "Select deployment to rebuild")
                
                if [ $? -eq 0 ] && [ -n "$deployment" ]; then
                    # Create backup first
                    strapi_backup_deployment "$deployment"
                    
                    # Rebuild
                    docker compose build "strapi-$deployment" 2>/dev/null || \
                        strapi_log_error "Not in docker compose yet"
                fi
                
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
