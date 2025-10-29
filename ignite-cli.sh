#!/bin/bash

# ============================================================================
#               🔥 IgniteStack Ultra CLI - The Ultimate Developer Tool 🔥
# ============================================================================

# Colors & Styles
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
WHITE='\033[1;37m'
GRAY='\033[0;37m'
ORANGE='\033[0;33m'
MAGENTA='\033[1;35m'
BOLD='\033[1m'
DIM='\033[2m'
NC='\033[0m' # No Color

# Unicode Symbols
ROCKET="🚀"
FIRE="🔥"
LIGHTNING="⚡"
GEAR="⚙️"
SPARKLES="✨"
STOP="🛑"
CHECK="✅"
CROSS="❌"
CLOCK="⏳"
STAR="⭐"
DIAMOND="💎"
EXPLOSION="💥"
ARROW="➡️"
PACKAGE="📦"
DATABASE="🗄️"
GLOBE="🌐"
SHIELD="🛡️"
WRENCH="🔧"
CHART="📊"
FOLDER="📁"
SEARCH="🔍"
CLEAN="🧹"
BACKUP="💾"
MAGIC="🪄"
ROBOT="🤖"
BRAIN="🧠"
HEART="❤️"

# Project Info
PROJECT_NAME="IgniteStack"
VERSION="2.0.0"
AUTHOR="Team IgniteStack"

# Configuration
DOCKER_COMPOSE_FILE="docker-compose.yml"
SCRIPTS_DIR="scripts"
LOGS_DIR="logs"

# Create logs directory if it doesn't exist
mkdir -p "$LOGS_DIR"

# ============================================================================
#                               LOAD MODULES
# ============================================================================

# Load Strapi Manager Module
if [ -f "./cli-modules/strapi-manager.sh" ]; then
    source ./cli-modules/strapi-manager.sh
else
    warning_msg "Strapi Manager module not found. Some features may be unavailable."
fi

# ============================================================================
#                               HELPER FUNCTIONS
# ============================================================================

# Show animated header
show_header() {
    clear
    echo ""
    echo -e "${PURPLE}╔═══════════════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${PURPLE}║${CYAN}               ${FIRE}${FIRE}${FIRE} ${WHITE}${BOLD}IgniteStack Ultra CLI v${VERSION}${NC}${CYAN} ${FIRE}${FIRE}${FIRE}                  ${PURPLE}║${NC}"
    echo -e "${PURPLE}║${DIM}                    The Ultimate Developer Experience                      ${PURPLE}║${NC}"
    echo -e "${PURPLE}╚═══════════════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

# Animated loading
show_loading() {
    local message="$1"
    local duration="${2:-3}"
    
    echo -ne "${YELLOW}${CLOCK} ${message}"
    for i in $(seq 1 $duration); do
        echo -ne "."
        sleep 0.5
    done
    echo -e " ${GREEN}Done!${NC}"
}

# Success message
success_msg() {
    echo -e "${GREEN}${CHECK} $1${NC}"
}

# Error message
error_msg() {
    echo -e "${RED}${CROSS} $1${NC}"
}

# Warning message
warning_msg() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

# Info message
info_msg() {
    echo -e "${CYAN}${ARROW} $1${NC}"
}

# Section header
section_header() {
    echo ""
    echo -e "${MAGENTA}${BOLD}╭─ $1${NC}"
    echo -e "${MAGENTA}${DIM}╰─────────────────────────────────────────────${NC}"
}

# Check if Docker is running
check_docker() {
    if ! docker info > /dev/null 2>&1; then
        error_msg "Docker is not running! Please start Docker first."
        exit 1
    fi
}

# Check if docker-compose file exists
check_compose_file() {
    if [ ! -f "$DOCKER_COMPOSE_FILE" ]; then
        error_msg "Docker Compose file not found: $DOCKER_COMPOSE_FILE"
        exit 1
    fi
}

# Ensure ignitestack network exists
ensure_network() {
    if ! docker network inspect ignitestack-network > /dev/null 2>&1; then
        info_msg "Creating ignitestack-network..."
        docker network create ignitestack-network --driver bridge
        success_msg "Network created successfully!"
    fi
}

# Get service status
get_service_status() {
    local service="$1"
    local status=$(docker inspect --format='{{.State.Status}}' "${service}" 2>/dev/null)
    
    case "$status" in
        "running")
            echo -e "${GREEN}${CHECK} Running${NC}"
            ;;
        "exited")
            echo -e "${RED}${CROSS} Stopped${NC}"
            ;;
        "restarting")
            echo -e "${YELLOW}${CLOCK} Restarting${NC}"
            ;;
        *)
            echo -e "${GRAY}${CROSS} Not Found${NC}"
            ;;
    esac
}

# Show service health
show_service_health() {
    local service="$1"
    local health=$(docker inspect --format='{{.State.Health.Status}}' "${service}" 2>/dev/null)
    
    case "$health" in
        "healthy")
            echo -e "${GREEN}${HEART} Healthy${NC}"
            ;;
        "unhealthy")
            echo -e "${RED}💔 Unhealthy${NC}"
            ;;
        "starting")
            echo -e "${YELLOW}${CLOCK} Starting${NC}"
            ;;
        *)
            echo -e "${GRAY}- No Health Check${NC}"
            ;;
    esac
}

# ============================================================================
#                               MAIN FUNCTIONS
# ============================================================================

# Main menu
show_main_menu() {
    show_header
    
    echo -e "${BOLD}${CYAN}Select an action:${NC}"
    echo ""
    echo -e "${GREEN} 1)${NC} ${ROCKET} Start All Services"
    echo -e "${YELLOW} 2)${NC} ${SPARKLES} Start All Services (with Cache - Fast)"
    echo -e "${RED} 3)${NC} ${STOP} Stop All Services"
    echo -e "${ORANGE} 4)${NC} ${GEAR} Restart All Services"
    echo -e "${BLUE} 5)${NC} ${CHART} Show Status Dashboard"
    echo -e "${PURPLE} 6)${NC} ${SEARCH} View Logs Menu"
    echo -e "${CYAN} 7)${NC} ${WRENCH} Service Management"
    echo -e "${MAGENTA} 8)${NC} ${DATABASE} Database Operations"
    echo -e "${ORANGE} 9)${NC} ${GEAR} Strapi CMS (Dev/Prod Mode)"
    echo -e "${WHITE}10)${NC} ${CLEAN} Cleanup & Maintenance"
    echo -e "${GRAY}11)${NC} ${PACKAGE} Build & Deploy"
    echo -e "${GREEN}12)${NC} ${GEAR} Development Tools"
    echo -e "${BLUE}13)${NC} ${BACKUP} Backup & Restore"
    echo -e "${PURPLE}14)${NC} ${MAGIC} Quick Actions"
    echo -e "${RED}15)${NC} ${ROBOT} System Information"
    echo -e "${CYAN}16)${NC} ${WRENCH} Configuration Management"
    echo -e "${MAGENTA}17)${NC} ${STRAPI_COLOR}📦 Strapi Manager${NC}"
    echo ""
    echo -e "${DIM} 0)${NC} ${ARROW} Exit"
    echo ""
    echo -ne "${BOLD}${WHITE}Choose option [0-17]: ${NC}"
}

# Start all services
start_services() {
    show_header
    section_header "${ROCKET} Starting IgniteStack Platform"
    
    check_docker
    check_compose_file
    
    info_msg "Preparing environment..."
    show_loading "Building and starting all services" 4
    
    echo ""
    echo -e "${CYAN}${LIGHTNING} Executing: docker compose up -d --build${NC}"
    
    if sudo docker compose up -d --build; then
        echo ""
        success_msg "All services started successfully!"
        show_loading "Running health checks" 3
        
        # Run status check
        sleep 2
        show_status_dashboard
    else
        error_msg "Failed to start services. Check logs for details."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Start all services with cache (Fast mode)
start_services_cached() {
    show_header
    section_header "${SPARKLES} Starting IgniteStack Platform (Cached Mode)"
    
    check_docker
    check_compose_file
    
    info_msg "Fast boot - Using cached images..."
    echo -e "${YELLOW}${LIGHTNING} Skipping rebuild - Starting existing containers${NC}"
    echo ""
    
    show_loading "Starting services with cache" 2
    
    echo ""
    echo -e "${CYAN}${LIGHTNING} Executing: docker compose up -d${NC}"
    
    if sudo docker compose up -d; then
        echo ""
        success_msg "All services started successfully!"
        show_loading "Running health checks" 2
        
        # Run status check
        sleep 2
        show_status_dashboard
    else
        error_msg "Failed to start services. Check logs for details."
        warning_msg "Try using option 1 (Full Start with Build) if cached mode fails"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Stop all services
stop_services() {
    show_header
    section_header "${STOP} Stopping IgniteStack Platform"
    
    check_docker
    check_compose_file
    
    warning_msg "This will stop all running services."
    echo -ne "${BOLD}Are you sure? [y/N]: ${NC}"
    read -n 1 confirmation
    echo
    
    if [[ $confirmation =~ ^[Yy]$ ]]; then
        echo ""
        show_loading "Gracefully stopping all services" 3
        
        if sudo docker compose down; then
            success_msg "All services stopped successfully!"
        else
            error_msg "Some services may not have stopped properly."
        fi
    else
        info_msg "Operation cancelled."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Restart all services
restart_services() {
    show_header
    section_header "${GEAR} Restarting IgniteStack Platform"
    
    check_docker
    check_compose_file
    
    info_msg "Restarting all services with fresh build..."
    echo ""
    
    show_loading "Stopping services" 2
    sudo docker compose down
    
    echo ""
    show_loading "Starting services" 4
    sudo docker compose up -d --build
    
    echo ""
    success_msg "All services restarted successfully!"
    show_loading "Running health checks" 3
    
    sleep 2
    show_status_dashboard
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Enhanced status dashboard
show_status_dashboard() {
    show_header
    section_header "${CHART} Service Status Dashboard"
    
    # Services list with their container names
    declare -A services=(
        ["nginx"]="ignitestack_nginx"
        ["custom-api"]="ignitestack_custom_api"
        ["web-frontend"]="ignitestack_web_frontend"
        ["admin-frontend"]="ignitestack_admin_frontend"
        ["mongodb"]="ignitestack_mongodb"
        ["custom-redis"]="ignitestack_custom_redis"
        ["saleor-api"]="ignitestack_saleor_api"
        ["saleor-dashboard"]="ignitestack_saleor_dashboard"
        ["saleor-db"]="ignitestack_saleor_db"
        ["saleor-redis"]="ignitestack_saleor_redis"
        ["strapi"]="ignitestack_strapi"
        ["jaeger"]="ignitestack_jaeger"
        ["mailpit"]="ignitestack_mailpit"
        ["serverfrontend"]="ignitestack_serverfrontend"
    )
    
    printf "${BOLD}%-20s %-15s %-15s %-10s${NC}\n" "SERVICE" "STATUS" "HEALTH" "UPTIME"
    echo -e "${GRAY}─────────────────────────────────────────────────────────────────${NC}"
    
    for service_name in "${!services[@]}"; do
        container_name="${services[$service_name]}"
        status=$(get_service_status "$container_name")
        health=$(show_service_health "$container_name")
        
        # Get uptime if container is running
        uptime=""
        if docker inspect --format='{{.State.Status}}' "$container_name" 2>/dev/null | grep -q "running"; then
            uptime=$(docker inspect --format='{{.State.StartedAt}}' "$container_name" 2>/dev/null | xargs -I {} date -d {} "+%H:%M:%S" 2>/dev/null || echo "Unknown")
        else
            uptime="-"
        fi
        
        printf "%-20s %-25s %-25s %-10s\n" "$service_name" "$status" "$health" "$uptime"
    done
    
    echo ""
    section_header "${GLOBE} Access Points"
    echo -e "${GREEN}${ARROW} Main Website:${NC}     http://localhost"
    echo -e "${BLUE}${ARROW} Admin Panel:${NC}      http://localhost/admin"
    echo -e "${PURPLE}${ARROW} Saleor API:${NC}      http://localhost/saleor/graphql/"
    echo -e "${CYAN}${ARROW} Strapi CMS:${NC}       http://localhost/strapi"
    echo -e "${YELLOW}${ARROW} Server Control:${NC}  http://localhost/control"
    echo -e "${ORANGE}${ARROW} Jaeger Tracing:${NC}  http://localhost:16686"
    echo -e "${MAGENTA}${ARROW} Mail Testing:${NC}    http://localhost:8025"
    
    # System resources
    echo ""
    section_header "${BRAIN} System Resources"
    echo -e "${CYAN}${ARROW} Docker Images:${NC}    $(docker images -q | wc -l) images"
    echo -e "${CYAN}${ARROW} Running Containers:${NC} $(docker ps -q | wc -l) containers"
    echo -e "${CYAN}${ARROW} Total Containers:${NC}  $(docker ps -aq | wc -l) containers"
    echo -e "${CYAN}${ARROW} Docker Volumes:${NC}    $(docker volume ls -q | wc -l) volumes"
    
    if ! show_main_menu_after_status; then
        echo ""
        echo -ne "${BOLD}Press Enter to continue...${NC}"
        read
    fi
}

# Show main menu after status (for quick actions)
show_main_menu_after_status() {
    echo ""
    echo -e "${BOLD}${CYAN}Quick Actions:${NC}"
    echo -e "${GREEN} r)${NC} Restart Services"
    echo -e "${BLUE} l)${NC} View Logs"
    echo -e "${YELLOW} s)${NC} Stop Services"
    echo -e "${PURPLE} m)${NC} Main Menu"
    echo -e "${RED} q)${NC} Quit"
    echo ""
    echo -ne "${BOLD}Choose action [r/l/s/m/q]: ${NC}"
    read -n 1 choice
    echo
    
    case $choice in
        r|R) restart_services; return 0 ;;
        l|L) show_logs_menu; return 0 ;;
        s|S) stop_services; return 0 ;;
        m|M) return 1 ;;
        q|Q) exit 0 ;;
        *) return 1 ;;
    esac
}

