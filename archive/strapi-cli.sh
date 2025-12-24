#!/bin/bash

# 🎨 Color Definitions
CYAN='\033[0;36m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
BLUE='\033[0;34m'
MAGENTA='\033[0;35m'
WHITE='\033[1;37m'
GRAY='\033[0;90m'
NC='\033[0m' # No Color

# 📁 Load Strapi Directory from .env
if [ -f ".env" ]; then
    export $(grep -v '^#' .env | grep STRAPI_DEPLOYMENT_DIR | xargs)
fi
STRAPI_DIR="${STRAPI_DEPLOYMENT_DIR:-./strapi-deployments/dev}"

# 🎯 Header Function
print_header() {
    clear
    echo -e "${CYAN}╔════════════════════════════════════════════════════════════════╗${NC}"
    echo -e "${CYAN}║${WHITE}                     🚀 Strapi CMS Manager                      ${CYAN}║${NC}"
    echo -e "${CYAN}╚════════════════════════════════════════════════════════════════╝${NC}"
    echo ""
}

# � Helper Function - Get Strapi Container Name
get_strapi_container() {
    # Try to find any running Strapi container
    local container=$(docker ps --format '{{.Names}}' | grep -i strapi | head -n 1)
    echo "$container"
}

# �📊 Status Check Function
check_strapi_status() {
    # Check for any running Strapi container (flexible matching)
    STRAPI_CONTAINERS=$(docker ps --format '{{.Names}}' | grep -i strapi)
    
    if [ -n "$STRAPI_CONTAINERS" ]; then
        echo -e "${GREEN}✅ Strapi Containers Running:${NC}"
        while IFS= read -r container; do
            # Determine mode
            if echo "$container" | grep -qi "dev"; then
                MODE="Development Mode"
            else
                MODE="Production Mode"
            fi
            
            # Get container details
            PORTS=$(docker ps --filter "name=$container" --format "{{.Ports}}")
            STATUS=$(docker ps --filter "name=$container" --format "{{.Status}}")
            
            echo -e "   ${CYAN}🔹 $container${NC} (${YELLOW}$MODE${NC})"
            echo -e "      Port: ${WHITE}$PORTS${NC} | Status: ${GREEN}$STATUS${NC}"
        done <<< "$STRAPI_CONTAINERS"
    else
        echo -e "${RED}❌ Strapi is not running${NC}"
    fi
    echo ""
}

# 🔧 Development Mode Functions
start_dev_mode() {
    print_header
    echo -e "${YELLOW}🔧 Starting Strapi in Development Mode...${NC}"
    echo ""
    
    # Check if npm is available
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}❌ npm is not installed!${NC}"
        echo ""
        echo -e "${YELLOW}Please use Docker mode (option 2) or install Node.js:${NC}"
        echo -e "${CYAN}   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -${NC}"
        echo -e "${CYAN}   sudo apt-get install -y nodejs${NC}"
        echo ""
        read -p "Press Enter to continue..."
        return
    fi
    
    cd "$STRAPI_DIR" || exit
    
    if [ ! -d "node_modules" ]; then
        echo -e "${CYAN}📦 Installing dependencies...${NC}"
        npm install
        echo ""
    fi
    
    echo -e "${GREEN}🚀 Launching Strapi Development Server...${NC}"
    echo -e "${GRAY}   Hot-reload enabled | Press Ctrl+C to stop${NC}"
    echo ""
    npm run dev
}

