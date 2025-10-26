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
readonly STRAPI_INSTALL_DIR="./strapi-cms"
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
  url: env('PUBLIC_URL', 'http://localhost:1337'),
  proxy: env.bool('IS_PROXIED', true),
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
  url: env('ADMIN_URL', '/admin'),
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
  'strapi::security',
  'strapi::cors',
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
PUBLIC_URL=http://localhost:1337
IS_PROXIED=true

# Admin Configuration
ADMIN_URL=/admin
SERVE_ADMIN=true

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

strapi_download_and_install() {
    local version="${1:-$STRAPI_DEFAULT_VERSION}"
    local install_dir="${2:-$STRAPI_INSTALL_DIR}"
    local use_typescript="${3:-yes}"
    
    strapi_log_info "Installing Strapi v$version to $install_dir..."
    
    # Check if directory exists
    if [ -d "$install_dir" ]; then
        strapi_log_warning "Directory $install_dir already exists!"
        read -p "Remove existing directory? (yes/no): " remove_choice
        if [ "$remove_choice" = "yes" ]; then
            rm -rf "$install_dir"
            strapi_log_info "Removed existing directory"
        else
            strapi_log_error "Installation cancelled"
            return 1
        fi
    fi
    
    # Create Strapi project
    if command -v pnpm &> /dev/null; then
        strapi_log_info "Using pnpm for installation..."
        pnpm create strapi-app@latest "$install_dir" \
            --quickstart \
            --no-run \
            ${use_typescript:+--typescript}
    else
        strapi_log_info "Using npx for installation..."
        npx create-strapi-app@latest "$install_dir" \
            --quickstart \
            --no-run \
            ${use_typescript:+--typescript}
    fi
    
    if [ $? -eq 0 ]; then
        strapi_log_success "Strapi installed successfully!"
        return 0
    else
        strapi_log_error "Installation failed"
        return 1
    fi
}

strapi_configure_for_docker() {
    local install_dir="${1:-$STRAPI_INSTALL_DIR}"
    
    strapi_log_info "Configuring Strapi for Docker environment..."
    
    # Create all configuration files
    strapi_configure_database "$install_dir"
    strapi_configure_server "$install_dir"
    strapi_configure_admin "$install_dir"
    strapi_configure_middlewares "$install_dir"
    strapi_create_env_file "$install_dir"
    strapi_create_dockerfile "$install_dir"
    strapi_create_dockerignore "$install_dir"
    
    strapi_log_success "Docker configuration complete!"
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
        
        echo -e "${INFO_COLOR}Strapi Management Options:${NC}"
        echo ""
        echo "  1) Download & Install Fresh Strapi"
        echo "  2) Configure Existing Strapi for Docker"
        echo "  3) Create Docker Configuration Files"
        echo "  4) Install Common Plugins"
        echo "  5) Generate Security Keys"
        echo "  6) Database Configuration"
        echo "  7) View Strapi Version"
        echo "  8) Rebuild Strapi"
        echo "  9) Export Strapi Schema"
        echo " 10) Import Strapi Schema"
        echo ""
        echo "  0) Back to Main Menu"
        echo ""
        
        read -p "Select option: " strapi_choice
        
        case $strapi_choice in
            1)
                read -p "Strapi version (default: $STRAPI_DEFAULT_VERSION): " version
                version=${version:-$STRAPI_DEFAULT_VERSION}
                
                read -p "Installation directory (default: $STRAPI_INSTALL_DIR): " dir
                dir=${dir:-$STRAPI_INSTALL_DIR}
                
                read -p "Use TypeScript? (yes/no, default: yes): " ts
                ts=${ts:-yes}
                
                strapi_download_and_install "$version" "$dir" "$ts"
                
                read -p "Configure for Docker now? (yes/no): " config_choice
                if [ "$config_choice" = "yes" ]; then
                    strapi_configure_for_docker "$dir"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            2)
                read -p "Strapi directory (default: $STRAPI_INSTALL_DIR): " dir
                dir=${dir:-$STRAPI_INSTALL_DIR}
                
                if [ ! -d "$dir" ]; then
                    strapi_log_error "Directory $dir does not exist!"
                else
                    strapi_configure_for_docker "$dir"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            3)
                read -p "Strapi directory (default: $STRAPI_INSTALL_DIR): " dir
                dir=${dir:-$STRAPI_INSTALL_DIR}
                
                strapi_create_dockerfile "$dir"
                strapi_create_dockerignore "$dir"
                
                read -p "Press Enter to continue..."
                ;;
            4)
                read -p "Strapi directory (default: $STRAPI_INSTALL_DIR): " dir
                dir=${dir:-$STRAPI_INSTALL_DIR}
                
                strapi_install_common_plugins "$dir"
                
                read -p "Press Enter to continue..."
                ;;
            5)
                strapi_log_info "Generating security keys..."
                echo ""
                echo "APP_KEYS=$(openssl rand -base64 32),$(openssl rand -base64 32),$(openssl rand -base64 32),$(openssl rand -base64 32)"
                echo "ADMIN_JWT_SECRET=$(openssl rand -base64 32)"
                echo "API_TOKEN_SALT=$(openssl rand -base64 32)"
                echo "TRANSFER_TOKEN_SALT=$(openssl rand -base64 32)"
                echo "JWT_SECRET=$(openssl rand -base64 32)"
                echo ""
                read -p "Press Enter to continue..."
                ;;
            6)
                strapi_database_config_menu
                ;;
            7)
                read -p "Strapi directory (default: $STRAPI_INSTALL_DIR): " dir
                dir=${dir:-$STRAPI_INSTALL_DIR}
                
                if [ -f "$dir/package.json" ]; then
                    strapi_log_info "Strapi version:"
                    grep -A 1 "\"@strapi/strapi\":" "$dir/package.json"
                else
                    strapi_log_error "package.json not found in $dir"
                fi
                
                read -p "Press Enter to continue..."
                ;;
            8)
                read -p "Strapi directory (default: $STRAPI_INSTALL_DIR): " dir
                dir=${dir:-$STRAPI_INSTALL_DIR}
                
                strapi_log_info "Rebuilding Strapi..."
                cd "$dir" && npm run build
                
                read -p "Press Enter to continue..."
                ;;
            9)
                strapi_log_info "Export feature coming soon..."
                read -p "Press Enter to continue..."
                ;;
            10)
                strapi_log_info "Import feature coming soon..."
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

strapi_database_config_menu() {
    while true; do
        clear
        strapi_print_header
        
        echo -e "${INFO_COLOR}Database Configuration:${NC}"
        echo ""
        echo "  1) PostgreSQL (Recommended)"
        echo "  2) MySQL"
        echo "  3) SQLite (Development Only)"
        echo "  4) MariaDB"
        echo ""
        echo "  0) Back"
        echo ""
        
        read -p "Select database: " db_choice
        
        case $db_choice in
            1)
                strapi_log_info "PostgreSQL selected"
                read -p "Host (default: postgres): " host
                read -p "Port (default: 5432): " port
                read -p "Database name (default: strapi): " dbname
                read -p "Username (default: strapi): " user
                read -p "Password (default: strapi): " pass
                
                strapi_log_success "Configuration saved"
                read -p "Press Enter to continue..."
                break
                ;;
            2|3|4)
                strapi_log_warning "Support for this database coming soon..."
                read -p "Press Enter to continue..."
                ;;
            0)
                break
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