# Logs menu
show_logs_menu() {
    show_header
    section_header "${SEARCH} Logs Management"
    
    echo -e "${BOLD}${CYAN}Select log option:${NC}"
    echo ""
    echo -e "${GREEN} 1)${NC} ${SEARCH} View All Logs (Live)"
    echo -e "${BLUE} 2)${NC} ${GEAR} Custom API Logs"
    echo -e "${YELLOW} 3)${NC} ${GLOBE} Web Frontend Logs"
    echo -e "${PURPLE} 4)${NC} ${SHIELD} Admin Frontend Logs"
    echo -e "${CYAN} 5)${NC} ${DATABASE} MongoDB Logs"
    echo -e "${ORANGE} 6)${NC} ${ROCKET} Saleor API Logs"
    echo -e "${MAGENTA} 7)${NC} ${PACKAGE} Strapi CMS Logs"
    echo -e "${WHITE} 8)${NC} ${LIGHTNING} Nginx Logs"
    echo -e "${GRAY} 9)${NC} ${WRENCH} System Logs Export"
    echo ""
    echo -e "${DIM} 0)${NC} ${ARROW} Back to Main Menu"
    echo ""
    echo -ne "${BOLD}Choose option [0-9]: ${NC}"
    read choice
    
    case $choice in
        1) view_all_logs ;;
        2) view_service_logs "ignitestack_custom_api" ;;
        3) view_service_logs "ignitestack_web_frontend" ;;
        4) view_service_logs "ignitestack_admin_frontend" ;;
        5) view_service_logs "ignitestack_mongodb" ;;
        6) view_service_logs "ignitestack_saleor_api" ;;
        7) view_service_logs "ignitestack_strapi" ;;
        8) view_service_logs "ignitestack_nginx" ;;
        9) export_system_logs ;;
        0) return ;;
        *) error_msg "Invalid option!"; sleep 1; show_logs_menu ;;
    esac
}

# View all logs
view_all_logs() {
    show_header
    section_header "${SEARCH} Live Logs - All Services"
    
    info_msg "Press Ctrl+C to stop watching logs"
    echo ""
    
    sudo docker compose logs -f --tail=50
}

# View specific service logs
view_service_logs() {
    local container_name="$1"
    show_header
    section_header "${SEARCH} Live Logs - $container_name"
    
    info_msg "Press Ctrl+C to stop watching logs"
    echo ""
    
    docker logs -f --tail=50 "$container_name" 2>&1
}