start_dev_docker() {
    print_header
    echo -e "${YELLOW}🐳 Starting Strapi Development Mode (Docker)...${NC}"
    echo ""
    
    # Check if dev container exists
    if docker ps -a --format '{{.Names}}' | grep -q "^strapi-dev$"; then
        echo -e "${CYAN}♻️  Stopping existing dev container...${NC}"
        docker compose -f docker-compose.strapi.dev.yml down
        echo ""
    fi
    
    # Stop production if running
    if CONTAINER=$(get_strapi_container); [ -n "$CONTAINER" ]; then
        echo -e "${CYAN}⚠️  Stopping production container...${NC}"
        docker compose down strapi
        echo ""
    fi
    
    echo -e "${GREEN}🚀 Starting development container...${NC}"
    docker compose -f docker-compose.strapi.dev.yml up -d
    
    # Restart nginx to ensure routing
    if docker ps --format '{{.Names}}' | grep -q "ignitestack_nginx"; then
        echo -e "${CYAN}🔄 Restarting Nginx for dev mode routing...${NC}"
        docker compose restart nginx
    fi
    
    echo ""
    echo -e "${GREEN}✅ Strapi Dev Mode Started!${NC}"
    echo -e "${CYAN}📍 Direct: http://localhost:1337/admin${NC}"
    echo -e "${CYAN}📍 Via Nginx: http://localhost/strapi/admin${NC}"
    echo ""
}

# 🏭 Production Mode Functions
start_prod_mode() {
    print_header
    echo -e "${YELLOW}🏭 Starting Strapi in Production Mode...${NC}"
    echo ""
    
    # Check if npm is available
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}❌ npm is not installed!${NC}"
        echo ""
        echo -e "${YELLOW}Please use Docker mode (option 4) or install Node.js:${NC}"
        echo -e "${CYAN}   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -${NC}"
        echo -e "${CYAN}   sudo apt-get install -y nodejs${NC}"
        echo ""
        read -p "Press Enter to continue..."
        return
    fi
    
    cd "$STRAPI_DIR" || exit
    
    if [ ! -d "node_modules" ]; then
        echo -e "${CYAN}📦 Installing dependencies...${NC}"
        npm install
        echo ""
    fi
    
    if [ ! -d "build" ]; then
        echo -e "${CYAN}🔨 Building for production...${NC}"
        npm run build
        echo ""
    fi
    
    echo -e "${GREEN}🚀 Starting Production Server...${NC}"
    npm run start
}

start_prod_docker() {
    print_header
    echo -e "${YELLOW}🐳 Starting Strapi Production Mode (Docker)...${NC}"
    echo ""
    
    # Stop dev container if running
    if CONTAINER=$(get_strapi_container); [ -n "$CONTAINER" ]; then
        echo -e "${CYAN}⚠️  Stopping development container...${NC}"
        docker compose -f docker-compose.strapi.dev.yml down
        echo ""
    fi
    
    echo -e "${GREEN}🚀 Starting production container...${NC}"
    docker compose up -d strapi
    
    # Restart nginx to ensure routing
    if docker ps --format '{{.Names}}' | grep -q "ignitestack_nginx"; then
        echo -e "${CYAN}🔄 Restarting Nginx for prod mode routing...${NC}"
        docker compose restart nginx
    fi
    
    echo ""
    echo -e "${GREEN}✅ Strapi Production Mode Started!${NC}"
    echo -e "${CYAN}📍 Access at: http://localhost/strapi/admin${NC}"
    echo ""
}

# 🏗️ Build Functions
build_strapi() {
    print_header
    echo -e "${YELLOW}🔨 Building Strapi...${NC}"
    echo ""
    
    # Check if npm is available
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}❌ npm is not installed!${NC}"
        echo ""
        echo -e "${YELLOW}For Docker builds, use option 6 (Rebuild Docker Images)${NC}"
        echo -e "${YELLOW}Or install Node.js:${NC}"
        echo -e "${CYAN}   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -${NC}"
        echo -e "${CYAN}   sudo apt-get install -y nodejs${NC}"
        echo ""
        read -p "Press Enter to continue..."
        return
    fi
    
    cd "$STRAPI_DIR" || exit
    
    echo -e "${CYAN}📦 Installing dependencies...${NC}"
    npm install
    echo ""
    
    echo -e "${CYAN}🏗️  Building admin panel...${NC}"
    npm run build
    
    echo ""
    echo -e "${GREEN}✅ Build completed successfully!${NC}"
    read -p "Press Enter to continue..."
}

rebuild_docker() {
    print_header
    echo -e "${YELLOW}🔨 Rebuilding Strapi Docker Images...${NC}"
    echo ""
    
    echo -e "${RED}⚠️  This will rebuild from scratch${NC}"
    read -p "Continue? (y/n): " confirm
    
    if [[ $confirm != "y" ]]; then
        return
    fi
    
    echo ""
    echo -e "${CYAN}🛑 Stopping containers...${NC}"
    docker compose down strapi
    docker compose -f docker-compose.strapi.dev.yml down
    
    echo ""
    echo -e "${CYAN}🔨 Rebuilding production image...${NC}"
    docker compose build --no-cache strapi
    
    echo ""
    echo -e "${CYAN}🔨 Rebuilding development image...${NC}"
    docker compose -f docker-compose.strapi.dev.yml build --no-cache
    
    echo ""
    echo -e "${GREEN}✅ Rebuild completed!${NC}"
    read -p "Press Enter to continue..."
}

# 🛑 Stop Functions
stop_all() {
    print_header
    echo -e "${YELLOW}🛑 Stopping all Strapi instances...${NC}"
    echo ""
    
    # Stop any running Strapi containers
    STRAPI_CONTAINERS=$(docker ps --format '{{.Names}}' | grep -i strapi)
    if [ -n "$STRAPI_CONTAINERS" ]; then
        echo -e "${CYAN}Stopping Strapi containers...${NC}"
        while IFS= read -r container; do
            echo -e "   🛑 Stopping $container..."
            docker stop "$container" 2>/dev/null
        done <<< "$STRAPI_CONTAINERS"
    fi
    
    # Also try compose down
    docker compose down strapi 2>/dev/null
    docker compose -f docker-compose.strapi.dev.yml down 2>/dev/null
    
    # Kill local processes if running
    pkill -f "strapi develop" 2>/dev/null
    pkill -f "strapi start" 2>/dev/null
    
    echo ""
    echo -e "${GREEN}✅ All Strapi instances stopped${NC}"
    read -p "Press Enter to continue..."
}

# 📊 Logs Function
view_logs() {
    print_header
    echo -e "${CYAN}📋 Select log source:${NC}"
    echo ""
    
    # Get running container
    CONTAINER=$(get_strapi_container)
    
    if [ -z "$CONTAINER" ]; then
        echo -e "${RED}❌ No Strapi container running!${NC}"
        echo ""
        read -p "Press Enter to continue..."
        return
    fi
    
    echo -e "${GREEN}Found container: ${WHITE}$CONTAINER${NC}"
    echo ""
    echo -e "${WHITE}1.${NC} Full logs"
    echo -e "${WHITE}2.${NC} Last 100 lines"
    echo -e "${WHITE}3.${NC} Last 50 lines"
    echo -e "${WHITE}4.${NC} Follow logs (real-time)"
    echo ""
    read -p "Choose option: " log_option
    
    case $log_option in
        1)
            docker logs "$CONTAINER"
            ;;
        2)
            docker logs --tail 100 "$CONTAINER"
            ;;
        3)
            docker logs --tail 50 "$CONTAINER"
            ;;
        4)
            echo -e "${CYAN}Press Ctrl+C to stop following logs${NC}"
            echo ""
            docker logs -f "$CONTAINER"
            ;;
        *)
            echo -e "${RED}Invalid option${NC}"
            ;;
    esac
    
    echo ""
    read -p "Press Enter to continue..."
}