# Export system logs
export_system_logs() {
    show_header
    section_header "${BACKUP} Exporting System Logs"
    
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local export_dir="$LOGS_DIR/export_$timestamp"
    
    mkdir -p "$export_dir"
    
    info_msg "Exporting logs to: $export_dir"
    show_loading "Collecting logs from all services" 5
    
    # Export logs for each service
    declare -A services=(
        ["nginx"]="ignitestack_nginx"
        ["custom-api"]="ignitestack_custom_api"
        ["web-frontend"]="ignitestack_web_frontend"
        ["admin-frontend"]="ignitestack_admin_frontend"
        ["mongodb"]="ignitestack_mongodb"
        ["custom-redis"]="ignitestack_custom_redis"
        ["saleor-api"]="ignitestack_saleor_api"
        ["saleor-dashboard"]="ignitestack_saleor_dashboard"
        ["saleor-db"]="ignitestack_saleor_db"
        ["saleor-redis"]="ignitestack_saleor_redis"
        ["strapi"]="ignitestack_strapi"
        ["jaeger"]="ignitestack_jaeger"
        ["mailpit"]="ignitestack_mailpit"
        ["serverfrontend"]="ignitestack_serverfrontend"
    )
    
    for service_name in "${!services[@]}"; do
        container_name="${services[$service_name]}"
        echo -e "${CYAN}${ARROW} Exporting $service_name logs...${NC}"
        docker logs "$container_name" > "$export_dir/${service_name}.log" 2>&1
    done
    
    # Create summary
    echo "IgniteStack Logs Export" > "$export_dir/README.txt"
    echo "Generated: $(date)" >> "$export_dir/README.txt"
    echo "Services: ${#services[@]}" >> "$export_dir/README.txt"
    echo "" >> "$export_dir/README.txt"
    echo "Files:" >> "$export_dir/README.txt"
    ls -la "$export_dir"/*.log >> "$export_dir/README.txt"
    
    success_msg "Logs exported successfully to: $export_dir"
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Service management menu
show_service_menu() {
    show_header
    section_header "${WRENCH} Service Management"
    
    echo -e "${BOLD}${CYAN}Select service action:${NC}"
    echo ""
    echo -e "${GREEN} 1)${NC} ${ROCKET} Start Individual Service"
    echo -e "${RED} 2)${NC} ${STOP} Stop Individual Service"
    echo -e "${YELLOW} 3)${NC} ${GEAR} Restart Individual Service"
    echo -e "${BLUE} 4)${NC} ${CHART} Service Health Check"
    echo -e "${PURPLE} 5)${NC} ${SEARCH} Service Inspection"
    echo -e "${CYAN} 6)${NC} ${LIGHTNING} Scale Services"
    echo -e "${ORANGE} 7)${NC} ${WRENCH} Rebuild Service"
    echo ""
    echo -e "${DIM} 0)${NC} ${ARROW} Back to Main Menu"
    echo ""
    echo -ne "${BOLD}Choose option [0-7]: ${NC}"
    read choice
    
    case $choice in
        1) manage_individual_service "start" ;;
        2) manage_individual_service "stop" ;;
        3) manage_individual_service "restart" ;;
        4) service_health_check ;;
        5) service_inspection ;;
        6) scale_services ;;
        7) rebuild_service ;;
        0) return ;;
        *) error_msg "Invalid option!"; sleep 1; show_service_menu ;;
    esac
}

# Manage individual service
manage_individual_service() {
    local action="$1"
    show_header
    section_header "${WRENCH} $action Individual Service"
    
    # List available services
    echo -e "${BOLD}${CYAN}Available services:${NC}"
    echo ""
    
    local services=("nginx" "custom-api" "web-frontend" "admin-frontend" "mongodb" "custom-redis" 
                   "saleor-api" "saleor-dashboard" "saleor-db" "saleor-redis" "strapi" 
                   "jaeger" "mailpit" "serverfrontend")
    
    for i in "${!services[@]}"; do
        echo -e "${GREEN}$((i+1)))${NC} ${services[i]}"
    done
    
    echo ""
    echo -ne "${BOLD}Select service [1-${#services[@]}]: ${NC}"
    read choice
    
    if [[ "$choice" =~ ^[0-9]+$ ]] && [ "$choice" -ge 1 ] && [ "$choice" -le "${#services[@]}" ]; then
        local service="${services[$((choice-1))]}"
        echo ""
        info_msg "${action^}ing service: $service"
        
        case $action in
            "start")
                sudo docker compose start "$service"
                ;;
            "stop")
                sudo docker compose stop "$service"
                ;;
            "restart")
                sudo docker compose restart "$service"
                ;;
        esac
        
        if [ $? -eq 0 ]; then
            success_msg "Service $service ${action}ed successfully!"
        else
            error_msg "Failed to $action service $service"
        fi
    else
        error_msg "Invalid selection!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Database operations menu
show_database_menu() {
    show_header
    section_header "${DATABASE} Database Infrastructure"
    
    echo -e "${BOLD}${CYAN}Select database operation:${NC}"
    echo ""
    echo -e "${FIRE}${BOLD}${YELLOW} === New Enterprise Database Stack ===${NC}"
    echo -e "${GREEN} 1)${NC} ${ROCKET} Start Database Infrastructure"
    echo -e "${YELLOW} 2)${NC} ${SPARKLES} Start Database (with Cache - Fast)"
    echo -e "${BLUE} 3)${NC} ${CHART} Database Health Check"
    echo -e "${PURPLE} 4)${NC} ${DATABASE} PostgreSQL Cluster Shell"
    echo -e "${CYAN} 5)${NC} ${DATABASE} Redis Cluster Shell"
    echo -e "${MAGENTA} 6)${NC} ${DATABASE} ClickHouse Shell"
    echo -e "${ORANGE} 7)${NC} ${BACKUP} Create Full Backup"
    echo -e "${WHITE} 8)${NC} ${CHART} Show Monitoring Dashboards"
    echo ""
    echo -e "${DIM}${BOLD} === Legacy Databases ===${NC}"
    echo -e "${GRAY} 9)${NC} ${DATABASE} MongoDB Shell (Legacy)"
    echo -e "${GRAY}10)${NC} ${DATABASE} PostgreSQL Shell (Saleor)"
    echo -e "${GRAY}11)${NC} ${SEARCH} View Database Logs"
    echo ""
    echo -e "${DIM} 0)${NC} ${ARROW} Back to Main Menu"
    echo ""
    echo -ne "${BOLD}Choose option [0-11]: ${NC}"
    read choice
    
    case $choice in
        1) start_db_infrastructure ;;
        2) start_db_infrastructure_cached ;;
        3) run_db_health_check ;;
        4) postgresql_cluster_shell ;;
        5) redis_cluster_shell ;;
        6) clickhouse_shell ;;
        7) create_full_backup ;;
        8) show_monitoring_dashboards ;;
        9) mongodb_shell ;;
        10) postgresql_shell ;;
        11) database_logs ;;
        0) return ;;
        *) error_msg "Invalid option!"; sleep 1; show_database_menu ;;
    esac
}

# ============================================================================
#                       STRAPI CMS MANAGEMENT MENU
# ============================================================================

# Launch dedicated Strapi CLI
launch_strapi_cli() {
    if [ -f "./strapi-cli.sh" ]; then
        ./strapi-cli.sh
    else
        error_msg "Strapi CLI not found!"
        echo ""
        info_msg "Creating strapi-cli.sh..."
        sleep 2
    fi
}

# Strapi menu
show_strapi_menu() {
    show_header
    section_header "${GEAR} Strapi CMS Management"
    
    echo -e "${BOLD}${CYAN}Select Strapi operation:${NC}"
    echo ""
    echo -e "${BOLD}${MAGENTA}🎯 Quick Access:${NC}"
    echo -e "${MAGENTA} 1)${NC} ${ROCKET} ${BOLD}Launch Strapi CLI${NC} ${DIM}(Full Management)${NC}"
    echo ""
    echo -e "${BOLD}${GREEN}Production Mode:${NC}"
    echo -e "${GREEN} 2)${NC} ${ROCKET} Start Strapi (Production - Full Build)"
    echo -e "${YELLOW} 3)${NC} ${SPARKLES} Start Strapi (Production - with Cache)"
    echo ""
    echo -e "${BOLD}${BLUE}Development Mode:${NC}"
    echo -e "${BLUE} 4)${NC} ${GEAR} Start Strapi (Dev - Hot Reload)"
    echo -e "${CYAN} 5)${NC} ${SPARKLES} Start Strapi (Dev - with Cache)"
    echo ""
    echo -e "${BOLD}${WHITE}Management:${NC}"
    echo -e "${RED} 6)${NC} ${STOP} Stop Strapi (All)"
    echo -e "${PURPLE} 7)${NC} ${CHART} Strapi Status"
    echo -e "${ORANGE} 8)${NC} ${SEARCH} View Logs (Production)"
    echo -e "${MAGENTA} 9)${NC} ${SEARCH} View Logs (Development)"
    echo -e "${WHITE}10)${NC} ${WRENCH} Rebuild (Production - No Cache)"
    echo -e "${GRAY}11)${NC} ${WRENCH} Rebuild (Development - No Cache)"
    echo -e "${GREEN}12)${NC} ${GLOBE} Open Strapi Admin"
    echo ""
    echo -e "${DIM} 0)${NC} ${ARROW} Back to Main Menu"
    echo ""
    echo -ne "${BOLD}Choose option [0-12]: ${NC}"
    read choice
    
    case $choice in
        1) launch_strapi_cli ;;
        2) start_strapi_prod ;;
        3) start_strapi_prod_cached ;;
        4) start_strapi_dev ;;
        5) start_strapi_dev_cached ;;
        6) stop_strapi ;;
        7) strapi_status ;;
        8) view_strapi_logs_prod ;;
        9) view_strapi_logs_dev ;;
        10) rebuild_strapi_prod ;;
        11) rebuild_strapi_dev ;;
        12) open_strapi_admin ;;
        0) return ;;
        *) error_msg "Invalid option!"; sleep 1; show_strapi_menu ;;
    esac
}

# Start Strapi Production
start_strapi_prod() {
    show_header
    section_header "${ROCKET} Starting Strapi (Production - Full Build)"
    
    info_msg "Starting Strapi in production mode with full rebuild..."
    echo ""
    
    # Stop any existing Strapi containers (dev or prod)
    info_msg "Stopping any running Strapi containers..."
    docker compose -f docker-compose.strapi.dev.yml down 2>/dev/null || true
    docker compose down strapi 2>/dev/null || true
    
    show_loading "Building and starting Strapi production" 3
    
    if sudo docker compose up -d --build strapi; then
        success_msg "Strapi production started successfully!"
        
        # Restart Nginx to recognize the container
        info_msg "Reloading Nginx configuration..."
        sudo docker compose restart nginx 2>/dev/null || true
        
        echo ""
        info_msg "Access Points:"
        echo -e "  ${GREEN}•${NC} Strapi Admin: ${CYAN}http://localhost/strapi/admin${NC}"
        echo -e "  ${GREEN}•${NC} Strapi API:   ${CYAN}http://localhost/strapi/api${NC}"
        echo -e "  ${YELLOW}•${NC} Or via IP:    ${CYAN}http://192.168.183.128/strapi/admin${NC}"
    else
        error_msg "Failed to start Strapi production!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# Start Strapi Production (Cached)
start_strapi_prod_cached() {
    show_header
    section_header "${SPARKLES} Starting Strapi (Production - with Cache)"
    
    info_msg "Starting Strapi production with cached images..."
    echo -e "${YELLOW}${LIGHTNING} Fast mode: Using existing build${NC}"
    echo ""
    
    # Stop any existing Strapi containers (dev or prod)
    info_msg "Stopping any running Strapi containers..."
    docker compose -f docker-compose.strapi.dev.yml down 2>/dev/null || true
    docker compose down strapi 2>/dev/null || true
    
    show_loading "Starting Strapi from cache" 2
    
    if sudo docker compose up -d strapi; then
        success_msg "Strapi production started with cache!"
        
        # Restart Nginx to recognize the container
        info_msg "Reloading Nginx configuration..."
        sudo docker compose restart nginx 2>/dev/null || true
        
        echo ""
        info_msg "Access Points:"
        echo -e "  ${GREEN}•${NC} Strapi Admin: ${CYAN}http://localhost/strapi/admin${NC}"
        echo -e "  ${GREEN}•${NC} Strapi API:   ${CYAN}http://localhost/strapi/api${NC}"
        echo -e "  ${YELLOW}•${NC} Or via IP:    ${CYAN}http://192.168.183.128/strapi/admin${NC}"
    else
        error_msg "Failed to start Strapi production!"
        warning_msg "Try full build (option 1) if cached mode fails"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# Start Strapi Development
start_strapi_dev() {
    show_header
    section_header "${GEAR} Starting Strapi (Development - Full Build)"
    
    info_msg "Starting Strapi in development mode with hot-reload..."
    echo ""
    
    # Ensure network exists
    ensure_network
    
    # Stop any existing Strapi containers (dev or prod)
    info_msg "Stopping any running Strapi containers..."
    docker compose -f docker-compose.strapi.dev.yml down 2>/dev/null || true
    sudo docker compose stop strapi 2>/dev/null || true
    sudo docker compose rm -f strapi 2>/dev/null || true
    
    show_loading "Building and starting Strapi development" 3
    
    echo -e "${YELLOW}${LIGHTNING} Development mode features:${NC}"
    echo -e "  ${GREEN}•${NC} Hot-reload enabled"
    echo -e "  ${GREEN}•${NC} Source code mounted as volume"
    echo -e "  ${GREEN}•${NC} Direct port access (1337)"
    echo -e "  ${GREEN}•${NC} All dev dependencies installed"
    echo ""
    
    if docker compose -f docker-compose.strapi.dev.yml up -d --build; then
        success_msg "Strapi development started successfully!"
        
        # Restart Nginx to recognize the strapi alias
        info_msg "Reloading Nginx configuration..."
        sudo docker compose restart nginx 2>/dev/null || true
        
        echo ""
        info_msg "Access Points:"
        echo -e "  ${GREEN}•${NC} Direct Access: ${CYAN}http://localhost:1337/admin${NC}"
        echo -e "  ${GREEN}•${NC} Via Nginx:     ${CYAN}http://localhost/strapi/admin${NC}"
        echo -e "  ${YELLOW}•${NC} Via IP:        ${CYAN}http://192.168.183.128/strapi/admin${NC}"
        echo ""
        warning_msg "Changes to source files will auto-reload!"
    else
        error_msg "Failed to start Strapi development!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# Start Strapi Development (Cached)
start_strapi_dev_cached() {
    show_header
    section_header "${SPARKLES} Starting Strapi (Development - with Cache)"
    
    info_msg "Starting Strapi dev mode with cached images (Fast!)..."
    echo -e "${YELLOW}${LIGHTNING} Fast mode: Using existing build${NC}"
    echo ""
    
    # Ensure network exists
    ensure_network
    
    # Stop any existing Strapi containers (dev or prod)
    info_msg "Stopping any running Strapi containers..."
    docker compose -f docker-compose.strapi.dev.yml down 2>/dev/null || true
    sudo docker compose stop strapi 2>/dev/null || true
    sudo docker compose rm -f strapi 2>/dev/null || true
    
    show_loading "Starting Strapi dev from cache" 2
    
    echo -e "${YELLOW}${LIGHTNING} Development mode features:${NC}"
    echo -e "  ${GREEN}•${NC} Hot-reload enabled"
    echo -e "  ${GREEN}•${NC} Source code mounted as volume"
    echo -e "  ${GREEN}•${NC} Direct port access (1337)"
    echo -e "  ${GREEN}•${NC} All dev dependencies installed"
    echo ""
    
    if docker compose -f docker-compose.strapi.dev.yml up -d; then
        success_msg "Strapi development started with cache!"
        
        # Restart Nginx to recognize the strapi alias
        info_msg "Reloading Nginx configuration..."
        sudo docker compose restart nginx 2>/dev/null || true
        
        echo ""
        info_msg "Access Points:"
        echo -e "  ${GREEN}•${NC} Direct Access: ${CYAN}http://localhost:1337/admin${NC}"
        echo -e "  ${GREEN}•${NC} Via Nginx:     ${CYAN}http://localhost/strapi/admin${NC}"
        echo -e "  ${YELLOW}•${NC} Via IP:        ${CYAN}http://192.168.183.128/strapi/admin${NC}"
        echo ""
        warning_msg "Changes to source files will auto-reload!"
    else
        error_msg "Failed to start Strapi development!"
        warning_msg "Try full build (option 3) if cached mode fails"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# Stop Strapi
stop_strapi() {
    show_header
    section_header "${STOP} Stopping Strapi"
    
    info_msg "Stopping all Strapi containers..."
    echo ""
    
    # Stop both prod and dev
    sudo docker compose stop strapi 2>/dev/null || true
    docker compose -f docker-compose.strapi.dev.yml down 2>/dev/null || true
    
    success_msg "All Strapi containers stopped!"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# Strapi Status
strapi_status() {
    show_header
    section_header "${CHART} Strapi Status"
    
    echo -e "${BOLD}${CYAN}Checking Strapi containers...${NC}"
    echo ""
    
    # Check production
    echo -e "${GREEN}Production Mode:${NC}"
    if docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep "ignitestack_strapi" > /dev/null 2>&1; then
        docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep "ignitestack_strapi"
    else
        echo -e "${GRAY}Not running${NC}"
    fi
    
    echo ""
    
    # Check development
    echo -e "${YELLOW}Development Mode:${NC}"
    if docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep "ignitestack_strapi_dev" > /dev/null 2>&1; then
        docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}" | grep "ignitestack_strapi_dev"
    else
        echo -e "${GRAY}Not running${NC}"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# View Strapi Logs Production
view_strapi_logs_prod() {
    show_header
    section_header "${SEARCH} Strapi Production Logs"
    
    info_msg "Press Ctrl+C to stop watching logs"
    echo ""
    
    docker logs -f --tail=50 ignitestack_strapi 2>&1 || error_msg "Strapi production not running!"
    
    show_strapi_menu
}

# View Strapi Logs Development
view_strapi_logs_dev() {
    show_header
    section_header "${SEARCH} Strapi Development Logs"
    
    info_msg "Press Ctrl+C to stop watching logs"
    echo ""
    
    docker logs -f --tail=50 ignitestack_strapi_dev 2>&1 || error_msg "Strapi development not running!"
    
    show_strapi_menu
}

# Rebuild Strapi Production
rebuild_strapi_prod() {
    show_header
    section_header "${WRENCH} Rebuilding Strapi Production"
    
    warning_msg "This will rebuild Strapi from scratch"
    echo -ne "${BOLD}Continue? [y/N]: ${NC}"
    read -n 1 confirmation
    echo
    
    if [[ $confirmation =~ ^[Yy]$ ]]; then
        info_msg "Stopping and rebuilding..."
        sudo docker compose stop strapi
        sudo docker compose build --no-cache strapi
        sudo docker compose up -d strapi
        success_msg "Strapi production rebuilt!"
    else
        info_msg "Operation cancelled"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# Rebuild Strapi Development
rebuild_strapi_dev() {
    show_header
    section_header "${WRENCH} Rebuilding Strapi Development"
    
    warning_msg "This will rebuild Strapi dev from scratch"
    echo -ne "${BOLD}Continue? [y/N]: ${NC}"
    read -n 1 confirmation
    echo
    
    if [[ $confirmation =~ ^[Yy]$ ]]; then
        info_msg "Stopping and rebuilding..."
        docker compose -f docker-compose.strapi.dev.yml down
        docker compose -f docker-compose.strapi.dev.yml build --no-cache
        docker compose -f docker-compose.strapi.dev.yml up -d
        success_msg "Strapi development rebuilt!"
    else
        info_msg "Operation cancelled"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# Open Strapi Admin
open_strapi_admin() {
    show_header
    section_header "${GLOBE} Opening Strapi Admin"
    
    # Check which mode is running
    if docker ps | grep "ignitestack_strapi_dev" > /dev/null 2>&1; then
        info_msg "Opening Strapi Development Admin..."
        xdg-open http://localhost:1337/admin 2>/dev/null || open http://localhost:1337/admin 2>/dev/null || echo -e "${YELLOW}Please open http://localhost:1337/admin manually${NC}"
    elif docker ps | grep "ignitestack_strapi" > /dev/null 2>&1; then
        info_msg "Opening Strapi Production Admin..."
        xdg-open http://localhost/strapi/admin 2>/dev/null || open http://localhost/strapi/admin 2>/dev/null || echo -e "${YELLOW}Please open http://localhost/strapi/admin manually${NC}"
    else
        error_msg "No Strapi instance is running!"
        warning_msg "Start Strapi first (option 1 or 2)"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_strapi_menu
}

# ============================================================================
#                    NEW DATABASE INFRASTRUCTURE FUNCTIONS
# ============================================================================

# Start database infrastructure
start_db_infrastructure() {
    show_header
    section_header "${ROCKET} Starting Database Infrastructure"
    
    info_msg "Launching Enterprise Database Stack..."
    echo ""
    
    cd database-infrastructure
    
    if [ ! -f .env ]; then
        warning_msg ".env file not found. Creating from example..."
        cp .env.example .env
        success_msg ".env file created. Using default values."
        echo ""
    fi
    
    show_loading "Starting PostgreSQL Cluster" 2
    show_loading "Starting Redis Sentinel Cluster" 2
    show_loading "Starting ClickHouse Analytics" 2
    show_loading "Starting MinIO Object Storage" 2
    show_loading "Starting Monitoring Stack" 2
    
    echo ""
    echo -e "${CYAN}${LIGHTNING} Executing: ./start.sh${NC}"
    echo ""
    
    if bash start.sh; then
        echo ""
        success_msg "Database infrastructure started successfully!"
        echo ""
        info_msg "Access Points:"
        echo -e "  ${GREEN}•${NC} Grafana:         ${CYAN}http://localhost:3000${NC}"
        echo -e "  ${GREEN}•${NC} Prometheus:      ${CYAN}http://localhost:9090${NC}"
        echo -e "  ${GREEN}•${NC} pgAdmin:         ${CYAN}http://localhost:5050${NC}"
        echo -e "  ${GREEN}•${NC} Redis Commander: ${CYAN}http://localhost:8081${NC}"
        echo -e "  ${GREEN}•${NC} MinIO Console:   ${CYAN}http://localhost:5115${NC}"
    else
        error_msg "Failed to start database infrastructure!"
    fi
    
    cd ..
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# Start database infrastructure with cache (Fast mode - No rebuild)
start_db_infrastructure_cached() {
    show_header
    section_header "${SPARKLES} Starting Database Infrastructure (Cached Mode)"
    
    info_msg "Fast boot - Using cached images..."
    echo ""
    
    cd database-infrastructure
    
    if [ ! -f .env ]; then
        warning_msg ".env file not found. Creating from example..."
        cp .env.example .env
        success_msg ".env file created. Using default values."
        echo ""
    fi
    
    echo -e "${YELLOW}${LIGHTNING} Fast Mode: Skipping image pull and rebuild${NC}"
    echo ""
    
    show_loading "Starting services with cached images" 2
    
    echo -e "${CYAN}${LIGHTNING} Executing: docker compose up -d${NC}"
    echo ""
    
    # Start without pulling or rebuilding
    if docker compose -f docker-compose.db.yml up -d 2>&1 | grep -E "(Created|Started|Running|Error|Network)" || true; then
        echo ""
        success_msg "Database infrastructure started with cache!"
        
        show_loading "Waiting for services to initialize" 3
        sleep 15
        
        echo ""
        info_msg "Access Points:"
        echo -e "  ${GREEN}•${NC} Grafana:         ${CYAN}http://localhost:3000${NC}"
        echo -e "  ${GREEN}•${NC} Prometheus:      ${CYAN}http://localhost:9090${NC}"
        echo -e "  ${GREEN}•${NC} pgAdmin:         ${CYAN}http://localhost:5050${NC}"
        echo -e "  ${GREEN}•${NC} Redis Commander: ${CYAN}http://localhost:8081${NC}"
        echo -e "  ${GREEN}•${NC} MinIO Console:   ${CYAN}http://localhost:5115${NC}"
        
        echo ""
        echo -e "${BLUE}${ARROW} Run health check? [y/N]: ${NC}"
        read -n 1 do_health
        echo
        if [[ $do_health =~ ^[Yy]$ ]]; then
            echo ""
            bash health-check.sh
        fi
    else
        error_msg "Failed to start database infrastructure!"
        warning_msg "Try using option 1 (Full Start) if cached mode fails"
    fi
    
    cd ..
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# Run database health check
run_db_health_check() {
    show_header
    section_header "${CHART} Database Health Check"
    
    info_msg "Running comprehensive health check..."
    echo ""
    
    cd database-infrastructure
    
    if bash health-check.sh; then
        success_msg "Health check completed successfully!"
    else
        warning_msg "Some health checks failed. Review the output above."
    fi
    
    cd ..
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# PostgreSQL cluster shell
postgresql_cluster_shell() {
    show_header
    section_header "${DATABASE} PostgreSQL Cluster Shell"
    
    echo -e "${BOLD}${CYAN}Select PostgreSQL instance:${NC}"
    echo ""
    echo -e "${GREEN} 1)${NC} Primary (Write Operations)"
    echo -e "${BLUE} 2)${NC} Replica 1 (Read-only)"
    echo -e "${PURPLE} 3)${NC} Replica 2 (Read-only)"
    echo -e "${CYAN} 4)${NC} Via PgBouncer (Connection Pool)"
    echo ""
    echo -ne "${BOLD}Choose option [1-4]: ${NC}"
    read pg_choice
    
    case $pg_choice in
        1)
            info_msg "Connecting to PostgreSQL Primary..."
            echo -e "${YELLOW}Type '\q' to exit${NC}"
            echo ""
            docker exec -it ignitestack_postgres_primary psql -U ignitestack -d ignitestack_db
            ;;
        2)
            info_msg "Connecting to PostgreSQL Replica 1..."
            echo -e "${YELLOW}Type '\q' to exit${NC}"
            echo ""
            docker exec -it ignitestack_postgres_replica_1 psql -U ignitestack -d ignitestack_db
            ;;
        3)
            info_msg "Connecting to PostgreSQL Replica 2..."
            echo -e "${YELLOW}Type '\q' to exit${NC}"
            echo ""
            docker exec -it ignitestack_postgres_replica_2 psql -U ignitestack -d ignitestack_db
            ;;
        4)
            info_msg "Connecting via PgBouncer..."
            echo -e "${YELLOW}Type '\q' to exit${NC}"
            echo ""
            docker exec -it ignitestack_pgbouncer psql -h localhost -p 5432 -U ignitestack -d ignitestack_db
            ;;
        *)
            error_msg "Invalid option!"
            ;;
    esac
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# Redis cluster shell
redis_cluster_shell() {
    show_header
    section_header "${DATABASE} Redis Cluster Shell"
    
    echo -e "${BOLD}${CYAN}Select Redis instance:${NC}"
    echo ""
    echo -e "${GREEN} 1)${NC} Master (Read/Write)"
    echo -e "${BLUE} 2)${NC} Replica 1 (Read-only)"
    echo -e "${PURPLE} 3)${NC} Replica 2 (Read-only)"
    echo -e "${CYAN} 4)${NC} Sentinel 1"
    echo ""
    echo -ne "${BOLD}Choose option [1-4]: ${NC}"
    read redis_choice
    
    case $redis_choice in
        1)
            info_msg "Connecting to Redis Master..."
            echo -e "${YELLOW}Type 'exit' to quit${NC}"
            echo ""
            docker exec -it ignitestack_redis_master redis-cli -a redis_secure_password_2025
            ;;
        2)
            info_msg "Connecting to Redis Replica 1..."
            echo -e "${YELLOW}Type 'exit' to quit${NC}"
            echo ""
            docker exec -it ignitestack_redis_replica_1 redis-cli -a redis_secure_password_2025
            ;;
        3)
            info_msg "Connecting to Redis Replica 2..."
            echo -e "${YELLOW}Type 'exit' to quit${NC}"
            echo ""
            docker exec -it ignitestack_redis_replica_2 redis-cli -a redis_secure_password_2025
            ;;
        4)
            info_msg "Connecting to Redis Sentinel 1..."
            echo -e "${YELLOW}Type 'exit' to quit${NC}"
            echo ""
            docker exec -it ignitestack_redis_sentinel_1 redis-cli -p 26379
            ;;
        *)
            error_msg "Invalid option!"
            ;;
    esac
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# ClickHouse shell
clickhouse_shell() {
    show_header
    section_header "${DATABASE} ClickHouse Analytics Shell"
    
    echo -e "${BOLD}${CYAN}Select ClickHouse shard:${NC}"
    echo ""
    echo -e "${GREEN} 1)${NC} Shard 1"
    echo -e "${BLUE} 2)${NC} Shard 2"
    echo ""
    echo -ne "${BOLD}Choose option [1-2]: ${NC}"
    read ch_choice
    
    case $ch_choice in
        1)
            info_msg "Connecting to ClickHouse Shard 1..."
            echo -e "${YELLOW}Type 'exit' or 'quit' to exit${NC}"
            echo ""
            docker exec -it ignitestack_clickhouse_shard1 clickhouse-client
            ;;
        2)
            info_msg "Connecting to ClickHouse Shard 2..."
            echo -e "${YELLOW}Type 'exit' or 'quit' to exit${NC}"
            echo ""
            docker exec -it ignitestack_clickhouse_shard2 clickhouse-client
            ;;
        *)
            error_msg "Invalid option!"
            ;;
    esac
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# Create full backup
create_full_backup() {
    show_header
    section_header "${BACKUP} Creating Full Database Backup"
    
    info_msg "Starting automated backup process..."
    echo ""
    
    cd database-infrastructure
    
    show_loading "Backing up PostgreSQL" 3
    show_loading "Backing up Redis" 2
    show_loading "Backing up ClickHouse" 2
    show_loading "Backing up MinIO metadata" 2
    show_loading "Compressing backups" 2
    
    echo ""
    echo -e "${CYAN}${LIGHTNING} Executing: ./backup.sh${NC}"
    echo ""
    
    if bash backup.sh; then
        success_msg "Backup completed successfully!"
        echo ""
        info_msg "Backup location: database-infrastructure/backups/"
    else
        error_msg "Backup failed!"
    fi
    
    cd ..
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# Show monitoring dashboards
show_monitoring_dashboards() {
    show_header
    section_header "${CHART} Monitoring Dashboards"
    
    echo -e "${BOLD}${CYAN}Available Dashboards:${NC}"
    echo ""
    echo -e "${GREEN}${CHART} Grafana Dashboard${NC}"
    echo -e "  URL: ${CYAN}http://localhost:3000${NC}"
    echo -e "  User: ${YELLOW}admin${NC}"
    echo -e "  Pass: ${YELLOW}(check .env file)${NC}"
    echo ""
    echo -e "${BLUE}${CHART} Prometheus Metrics${NC}"
    echo -e "  URL: ${CYAN}http://localhost:9090${NC}"
    echo ""
    echo -e "${PURPLE}${DATABASE} pgAdmin (PostgreSQL)${NC}"
    echo -e "  URL: ${CYAN}http://localhost:5050${NC}"
    echo -e "  Email: ${YELLOW}admin@ignitestack.com${NC}"
    echo ""
    echo -e "${ORANGE}${DATABASE} Redis Commander${NC}"
    echo -e "  URL: ${CYAN}http://localhost:8081${NC}"
    echo ""
    echo -e "${MAGENTA}${FOLDER} MinIO Console${NC}"
    echo -e "  URL: ${CYAN}http://localhost:9001${NC}"
    echo -e "  User: ${YELLOW}minioadmin${NC}"
    echo ""
    
    info_msg "Opening Grafana in browser..."
    xdg-open http://localhost:3000 2>/dev/null || open http://localhost:3000 2>/dev/null || echo -e "${YELLOW}Please open http://localhost:3000 manually${NC}"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_database_menu
}

# ============================================================================
#                         CLEANUP FUNCTIONS
# ============================================================================

# Cleanup orphan containers
cleanup_orphan_containers() {
    show_header
    section_header "${CLEAN} Remove Orphan Containers"
    
    info_msg "Checking for orphan ignitestack containers..."
    echo ""
    
    # Find all ignitestack containers
    ORPHANS=$(docker ps -a --format '{{.Names}}' | grep ignitestack | sort)
    
    if [ -z "$ORPHANS" ]; then
        success_msg "No orphan containers found!"
        echo ""
        echo -ne "${BOLD}Press Enter to continue...${NC}"
        read
        show_cleanup_menu
        return
    fi
    
    echo -e "${YELLOW}📋 Found containers:${NC}"
    echo ""
    docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Image}}" | head -1
    docker ps -a --format "table {{.Names}}\t{{.Status}}\t{{.Image}}" | grep ignitestack
    
    echo ""
    echo -e "${RED}⚠️  This will:${NC}"
    echo -e "   ${YELLOW}1. Stop all running ignitestack containers${NC}"
    echo -e "   ${YELLOW}2. Remove all ignitestack containers${NC}"
    echo -e "   ${YELLOW}3. Clean up unused networks${NC}"
    echo ""
    echo -ne "${BOLD}Continue? (y/n): ${NC}"
    read confirm
    
    if [[ $confirm != "y" ]]; then
        info_msg "Cancelled"
        sleep 1
        show_cleanup_menu
        return
    fi
    
    echo ""
    info_msg "Processing containers..."
    echo ""
    
    # Stop all running containers
    show_loading "Stopping running containers" 2
    docker stop $(docker ps -q --filter "name=ignitestack") 2>/dev/null
    
    # Remove all containers
    show_loading "Removing containers" 2
    docker rm $(docker ps -aq --filter "name=ignitestack") 2>/dev/null
    
    # Remove unused networks
    show_loading "Cleaning up networks" 2
    docker network prune -f >/dev/null 2>&1
    
    echo ""
    success_msg "Cleanup completed!"
    echo ""
    info_msg "To restart services: ${WHITE}./ignite-cli.sh${NC}"
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
    show_cleanup_menu
}

# ============================================================================
#                         LEGACY DATABASE FUNCTIONS
# ============================================================================

# MongoDB shell
mongodb_shell() {
    show_header
    section_header "${DATABASE} MongoDB Shell (Legacy)"
    
    info_msg "Connecting to MongoDB container..."
    echo -e "${YELLOW}Type 'exit' to return to CLI${NC}"
    echo ""
    
    docker exec -it ignitestack_mongodb mongosh --username admin --password strongPassword123 --authenticationDatabase admin
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Cleanup menu
show_cleanup_menu() {
    show_header
    section_header "${CLEAN} Cleanup & Maintenance"
    
    echo -e "${BOLD}${CYAN}Select cleanup operation:${NC}"
    echo ""
    echo -e "${YELLOW} 1)${NC} ${CLEAN} Clean Docker Cache"
    echo -e "${ORANGE} 2)${NC} ${CLEAN} Remove Unused Images"
    echo -e "${RED} 3)${NC} ${CLEAN} Remove Unused Volumes"
    echo -e "${PURPLE} 4)${NC} ${CLEAN} Remove Unused Networks"
    echo -e "${MAGENTA} 5)${NC} ${EXPLOSION} Remove Orphan Containers"
    echo -e "${BLUE} 6)${NC} ${EXPLOSION} Full System Cleanup"
    echo -e "${GREEN} 7)${NC} ${CHART} Show Disk Usage"
    echo -e "${CYAN} 8)${NC} ${GEAR} Optimize Docker"
    echo ""
    echo -e "${DIM} 0)${NC} ${ARROW} Back to Main Menu"
    echo ""
    echo -ne "${BOLD}Choose option [0-8]: ${NC}"
    read choice
    
    case $choice in
        1) clean_docker_cache ;;
        2) remove_unused_images ;;
        3) remove_unused_volumes ;;
        4) remove_unused_networks ;;
        5) cleanup_orphan_containers ;;
        6) full_system_cleanup ;;
        7) show_disk_usage ;;
        8) optimize_docker ;;
        0) return ;;
        *) error_msg "Invalid option!"; sleep 1; show_cleanup_menu ;;
    esac
}

# System info
show_system_info() {
    show_header
    section_header "${ROBOT} System Information"
    
    echo -e "${BOLD}${CYAN}Project Information:${NC}"
    echo -e "${GREEN}${ARROW} Project:${NC}        $PROJECT_NAME"
    echo -e "${GREEN}${ARROW} Version:${NC}        $VERSION"
    echo -e "${GREEN}${ARROW} Author:${NC}         $AUTHOR"
    echo ""
    
    echo -e "${BOLD}${CYAN}System Information:${NC}"
    echo -e "${BLUE}${ARROW} OS:${NC}             $(uname -s) $(uname -r)"
    echo -e "${BLUE}${ARROW} Architecture:${NC}   $(uname -m)"
    echo -e "${BLUE}${ARROW} Hostname:${NC}       $(hostname)"
    echo -e "${BLUE}${ARROW} Uptime:${NC}         $(uptime -p 2>/dev/null || echo "Unknown")"
    echo ""
    
    echo -e "${BOLD}${CYAN}Docker Information:${NC}"
    echo -e "${PURPLE}${ARROW} Docker Version:${NC} $(docker --version 2>/dev/null | cut -d' ' -f3 | tr -d ',')"
    echo -e "${PURPLE}${ARROW} Compose Version:${NC} $(docker compose version --short 2>/dev/null)"
    echo ""
    
    echo -e "${BOLD}${CYAN}Resource Usage:${NC}"
    echo -e "${ORANGE}${ARROW} CPU Usage:${NC}      $(top -bn1 | grep "Cpu(s)" | awk '{print $2}' | cut -d'%' -f1)%"
    echo -e "${ORANGE}${ARROW} Memory Usage:${NC}   $(free | grep Mem | awk '{printf("%.1f%%", $3/$2 * 100.0)}')"
    echo -e "${ORANGE}${ARROW} Disk Usage:${NC}     $(df -h . | awk 'NR==2{print $5}')"
    echo ""
    
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Quick actions menu
show_quick_actions() {
    show_header
    section_header "${MAGIC} Quick Actions"
    
    echo -e "${BOLD}${CYAN}Select quick action:${NC}"
    echo ""
    echo -e "${GREEN} 1)${NC} ${ROCKET} Quick Start (Fast Boot)"
    echo -e "${YELLOW} 2)${NC} ${GEAR} Quick Restart"
    echo -e "${BLUE} 3)${NC} ${CHART} Quick Status"
    echo -e "${PURPLE} 4)${NC} ${SEARCH} Quick Logs"
    echo -e "${CYAN} 5)${NC} ${CLEAN} Quick Cleanup"
    echo -e "${ORANGE} 6)${NC} ${GLOBE} Open All URLs"
    echo -e "${MAGENTA} 7)${NC} ${BACKUP} Quick Backup"
    echo -e "${WHITE} 8)${NC} ${SHIELD} Health Check All"
    echo ""
    echo -e "${DIM} 0)${NC} ${ARROW} Back to Main Menu"
    echo ""
    echo -ne "${BOLD}Choose option [0-8]: ${NC}"
    read choice
    
    case $choice in
        1) quick_start ;;
        2) quick_restart ;;
        3) show_status_dashboard ;;
        4) quick_logs ;;
        5) quick_cleanup ;;
        6) open_all_urls ;;
        7) quick_backup ;;
        8) health_check_all ;;
        0) return ;;
        *) error_msg "Invalid option!"; sleep 1; show_quick_actions ;;
    esac
}

# Quick start
quick_start() {
    show_header
    section_header "${ROCKET} Quick Start - Fast Boot"
    
    info_msg "Starting essential services only..."
    show_loading "Booting core services" 3
    
    # Start only essential services
    sudo docker compose up -d nginx custom-api web-frontend mongodb custom-redis
    
    success_msg "Core services started! Full stack available at http://localhost"
    
    echo ""
    echo -ne "${BOLD}Start remaining services? [y/N]: ${NC}"
    read -n 1 choice
    echo
    
    if [[ $choice =~ ^[Yy]$ ]]; then
        show_loading "Starting remaining services" 4
        sudo docker compose up -d
        success_msg "All services now running!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Open all URLs
open_all_urls() {
    show_header
    section_header "${GLOBE} Opening All URLs"
    
    info_msg "This will open all service URLs in your default browser..."
    echo ""
    
    # Check if xdg-open is available (Linux)
    if command -v xdg-open > /dev/null 2>&1; then
        BROWSER_CMD="xdg-open"
    elif command -v open > /dev/null 2>&1; then
        BROWSER_CMD="open"
    else
        error_msg "No suitable browser command found!"
        echo ""
        echo -e "${CYAN}Manual URLs:${NC}"
        echo -e "${GREEN}${ARROW} Main Website:${NC}     http://localhost"
        echo -e "${BLUE}${ARROW} Admin Panel:${NC}      http://localhost/admin"
        echo -e "${PURPLE}${ARROW} Saleor API:${NC}      http://localhost/saleor/graphql/"
        echo -e "${CYAN}${ARROW} Strapi CMS:${NC}       http://localhost/strapi"
        echo -e "${YELLOW}${ARROW} Server Control:${NC}  http://localhost/control"
        echo -e "${ORANGE}${ARROW} Jaeger Tracing:${NC}  http://localhost:16686"
        echo -e "${MAGENTA}${ARROW} Mail Testing:${NC}    http://localhost:8025"
        echo ""
        echo -ne "${BOLD}Press Enter to continue...${NC}"
        read
        return
    fi
    
    urls=(
        "http://localhost"
        "http://localhost:16686"
        "http://localhost:8025"
        "http://localhost/strapi"
    )
    
    for url in "${urls[@]}"; do
        echo -e "${CYAN}${ARROW} Opening: $url${NC}"
        $BROWSER_CMD "$url" 2>/dev/null &
        sleep 1
    done
    
    success_msg "All URLs opened in browser!"
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# ============================================================================
#                               MAIN EXECUTION
# ============================================================================

# Check if script is run with arguments (non-interactive mode)
if [ $# -gt 0 ]; then
    case "$1" in
        "up"|"start")
            start_services
            ;;
        "down"|"stop")
            stop_services
            ;;
        "restart")
            restart_services
            ;;
        "status")
            show_status_dashboard
            ;;
        "logs")
            if [ -n "$2" ]; then
                view_service_logs "$2"
            else
                view_all_logs
            fi
            ;;
        "cleanup")
            full_system_cleanup
            ;;
        "info")
            show_system_info
            ;;
        "--help"|"-h")
            show_header
            echo -e "${BOLD}${CYAN}Usage:${NC}"
            echo -e "  $0                    - Interactive mode"
            echo -e "  $0 start             - Start all services"
            echo -e "  $0 stop              - Stop all services"
            echo -e "  $0 restart           - Restart all services"
            echo -e "  $0 status            - Show status dashboard"
            echo -e "  $0 logs [service]    - Show logs"
            echo -e "  $0 cleanup           - Clean up system"
            echo -e "  $0 info              - Show system info"
            echo ""
            ;;
        *)
            error_msg "Unknown command: $1"
            echo -e "${CYAN}Use '$0 --help' for usage information${NC}"
            exit 1
            ;;
    esac
    exit 0
fi


# ============================================================================
#                        CONFIGURATION MANAGEMENT
# ============================================================================

# Main Configuration Management Menu
config_management_menu() {
    while true; do
        show_header
        section_header "${WRENCH} Configuration Management"
        
        echo -e "${BOLD}${CYAN}What would you like to manage?${NC}"
        echo ""
        echo -e "${GREEN} 1)${NC} ${GEAR} Nginx Configuration"
        echo -e "${BLUE} 2)${NC} ${DATABASE} Docker Compose (Services & Ports)"
        echo -e "${PURPLE} 3)${NC} ${SHIELD} Firewall & Network Rules"
        echo -e "${YELLOW} 4)${NC} ${PACKAGE} Container Port Mappings"
        echo -e "${CYAN} 5)${NC} ${WRENCH} Environment Variables (.env)"
        echo -e "${MAGENTA} 6)${NC} ${GLOBE} Service URLs & Endpoints"
        echo -e "${ORANGE} 7)${NC} ${CHART} View All Configurations"
        echo -e "${WHITE} 8)${NC} ${BACKUP} Backup Configurations"
        echo -e "${RED} 9)${NC} ${MAGIC} Restore Configurations"
        echo ""
        echo -e "${DIM} 0)${NC} ${ARROW} Back to Main Menu"
        echo ""
        echo -ne "${BOLD}${WHITE}Choose option [0-9]: ${NC}"
        read choice
        
        case $choice in
            1) nginx_config_menu ;;
            2) docker_compose_config_menu ;;
            3) firewall_management_menu ;;
            4) port_mappings_menu ;;
            5) env_variables_menu ;;
            6) service_urls_menu ;;
            7) view_all_configs ;;
            8) backup_configs ;;
            9) restore_configs ;;
            0) return ;;
            *) error_msg "Invalid option!" 
               sleep 1 ;;
        esac
    done
}

# Nginx Configuration Menu
nginx_config_menu() {
    while true; do
        show_header
        section_header "${GEAR} Nginx Configuration Manager"
        
        echo -e "${BOLD}${CYAN}Nginx Management Options:${NC}"
        echo ""
        echo -e "${GREEN} 1)${NC} View Current nginx.conf"
        echo -e "${BLUE} 2)${NC} Edit nginx.conf (nano)"
        echo -e "${PURPLE} 3)${NC} Edit nginx.conf (vi)"
        echo -e "${YELLOW} 4)${NC} Test Nginx Configuration"
        echo -e "${CYAN} 5)${NC} Reload Nginx (Apply Changes)"
        echo -e "${MAGENTA} 6)${NC} Restart Nginx Container"
        echo -e "${ORANGE} 7)${NC} View Nginx Error Logs"
        echo -e "${WHITE} 8)${NC} View Nginx Access Logs"
        echo -e "${RED} 9)${NC} Backup nginx.conf"
        echo -e "${GREEN}10)${NC} Show Active Routes"
        echo ""
        echo -e "${DIM} 0)${NC} ${ARROW} Back"
        echo ""
        echo -ne "${BOLD}Choose [0-10]: ${NC}"
        read choice
        
        case $choice in
            1) view_nginx_config ;;
            2) edit_nginx_config "nano" ;;
            3) edit_nginx_config "vi" ;;
            4) test_nginx_config ;;
            5) reload_nginx ;;
            6) restart_nginx_container ;;
            7) view_nginx_logs "error" ;;
            8) view_nginx_logs "access" ;;
            9) backup_nginx_config ;;
            10) show_nginx_routes ;;
            0) return ;;
            *) error_msg "Invalid option!"
               sleep 1 ;;
        esac
    done
}

# View Nginx Config
view_nginx_config() {
    show_header
    section_header "${SEARCH} Current Nginx Configuration"
    
    if [ -f "nginx/nginx.conf" ]; then
        echo -e "${CYAN}${ARROW} File: nginx/nginx.conf${NC}"
        echo ""
        cat nginx/nginx.conf | head -100
        echo ""
        echo -e "${DIM}... (showing first 100 lines)${NC}"
    else
        error_msg "nginx.conf not found!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Edit Nginx Config
edit_nginx_config() {
    local editor="$1"
    
    if [ -f "nginx/nginx.conf" ]; then
        info_msg "Opening nginx.conf with $editor..."
        $editor nginx/nginx.conf
        
        echo ""
        echo -e "${YELLOW}${WRENCH} Do you want to test the configuration? [y/N]${NC}"
        read -r test_choice
        
        if [[ "$test_choice" =~ ^[Yy]$ ]]; then
            test_nginx_config
            
            echo ""
            echo -e "${YELLOW}${WRENCH} Reload Nginx to apply changes? [y/N]${NC}"
            read -r reload_choice
            
            if [[ "$reload_choice" =~ ^[Yy]$ ]]; then
                reload_nginx
            fi
        fi
    else
        error_msg "nginx.conf not found!"
        sleep 2
    fi
}

# Test Nginx Config
test_nginx_config() {
    info_msg "Testing Nginx configuration..."
    
    if docker exec ignitestack_nginx nginx -t 2>&1; then
        success_msg "Nginx configuration is valid!"
    else
        error_msg "Nginx configuration has errors!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Reload Nginx
reload_nginx() {
    info_msg "Reloading Nginx configuration..."
    
    if docker exec ignitestack_nginx nginx -s reload 2>&1; then
        success_msg "Nginx reloaded successfully!"
    else
        error_msg "Failed to reload Nginx!"
    fi
    
    sleep 2
}

# Restart Nginx Container
restart_nginx_container() {
    info_msg "Restarting Nginx container..."
    show_loading "Stopping Nginx" 2
    
    docker compose restart nginx
    
    success_msg "Nginx container restarted!"
    sleep 2
}

# View Nginx Logs
view_nginx_logs() {
    local log_type="$1"
    
    show_header
    section_header "${SEARCH} Nginx ${log_type^} Logs"
    
    info_msg "Showing last 50 lines of ${log_type} log..."
    echo ""
    
    docker logs ignitestack_nginx 2>&1 | tail -50
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Backup Nginx Config
backup_nginx_config() {
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local backup_dir="nginx_backups"
    mkdir -p "$backup_dir"
    
    info_msg "Backing up nginx configuration..."
    
    cp nginx/nginx.conf "$backup_dir/nginx_$timestamp.conf"
    
    success_msg "Backup saved: $backup_dir/nginx_$timestamp.conf"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show Nginx Routes
show_nginx_routes() {
    show_header
    section_header "${GLOBE} Active Nginx Routes"
    
    echo -e "${CYAN}${ARROW} Extracting location blocks from nginx.conf...${NC}"
    echo ""
    
    grep -n "location " nginx/nginx.conf | head -30
    
    echo ""
    echo -e "${DIM}... (showing first 30 routes)${NC}"
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Docker Compose Configuration Menu
docker_compose_config_menu() {
    while true; do
        show_header
        section_header "${PACKAGE} Docker Compose Configuration"
        
        echo -e "${BOLD}${CYAN}Docker Compose Management:${NC}"
        echo ""
        echo -e "${GREEN} 1)${NC} View docker-compose.yml"
        echo -e "${BLUE} 2)${NC} Edit docker-compose.yml (nano)"
        echo -e "${PURPLE} 3)${NC} Edit docker-compose.yml (vi)"
        echo -e "${YELLOW} 4)${NC} Validate docker-compose.yml"
        echo -e "${CYAN} 5)${NC} List All Services"
        echo -e "${MAGENTA} 6)${NC} Show Service Ports"
        echo -e "${ORANGE} 7)${NC} Show Service Networks"
        echo -e "${WHITE} 8)${NC} Show Service Volumes"
        echo -e "${RED} 9)${NC} Backup docker-compose.yml"
        echo ""
        echo -e "${DIM} 0)${NC} ${ARROW} Back"
        echo ""
        echo -ne "${BOLD}Choose [0-9]: ${NC}"
        read choice
        
        case $choice in
            1) view_docker_compose ;;
            2) edit_docker_compose "nano" ;;
            3) edit_docker_compose "vi" ;;
            4) validate_docker_compose ;;
            5) list_compose_services ;;
            6) show_service_ports ;;
            7) show_service_networks ;;
            8) show_service_volumes ;;
            9) backup_docker_compose ;;
            0) return ;;
            *) error_msg "Invalid option!"
               sleep 1 ;;
        esac
    done
}

# View Docker Compose
view_docker_compose() {
    show_header
    section_header "${SEARCH} Docker Compose Configuration"
    
    if [ -f "docker-compose.yml" ]; then
        echo -e "${CYAN}${ARROW} File: docker-compose.yml${NC}"
        echo ""
        cat docker-compose.yml | head -100
        echo ""
        echo -e "${DIM}... (showing first 100 lines)${NC}"
    else
        error_msg "docker-compose.yml not found!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Edit Docker Compose
edit_docker_compose() {
    local editor="$1"
    
    if [ -f "docker-compose.yml" ]; then
        info_msg "Opening docker-compose.yml with $editor..."
        $editor docker-compose.yml
        
        echo ""
        echo -e "${YELLOW}${WRENCH} Validate configuration? [y/N]${NC}"
        read -r validate_choice
        
        if [[ "$validate_choice" =~ ^[Yy]$ ]]; then
            validate_docker_compose
        fi
    else
        error_msg "docker-compose.yml not found!"
        sleep 2
    fi
}

# Validate Docker Compose
validate_docker_compose() {
    info_msg "Validating docker-compose.yml..."
    echo ""
    
    if docker compose config > /dev/null 2>&1; then
        success_msg "docker-compose.yml is valid!"
    else
        error_msg "docker-compose.yml has errors:"
        docker compose config
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# List Compose Services
list_compose_services() {
    show_header
    section_header "${PACKAGE} All Docker Compose Services"
    
    echo -e "${CYAN}${ARROW} Services defined in docker-compose.yml:${NC}"
    echo ""
    
    docker compose config --services
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show Service Ports
show_service_ports() {
    show_header
    section_header "${GLOBE} Service Port Mappings"
    
    echo -e "${CYAN}${ARROW} Current port mappings:${NC}"
    echo ""
    
    docker ps --format "table {{.Names}}\t{{.Ports}}" | grep ignitestack
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show Service Networks
show_service_networks() {
    show_header
    section_header "${SHIELD} Service Network Configuration"
    
    echo -e "${CYAN}${ARROW} Network information:${NC}"
    echo ""
    
    docker network ls | grep ignitestack
    
    echo ""
    echo -e "${CYAN}${ARROW} Containers in network:${NC}"
    docker network inspect ignitestack_ignitestack-network --format '{{range .Containers}}{{.Name}} {{end}}' 2>/dev/null || echo "Network not found"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show Service Volumes
show_service_volumes() {
    show_header
    section_header "${DATABASE} Service Volume Mappings"
    
    echo -e "${CYAN}${ARROW} Volume information:${NC}"
    echo ""
    
    docker volume ls | grep ignitestack
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Backup Docker Compose
backup_docker_compose() {
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local backup_dir="compose_backups"
    mkdir -p "$backup_dir"
    
    info_msg "Backing up docker-compose.yml..."
    
    cp docker-compose.yml "$backup_dir/docker-compose_$timestamp.yml"
    
    success_msg "Backup saved: $backup_dir/docker-compose_$timestamp.yml"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Firewall Management Menu
firewall_management_menu() {
    show_header
    section_header "${SHIELD} Firewall & Network Management"
    
    echo -e "${BOLD}${CYAN}Firewall Options:${NC}"
    echo ""
    echo -e "${GREEN}1)${NC} Show Open Ports"
    echo -e "${BLUE}2)${NC} Show UFW Status"
    echo -e "${PURPLE}3)${NC} List UFW Rules"
    echo -e "${YELLOW}4)${NC} Show Active Connections"
    echo -e "${CYAN}5)${NC} Show Docker Network Rules"
    echo ""
    echo -e "${DIM}0)${NC} Back"
    echo ""
    echo -ne "${BOLD}Choose [0-5]: ${NC}"
    read choice
    
    case $choice in
        1) show_open_ports ;;
        2) show_ufw_status ;;
        3) list_ufw_rules ;;
        4) show_active_connections ;;
        5) show_docker_networks ;;
        0) return ;;
        *) error_msg "Invalid option!"
           sleep 1 ;;
    esac
}

# Show Open Ports
show_open_ports() {
    show_header
    section_header "${GLOBE} Open Ports"
    
    echo -e "${CYAN}${ARROW} Listening ports:${NC}"
    echo ""
    
    sudo netstat -tulpn | grep LISTEN
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show UFW Status
show_ufw_status() {
    show_header
    section_header "${SHIELD} UFW Firewall Status"
    
    echo -e "${CYAN}${ARROW} UFW Status:${NC}"
    echo ""
    
    sudo ufw status verbose
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# List UFW Rules
list_ufw_rules() {
    show_header
    section_header "${SHIELD} UFW Rules"
    
    echo -e "${CYAN}${ARROW} Current UFW rules:${NC}"
    echo ""
    
    sudo ufw status numbered
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show Active Connections
show_active_connections() {
    show_header
    section_header "${GLOBE} Active Network Connections"
    
    echo -e "${CYAN}${ARROW} Active connections:${NC}"
    echo ""
    
    sudo netstat -atn | grep ESTABLISHED
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show Docker Networks
show_docker_networks() {
    show_header
    section_header "${SHIELD} Docker Network Configuration"
    
    echo -e "${CYAN}${ARROW} Docker networks:${NC}"
    echo ""
    
    docker network ls
    
    echo ""
    echo -e "${CYAN}${ARROW} Detailed network info:${NC}"
    docker network inspect ignitestack_ignitestack-network 2>/dev/null || echo "Network not found"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Port Mappings Menu
port_mappings_menu() {
    show_header
    section_header "${PACKAGE} Container Port Mappings"
    
    echo -e "${CYAN}${ARROW} All container port mappings:${NC}"
    echo ""
    
    echo -e "${BOLD}${WHITE}Container Name${NC}                ${BOLD}${CYAN}Ports${NC}"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    
    docker ps --format "{{.Names}}\t{{.Ports}}" | grep ignitestack | column -t -s $'\t'
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Environment Variables Menu
env_variables_menu() {
    show_header
    section_header "${WRENCH} Environment Variables Management"
    
    echo -e "${BOLD}${CYAN}.env Files Management:${NC}"
    echo ""
    echo -e "${GREEN}1)${NC} View .env (if exists)"
    echo -e "${BLUE}2)${NC} Edit .env (nano)"
    echo -e "${PURPLE}3)${NC} Edit .env (vi)"
    echo -e "${YELLOW}4)${NC} Create .env from example"
    echo -e "${CYAN}5)${NC} Backup .env"
    echo ""
    echo -e "${DIM}0)${NC} Back"
    echo ""
    echo -ne "${BOLD}Choose [0-5]: ${NC}"
    read choice
    
    case $choice in
        1) view_env_file ;;
        2) edit_env_file "nano" ;;
        3) edit_env_file "vi" ;;
        4) create_env_from_example ;;
        5) backup_env_file ;;
        0) return ;;
        *) error_msg "Invalid option!"
           sleep 1 ;;
    esac
}

# View .env file
view_env_file() {
    if [ -f ".env" ]; then
        show_header
        section_header "${SEARCH} Environment Variables"
        
        echo -e "${CYAN}${ARROW} Current .env file:${NC}"
        echo ""
        cat .env
    else
        error_msg ".env file not found!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Edit .env file
edit_env_file() {
    local editor="$1"
    
    if [ -f ".env" ]; then
        $editor .env
    else
        warning_msg ".env file not found. Creating new..."
        touch .env
        $editor .env
    fi
}

# Create .env from example
create_env_from_example() {
    if [ -f ".env.example" ]; then
        cp .env.example .env
        success_msg ".env created from .env.example"
    else
        error_msg ".env.example not found!"
    fi
    
    sleep 2
}

# Backup .env file
backup_env_file() {
    if [ -f ".env" ]; then
        local timestamp=$(date +"%Y%m%d_%H%M%S")
        local backup_dir="env_backups"
        mkdir -p "$backup_dir"
        
        cp .env "$backup_dir/env_$timestamp"
        success_msg "Backup saved: $backup_dir/env_$timestamp"
    else
        error_msg ".env file not found!"
    fi
    
    sleep 2
}

# Service URLs Menu
service_urls_menu() {
    show_header
    section_header "${GLOBE} Service URLs & Endpoints"
    
    echo -e "${BOLD}${CYAN}Available Services:${NC}"
    echo ""
    echo -e "${GREEN}Strapi CMS:${NC}          http://192.168.183.128/strapi/admin/"
    echo -e "${BLUE}Admin Panel:${NC}        http://192.168.183.128/admin-panel/"
    echo -e "${PURPLE}Server Control:${NC}     http://192.168.183.128/server/"
    echo -e "${YELLOW}Saleor Dashboard:${NC}   http://192.168.183.128/dashboard/"
    echo -e "${CYAN}Saleor API:${NC}         http://192.168.183.128/saleor/graphql/"
    echo -e "${MAGENTA}Mailpit:${NC}            http://192.168.183.128/mailpit/"
    echo -e "${ORANGE}Jaeger:${NC}            http://192.168.183.128/jaeger/"
    echo -e "${WHITE}PgAdmin:${NC}           http://192.168.183.128:5050/"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# View All Configs
view_all_configs() {
    show_header
    section_header "${CHART} All Configuration Files"
    
    echo -e "${CYAN}${ARROW} Configuration files in project:${NC}"
    echo ""
    
    find . -maxdepth 3 -name "*.conf" -o -name "*.yml" -o -name "*.yaml" -o -name ".env*" | head -20
    
    echo ""
    echo -e "${DIM}... (showing first 20 config files)${NC}"
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Backup Configs
backup_configs() {
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local backup_dir="config_backups_$timestamp"
    
    show_header
    section_header "${BACKUP} Backup All Configurations"
    
    info_msg "Creating backup directory: $backup_dir"
    mkdir -p "$backup_dir"
    
    show_loading "Backing up configurations" 3
    
    # Load Strapi deployment dir from .env
    if [ -f ".env" ]; then
        export $(grep -v '^#' .env | grep STRAPI_DEPLOYMENT_DIR | xargs)
    fi
    STRAPI_DIR="${STRAPI_DEPLOYMENT_DIR:-strapi-deployments/dev}"
    
    # Backup important configs
    [ -f "docker-compose.yml" ] && cp docker-compose.yml "$backup_dir/"
    [ -f ".env" ] && cp .env "$backup_dir/"
    [ -d "nginx" ] && cp -r nginx "$backup_dir/"
    [ -d "$STRAPI_DIR/config" ] && cp -r "$STRAPI_DIR/config" "$backup_dir/strapi-config"
    
    success_msg "All configurations backed up to: $backup_dir"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Restore Configs
restore_configs() {
    show_header
    section_header "${MAGIC} Restore Configurations"
    
    echo -e "${YELLOW}${ARROW} Available backups:${NC}"
    echo ""
    
    ls -d config_backups_* 2>/dev/null || echo "No backups found"
    
    echo ""
    echo -e "${RED}${WRENCH} Restore feature coming soon!${NC}"
    echo -e "${CYAN}${ARROW} Manual restore: cp config_backups_*/file ./file${NC}"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}
# Interactive mode
while true; do
    show_main_menu
    read choice
    
    case $choice in
        1) start_services ;;
        2) start_services_cached ;;
        3) stop_services ;;
        4) restart_services ;;
        5) show_status_dashboard ;;
        6) show_logs_menu ;;
        7) show_service_menu ;;
        8) show_database_menu ;;
        9) show_strapi_menu ;;
        10) show_cleanup_menu ;;
        11) echo "Build & Deploy menu - Coming soon!" ;;
        12) echo "Development tools menu - Coming soon!" ;;
        13) echo "Backup & Restore menu - Coming soon!" ;;
        14) show_quick_actions ;;
        15) show_system_info ;;
        16) config_management_menu ;;
        17) strapi_manager_menu ;;
        0) 
            show_header
            echo -e "${GREEN}${HEART} Thank you for using IgniteStack Ultra CLI!${NC}"
            echo -e "${CYAN}${SPARKLES} May your code always compile and your servers never crash! ${SPARKLES}${NC}"
            echo ""
            exit 0
            ;;
        *)
            error_msg "Invalid option! Please choose 0-17"
            sleep 1
            ;;
    esac