# 🔧 Console Access
strapi_console() {
    print_header
    echo -e "${YELLOW}🔧 Strapi Console${NC}"
    echo ""
    
    # Check if npm is available
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}❌ npm is not installed!${NC}"
        echo ""
        echo -e "${YELLOW}Console access requires Node.js. Install it with:${NC}"
        echo -e "${CYAN}   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -${NC}"
        echo -e "${CYAN}   sudo apt-get install -y nodejs${NC}"
        echo ""
        read -p "Press Enter to continue..."
        return
    fi
    
    cd "$STRAPI_DIR" || exit
    npm run console
}

# 🗄️ Database Management
manage_database() {
    print_header
    echo -e "${CYAN}🗄️  Database Management${NC}"
    echo ""
    echo -e "${WHITE}1.${NC} Backup database (Local)"
    echo -e "${WHITE}2.${NC} Backup database (Docker)"
    echo -e "${WHITE}3.${NC} View database location"
    echo -e "${WHITE}4.${NC} Reset database - Local (⚠️  Danger!)"
    echo -e "${WHITE}5.${NC} Reset database - Docker (⚠️  Danger!)"
    echo -e "${WHITE}6.${NC} Back to main menu"
    echo ""
    read -p "Choose option: " db_option
    
    case $db_option in
        1)
            echo ""
            echo -e "${CYAN}📦 Creating local backup...${NC}"
            BACKUP_FILE="strapi-backup-$(date +%Y%m%d-%H%M%S).tar.gz"
            cd "$STRAPI_DIR" || exit
            if [ -f ".tmp/data.db" ]; then
                tar -czf "../$BACKUP_FILE" .tmp/data.db public/uploads 2>/dev/null
                echo -e "${GREEN}✅ Backup created: $BACKUP_FILE${NC}"
            else
                echo -e "${RED}❌ Database file not found!${NC}"
            fi
            read -p "Press Enter to continue..."
            ;;
        2)
            echo ""
            echo -e "${CYAN}� Creating Docker backup...${NC}"
            BACKUP_FILE="strapi-docker-backup-$(date +%Y%m%d-%H%M%S).tar.gz"
            
            # Check which container is running
            if CONTAINER=$(get_strapi_container); [ -n "$CONTAINER" ]; then
                CONTAINER="strapi"
            elif CONTAINER=$(get_strapi_container); [ -n "$CONTAINER" ]; then
                CONTAINER="strapi-dev"
            else
                echo -e "${RED}❌ No Strapi container running!${NC}"
                read -p "Press Enter to continue..."
                return
            fi
            
            echo -e "${CYAN}Backing up from container: $CONTAINER${NC}"
            docker exec $CONTAINER tar -czf /tmp/backup.tar.gz -C /opt/app .tmp/data.db public/uploads 2>/dev/null
            docker cp $CONTAINER:/tmp/backup.tar.gz ./$BACKUP_FILE
            docker exec $CONTAINER rm /tmp/backup.tar.gz
            echo -e "${GREEN}✅ Backup created: $BACKUP_FILE${NC}"
            read -p "Press Enter to continue..."
            ;;
        3)
            echo ""
            echo -e "${CYAN}�📍 Database Location:${NC}"
            echo -e "   Local: ${WHITE}$STRAPI_DIR/.tmp/data.db${NC}"
            echo -e "   Docker: ${WHITE}/opt/app/.tmp/data.db${NC}"
            echo ""
            if [ -f "$STRAPI_DIR/.tmp/data.db" ]; then
                DB_SIZE=$(du -h "$STRAPI_DIR/.tmp/data.db" | cut -f1)
                echo -e "   Local DB Size: ${GREEN}$DB_SIZE${NC}"
            else
                echo -e "   Local DB: ${RED}Not found${NC}"
            fi
            echo ""
            read -p "Press Enter to continue..."
            ;;
        4)
            echo ""
            echo -e "${RED}⚠️  WARNING: This will delete ALL LOCAL data!${NC}"
            read -p "Type 'DELETE' to confirm: " confirm
            if [[ $confirm == "DELETE" ]]; then
                cd "$STRAPI_DIR" || exit
                if [ -f ".tmp/data.db" ]; then
                    rm -f .tmp/data.db
                    echo -e "${GREEN}✅ Local database reset complete${NC}"
                else
                    echo -e "${YELLOW}⚠️  Database file not found${NC}"
                fi
            else
                echo -e "${YELLOW}Cancelled${NC}"
            fi
            read -p "Press Enter to continue..."
            ;;
        5)
            echo ""
            echo -e "${RED}⚠️  WARNING: This will delete ALL DOCKER data!${NC}"
            echo -e "${RED}This will also restart the container!${NC}"
            read -p "Type 'DELETE' to confirm: " confirm
            if [[ $confirm == "DELETE" ]]; then
                # Check which container is running
                if CONTAINER=$(get_strapi_container); [ -n "$CONTAINER" ]; then
                    CONTAINER="strapi"
                    COMPOSE_FILE="docker-compose.yml"
                elif CONTAINER=$(get_strapi_container); [ -n "$CONTAINER" ]; then
                    CONTAINER="strapi-dev"
                    COMPOSE_FILE="docker-compose.strapi.dev.yml"
                else
                    echo -e "${RED}❌ No Strapi container running!${NC}"
                    read -p "Press Enter to continue..."
                    return
                fi
                
                echo -e "${CYAN}Stopping container...${NC}"
                docker compose -f $COMPOSE_FILE down
                
                echo -e "${CYAN}Removing database file...${NC}"
                cd "$STRAPI_DIR" || exit
                rm -f .tmp/data.db
                
                echo -e "${CYAN}Starting container...${NC}"
                docker compose -f $COMPOSE_FILE up -d
                
                echo -e "${GREEN}✅ Docker database reset complete${NC}"
            else
                echo -e "${YELLOW}Cancelled${NC}"
            fi
            read -p "Press Enter to continue..."
            ;;
        6)
            return
            ;;
    esac
}