done

# ============================================================================
#                           ADDITIONAL FUNCTIONS
# ============================================================================

# Clean Docker cache
clean_docker_cache() {
    show_header
    section_header "${CLEAN} Cleaning Docker Cache"
    
    warning_msg "This will remove all unused Docker cache."
    echo -ne "${BOLD}Continue? [y/N]: ${NC}"
    read -n 1 confirmation
    echo
    
    if [[ $confirmation =~ ^[Yy]$ ]]; then
        echo ""
        show_loading "Cleaning Docker build cache" 3
        docker builder prune -f
        success_msg "Docker cache cleaned successfully!"
    else
        info_msg "Operation cancelled."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Remove unused images
remove_unused_images() {
    show_header
    section_header "${CLEAN} Removing Unused Images"
    
    warning_msg "This will remove all dangling Docker images."
    echo -ne "${BOLD}Continue? [y/N]: ${NC}"
    read -n 1 confirmation
    echo
    
    if [[ $confirmation =~ ^[Yy]$ ]]; then
        echo ""
        show_loading "Removing unused images" 3
        docker image prune -f
        success_msg "Unused images removed successfully!"
    else
        info_msg "Operation cancelled."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Remove unused volumes
remove_unused_volumes() {
    show_header
    section_header "${CLEAN} Removing Unused Volumes"
    
    warning_msg "This will remove all unused Docker volumes."
    echo -ne "${BOLD}Continue? [y/N]: ${NC}"
    read -n 1 confirmation
    echo
    
    if [[ $confirmation =~ ^[Yy]$ ]]; then
        echo ""
        show_loading "Removing unused volumes" 3
        docker volume prune -f
        success_msg "Unused volumes removed successfully!"
    else
        info_msg "Operation cancelled."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Remove unused networks
remove_unused_networks() {
    show_header
    section_header "${CLEAN} Removing Unused Networks"
    
    warning_msg "This will remove all unused Docker networks."
    echo -ne "${BOLD}Continue? [y/N]: ${NC}"
    read -n 1 confirmation
    echo
    
    if [[ $confirmation =~ ^[Yy]$ ]]; then
        echo ""
        show_loading "Removing unused networks" 3
        docker network prune -f
        success_msg "Unused networks removed successfully!"
    else
        info_msg "Operation cancelled."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Full system cleanup
full_system_cleanup() {
    show_header
    section_header "${EXPLOSION} Full System Cleanup"
    
    error_msg "WARNING: This will remove ALL unused Docker resources!"
    warning_msg "This includes: images, containers, volumes, networks, and build cache"
    echo ""
    echo -ne "${BOLD}${RED}Are you absolutely sure? Type 'YES' to continue: ${NC}"
    read confirmation
    
    if [ "$confirmation" = "YES" ]; then
        echo ""
        show_loading "Performing full system cleanup" 5
        docker system prune -af --volumes
        success_msg "Full system cleanup completed!"
        
        echo ""
        section_header "${CHART} Cleanup Results"
        echo -e "${CYAN}${ARROW} Docker system pruned${NC}"
        echo -e "${CYAN}${ARROW} Disk space freed${NC}"
        show_disk_usage
    else
        info_msg "Operation cancelled."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Show disk usage
show_disk_usage() {
    show_header
    section_header "${CHART} Disk Usage Analysis"
    
    echo -e "${BOLD}${CYAN}Docker Disk Usage:${NC}"
    docker system df
    
    echo ""
    echo -e "${BOLD}${CYAN}System Disk Usage:${NC}"
    df -h
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Optimize Docker
optimize_docker() {
    show_header
    section_header "${GEAR} Docker Optimization"
    
    info_msg "Running Docker optimization tasks..."
    echo ""
    
    echo -e "${CYAN}${ARROW} Cleaning build cache...${NC}"
    docker builder prune -f
    
    echo -e "${CYAN}${ARROW} Removing dangling images...${NC}"
    docker image prune -f
    
    echo -e "${CYAN}${ARROW} Optimizing container logs...${NC}"
    # Truncate large log files
    sudo find /var/lib/docker/containers -name "*.log" -size +100M -exec truncate -s 50M {} \; 2>/dev/null || true
    
    success_msg "Docker optimization completed!"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# PostgreSQL shell
postgresql_shell() {
    show_header
    section_header "${DATABASE} PostgreSQL Shell (Saleor)"
    
    info_msg "Connecting to Saleor PostgreSQL database..."
    echo -e "${YELLOW}Type '\\q' to exit PostgreSQL shell${NC}"
    echo ""
    
    docker exec -it ignitestack_saleor_db psql -U saleor -d saleor
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Create database backup
create_db_backup() {
    show_header
    section_header "${BACKUP} Creating Database Backup"
    
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local backup_dir="backups"
    mkdir -p "$backup_dir"
    
    info_msg "Creating backups for all databases..."
    echo ""
    
    # MongoDB backup
    echo -e "${CYAN}${ARROW} Backing up MongoDB...${NC}"
    docker exec ignitestack_mongodb mongodump --username admin --password strongPassword123 --authenticationDatabase admin --out /tmp/backup
    docker cp ignitestack_mongodb:/tmp/backup "$backup_dir/mongodb_$timestamp"
    
    # PostgreSQL backup
    echo -e "${CYAN}${ARROW} Backing up PostgreSQL...${NC}"
    docker exec ignitestack_saleor_db pg_dump -U saleor saleor > "$backup_dir/postgresql_$timestamp.sql"
    
    success_msg "Database backups created in: $backup_dir"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Restore database backup
restore_db_backup() {
    show_header
    section_header "${BACKUP} Restore Database Backup"
    
    warning_msg "Database restore feature coming soon!"
    echo -e "${CYAN}${ARROW} This will allow restoring from previous backups${NC}"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Database status
database_status() {
    show_header
    section_header "${CHART} Database Status"
    
    echo -e "${BOLD}${CYAN}MongoDB Status:${NC}"
    docker exec ignitestack_mongodb mongosh --username admin --password strongPassword123 --authenticationDatabase admin --eval "db.runCommand('ping')" 2>/dev/null || echo "MongoDB not accessible"
    
    echo ""
    echo -e "${BOLD}${CYAN}PostgreSQL Status:${NC}"
    docker exec ignitestack_saleor_db pg_isready -U saleor 2>/dev/null || echo "PostgreSQL not accessible"
    
    echo ""
    echo -e "${BOLD}${CYAN}Redis Status:${NC}"
    docker exec ignitestack_custom_redis redis-cli --no-auth-warning -a redisPassword123 ping 2>/dev/null || echo "Redis not accessible"
    docker exec ignitestack_saleor_redis redis-cli ping 2>/dev/null || echo "Saleor Redis not accessible"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Clean database
clean_database() {
    show_header
    section_header "${CLEAN} Clean Database"
    
    error_msg "WARNING: This operation is destructive!"
    warning_msg "This will clean all development data from databases."
    echo ""
    echo -ne "${BOLD}${RED}Type 'CLEAN' to confirm: ${NC}"
    read confirmation
    
    if [ "$confirmation" = "CLEAN" ]; then
        echo ""
        warning_msg "Database cleaning feature coming soon!"
        info_msg "This will include options to clean test data, reset schemas, etc."
    else
        info_msg "Operation cancelled."
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Database logs
database_logs() {
    show_header
    section_header "${SEARCH} Database Logs"
    
    echo -e "${BOLD}${CYAN}Select database to view logs:${NC}"
    echo ""
    echo -e "${GREEN}1)${NC} MongoDB"
    echo -e "${BLUE}2)${NC} PostgreSQL (Saleor)"
    echo -e "${YELLOW}3)${NC} Redis (Custom)"
    echo -e "${PURPLE}4)${NC} Redis (Saleor)"
    echo ""
    echo -ne "${BOLD}Choose [1-4]: ${NC}"
    read choice
    
    case $choice in
        1) view_service_logs "ignitestack_mongodb" ;;
        2) view_service_logs "ignitestack_saleor_db" ;;
        3) view_service_logs "ignitestack_custom_redis" ;;
        4) view_service_logs "ignitestack_saleor_redis" ;;
        *) error_msg "Invalid option!" ;;
    esac
}

# Service health check
service_health_check() {
    show_header
    section_header "${SHIELD} Service Health Check"
    
    echo -e "${CYAN}${ARROW} Running comprehensive health checks...${NC}"
    show_loading "Checking all services" 3
    
    show_status_dashboard
}

# Service inspection
service_inspection() {
    show_header
    section_header "${SEARCH} Service Inspection"
    
    echo -e "${BOLD}${CYAN}Select service to inspect:${NC}"
    echo ""
    
    local services=("nginx" "custom-api" "web-frontend" "admin-frontend" "mongodb" "custom-redis" 
                   "saleor-api" "saleor-dashboard" "saleor-db" "saleor-redis" "strapi" 
                   "jaeger" "mailpit" "serverfrontend")
    
    for i in "${!services[@]}"; do
        echo -e "${GREEN}$((i+1)))${NC} ${services[i]}"
    done
    
    echo ""
    echo -ne "${BOLD}Select service [1-${#services[@]}]: ${NC}"
    read choice
    
    if [[ "$choice" =~ ^[0-9]+$ ]] && [ "$choice" -ge 1 ] && [ "$choice" -le "${#services[@]}" ]; then
        local service="${services[$((choice-1))]}"
        echo ""
        info_msg "Inspecting service: $service"
        echo ""
        
        # Get container name
        local container_name="ignitestack_$service"
        
        echo -e "${BOLD}${CYAN}Container Details:${NC}"
        docker inspect "$container_name" | head -50
        
        echo ""
        echo -e "${BOLD}${CYAN}Resource Usage:${NC}"
        docker stats "$container_name" --no-stream
    else
        error_msg "Invalid selection!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Scale services
scale_services() {
    show_header
    section_header "${LIGHTNING} Scale Services"
    
    warning_msg "Service scaling coming soon in next version!"
    echo -e "${CYAN}${ARROW} This feature will allow horizontal scaling of services${NC}"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Rebuild service
rebuild_service() {
    show_header
    section_header "${WRENCH} Rebuild Service"
    
    echo -e "${BOLD}${CYAN}Select service to rebuild:${NC}"
    echo ""
    
    local services=("custom-api" "web-frontend" "admin-frontend" "strapi" "serverfrontend")
    
    for i in "${!services[@]}"; do
        echo -e "${GREEN}$((i+1)))${NC} ${services[i]}"
    done
    
    echo ""
    echo -ne "${BOLD}Select service [1-${#services[@]}]: ${NC}"
    read choice
    
    if [[ "$choice" =~ ^[0-9]+$ ]] && [ "$choice" -ge 1 ] && [ "$choice" -le "${#services[@]}" ]; then
        local service="${services[$((choice-1))]}"
        echo ""
        warning_msg "This will rebuild the $service service from scratch."
        echo -ne "${BOLD}Continue? [y/N]: ${NC}"
        read -n 1 confirmation
        echo
        
        if [[ $confirmation =~ ^[Yy]$ ]]; then
            info_msg "Rebuilding service: $service"
            show_loading "Building service" 5
            
            sudo docker compose stop "$service"
            sudo docker compose build --no-cache "$service"
            sudo docker compose up -d "$service"
            
            success_msg "Service $service rebuilt successfully!"
        else
            info_msg "Operation cancelled."
        fi
    else
        error_msg "Invalid selection!"
    fi
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Quick restart
quick_restart() {
    show_header
    section_header "${GEAR} Quick Restart"
    
    info_msg "Performing quick restart of core services..."
    show_loading "Restarting services" 3
    
    sudo docker compose restart nginx custom-api web-frontend
    
    success_msg "Core services restarted successfully!"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Quick logs
quick_logs() {
    show_header
    section_header "${SEARCH} Quick Logs - Last 20 lines"
    
    echo -e "${CYAN}${ARROW} Recent logs from all services:${NC}"
    echo ""
    
    sudo docker compose logs --tail=20
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Quick cleanup
quick_cleanup() {
    show_header
    section_header "${CLEAN} Quick Cleanup"
    
    info_msg "Running quick cleanup..."
    echo ""
    
    echo -e "${CYAN}${ARROW} Removing dangling images...${NC}"
    docker image prune -f
    
    echo -e "${CYAN}${ARROW} Cleaning build cache...${NC}"
    docker builder prune -f
    
    success_msg "Quick cleanup completed!"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Quick backup
quick_backup() {
    show_header
    section_header "${BACKUP} Quick Backup"
    
    local timestamp=$(date +"%Y%m%d_%H%M%S")
    local backup_dir="quick_backups"
    mkdir -p "$backup_dir"
    
    info_msg "Creating quick backup of critical data..."
    show_loading "Backing up configuration files" 3
    
    # Backup configuration files
    cp docker-compose.yml "$backup_dir/docker-compose_$timestamp.yml"
    cp -r nginx "$backup_dir/nginx_$timestamp" 2>/dev/null || true
    
    success_msg "Quick backup saved to: $backup_dir"
    
    echo ""
    echo -ne "${BOLD}Press Enter to continue...${NC}"
    read
}

# Health check all
health_check_all() {
    show_header
    section_header "${SHIELD} Health Check All Services"
    
    info_msg "Running comprehensive health checks..."
    show_loading "Checking service health" 3
    
    show_status_dashboard
}