# 📦 Dependency Management
manage_dependencies() {
    print_header
    echo -e "${CYAN}📦 Dependency Management${NC}"
    echo ""
    
    # Check if npm is available
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}❌ npm is not installed!${NC}"
        echo ""
        echo -e "${YELLOW}Dependency management requires Node.js. Install it with:${NC}"
        echo -e "${CYAN}   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -${NC}"
        echo -e "${CYAN}   sudo apt-get install -y nodejs${NC}"
        echo ""
        read -p "Press Enter to continue..."
        return
    fi
    
    echo -e "${WHITE}1.${NC} Install dependencies"
    echo -e "${WHITE}2.${NC} Update all dependencies"
    echo -e "${WHITE}3.${NC} Clean install (remove node_modules)"
    echo -e "${WHITE}4.${NC} Check for updates"
    echo -e "${WHITE}5.${NC} Back to main menu"
    echo ""
    read -p "Choose option: " dep_option
    
    cd "$STRAPI_DIR" || exit
    
    case $dep_option in
        1)
            echo ""
            npm install
            read -p "Press Enter to continue..."
            ;;
        2)
            echo ""
            npm update
            read -p "Press Enter to continue..."
            ;;
        3)
            echo ""
            echo -e "${YELLOW}Removing node_modules...${NC}"
            rm -rf node_modules package-lock.json
            echo -e "${CYAN}Installing fresh dependencies...${NC}"
            npm install
            read -p "Press Enter to continue..."
            ;;
        4)
            echo ""
            npm outdated
            read -p "Press Enter to continue..."
            ;;
        5)
            return
            ;;
    esac
}

# 🔄 Upgrade Strapi
upgrade_strapi() {
    print_header
    echo -e "${CYAN}🔄 Strapi Upgrade${NC}"
    echo ""
    
    # Check if npm is available
    if ! command -v npm &> /dev/null; then
        echo -e "${RED}❌ npm is not installed!${NC}"
        echo ""
        echo -e "${YELLOW}Upgrade requires Node.js. Install it with:${NC}"
        echo -e "${CYAN}   curl -fsSL https://deb.nodesource.com/setup_20.x | sudo bash -${NC}"
        echo -e "${CYAN}   sudo apt-get install -y nodejs${NC}"
        echo ""
        read -p "Press Enter to continue..."
        return
    fi
    
    echo -e "${WHITE}1.${NC} Check for updates (dry run)"
    echo -e "${WHITE}2.${NC} Upgrade to latest version"
    echo -e "${WHITE}3.${NC} Back to main menu"
    echo ""
    read -p "Choose option: " upgrade_option
    
    cd "$STRAPI_DIR" || exit
    
    case $upgrade_option in
        1)
            echo ""
            npm run upgrade:dry
            read -p "Press Enter to continue..."
            ;;
        2)
            echo ""
            echo -e "${YELLOW}⚠️  Make sure you have a backup!${NC}"
            read -p "Continue? (y/n): " confirm
            if [[ $confirm == "y" ]]; then
                npm run upgrade
            fi
            read -p "Press Enter to continue..."
            ;;
        3)
            return
            ;;
    esac
}

# 📡 Main Menu
main_menu() {
    while true; do
        print_header
        check_strapi_status
        
        echo -e "${CYAN}╔═══════════════════════════════════════════════════════════╗${NC}"
        echo -e "${CYAN}║${WHITE}                     🎯 Main Menu                          ${CYAN}║${NC}"
        echo -e "${CYAN}╚═══════════════════════════════════════════════════════════╝${NC}"
        echo ""
        echo -e "${BOLD}${BLUE}� Docker Modes:${NC}"
        echo -e "${WHITE} 1.${NC} � Start Development Mode (Hot-reload)"
        echo -e "${WHITE} 2.${NC} 🏭 Start Production Mode (Optimized)"
        echo ""
        echo -e "${BOLD}${CYAN}⚙️  Management:${NC}"
        echo -e "${WHITE} 3.${NC} 🔄 Rebuild Docker Images"
        echo -e "${WHITE} 4.${NC} 📊 View Logs"
        echo -e "${WHITE} 5.${NC} 🛑 Stop All Instances"
        echo ""
        echo -e "${BOLD}${GREEN}�️  Database:${NC}"
        echo -e "${WHITE} 6.${NC} 🗄️  Database Management"
        echo ""
        echo -e "${BOLD}${YELLOW}🔧 Advanced:${NC}"
        echo -e "${WHITE} 7.${NC} 📦 Dependency Management ${DIM}(requires npm)${NC}"
        echo -e "${WHITE} 8.${NC} 🔄 Upgrade Strapi ${DIM}(requires npm)${NC}"
        echo ""
        echo -e "${WHITE} 9.${NC} 🔙 Back to Main CLI"
        echo -e "${WHITE} 0.${NC} 🚪 Exit"
        echo ""
        echo -e "${CYAN}════════════════════════════════════════════════════════════${NC}"
        read -p "Choose an option: " choice
        
        case $choice in
            1) start_dev_docker ;;
            2) start_prod_docker ;;
            3) rebuild_docker ;;
            4) view_logs ;;
            5) stop_all ;;
            6) manage_database ;;
            7) manage_dependencies ;;
            8) upgrade_strapi ;;
            9) 
                # Launch main ignite-cli
                if [ -f "./ignite-cli.sh" ]; then
                    ./ignite-cli.sh
                else
                    echo -e "${RED}Main CLI not found!${NC}"
                    read -p "Press Enter to continue..."
                fi
                ;;
            0)
                print_header
                echo -e "${GREEN}👋 Goodbye!${NC}"
                echo ""
                exit 0
                ;;
            *)
                echo -e "${RED}Invalid option. Please try again.${NC}"
                sleep 1
                ;;
        esac
    done
}

# 🚀 Start the CLI
main_menu
