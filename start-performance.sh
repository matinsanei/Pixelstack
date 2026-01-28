#!/bin/bash

# ═══════════════════════════════════════════════════════════════════════════════
# IgniteStack Performance Infrastructure - Quick Start
# Author: IgniteStack Team
# Description: One-command deployment for 700K concurrent users
# ═══════════════════════════════════════════════════════════════════════════════

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# ═══════════════════════════════════════════════════════════════════════════════
# Functions
# ═══════════════════════════════════════════════════════════════════════════════

print_header() {
    echo -e "${BLUE}"
    echo "═══════════════════════════════════════════════════════════════"
    echo "  🚀 IgniteStack Performance Infrastructure"
    echo "  Target: 700,000 Concurrent Users"
    echo "═══════════════════════════════════════════════════════════════"
    echo -e "${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ️  $1${NC}"
}

check_requirements() {
    print_info "Checking system requirements..."
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed"
        exit 1
    fi
    print_success "Docker is installed"
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        print_error "Docker Compose is not installed"
        exit 1
    fi
    print_success "Docker Compose is installed"
    
    # Check available RAM
    TOTAL_RAM=$(free -g | awk '/^Mem:/{print $2}')
    if [ "$TOTAL_RAM" -lt 32 ]; then
        print_warning "Low RAM detected ($TOTAL_RAM GB). Recommended: 64GB+"
        read -p "Continue anyway? (y/N) " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    else
        print_success "RAM: $TOTAL_RAM GB"
    fi
    
    # Check CPU cores
    CPU_CORES=$(nproc)
    if [ "$CPU_CORES" -lt 16 ]; then
        print_warning "Low CPU cores detected ($CPU_CORES). Recommended: 32+"
    else
        print_success "CPU Cores: $CPU_CORES"
    fi
}

optimize_system() {
    print_info "Optimizing system parameters..."
    
    # Backup current sysctl settings
    if [ ! -f /etc/sysctl.conf.backup ]; then
        sudo cp /etc/sysctl.conf /etc/sysctl.conf.backup
        print_success "Backed up sysctl.conf"
    fi
    
    # Apply optimizations
    sudo sysctl -w fs.file-max=2000000 > /dev/null 2>&1
    sudo sysctl -w net.core.somaxconn=65535 > /dev/null 2>&1
    sudo sysctl -w net.ipv4.tcp_max_syn_backlog=65535 > /dev/null 2>&1
    sudo sysctl -w net.ipv4.tcp_tw_reuse=1 > /dev/null 2>&1
    sudo sysctl -w net.ipv4.tcp_fin_timeout=15 > /dev/null 2>&1
    sudo sysctl -w net.ipv4.ip_local_port_range="1024 65535" > /dev/null 2>&1
    
    print_success "System optimized for high performance"
}

build_frontend() {
    print_info "Building Next.js frontend (this may take a few minutes)..."
    
    cd "$(dirname "$0")"
    
    if docker-compose build web-frontend; then
        print_success "Frontend build completed"
    else
        print_error "Frontend build failed"
        exit 1
    fi
}

start_performance_stack() {
    print_info "Starting performance infrastructure..."
    
    cd "$(dirname "$0")"
    
    # Start performance services
    if docker-compose -f docker-compose.performance.yml up -d; then
        print_success "Performance stack started"
    else
        print_error "Failed to start performance stack"
        exit 1
    fi
    
    # Wait for services to be healthy
    print_info "Waiting for services to be healthy..."
    sleep 10
}

start_backend_services() {
    print_info "Starting backend services..."
    
    cd "$(dirname "$0")"
    
    # Check if already running
    if docker-compose ps | grep -q "Up"; then
        print_info "Backend services already running"
    else
        if docker-compose up -d; then
            print_success "Backend services started"
        else
            print_error "Failed to start backend services"
            exit 1
        fi
    fi
}

check_health() {
    print_info "Checking service health..."
    
    # Check HAProxy
    if curl -f -s http://localhost:8404/stats > /dev/null; then
        print_success "HAProxy is healthy"
    else
        print_error "HAProxy is not responding"
    fi
    
    # Check NGINX
    if curl -f -s http://localhost:9113/metrics > /dev/null; then
        print_success "NGINX is healthy"
    else
        print_warning "NGINX metrics not available (might still be starting)"
    fi
    
    # Check Next.js instances
    HEALTHY_INSTANCES=0
    for i in {1..4}; do
        if docker exec web-frontend-$i wget -q --spider http://localhost:3000/api/health 2>/dev/null; then
            ((HEALTHY_INSTANCES++))
        fi
    done
    
    if [ "$HEALTHY_INSTANCES" -eq 4 ]; then
        print_success "All Next.js instances are healthy"
    else
        print_warning "Only $HEALTHY_INSTANCES/4 Next.js instances are healthy"
    fi
}

print_summary() {
    echo ""
    echo -e "${GREEN}═══════════════════════════════════════════════════════════════${NC}"
    echo -e "${GREEN}  ✅ Performance Infrastructure is Ready!${NC}"
    echo -e "${GREEN}═══════════════════════════════════════════════════════════════${NC}"
    echo ""
    echo "📊 Access Points:"
    echo ""
    echo "  🌐 Frontend:       http://localhost:80"
    echo "  📈 HAProxy Stats:  http://localhost:8404/stats"
    echo "  📊 Prometheus:     http://localhost:9090"
    echo "  📉 Grafana:        http://localhost:3030 (admin/admin123)"
    echo ""
    echo "🧪 Quick Test Commands:"
    echo ""
    echo "  # Homepage test"
    echo "  curl -I http://localhost:80"
    echo ""
    echo "  # Check cache status"
    echo "  curl -I http://localhost:80 | grep X-Cache"
    echo ""
    echo "  # View all services"
    echo "  docker-compose -f docker-compose.performance.yml ps"
    echo ""
    echo "  # View logs"
    echo "  docker-compose -f docker-compose.performance.yml logs -f"
    echo ""
    echo "🚀 Load Testing:"
    echo ""
    echo "  # Quick test (10K users)"
    echo "  cd performance/k6 && k6 run quick-test.js"
    echo ""
    echo "  # Full test (700K users - requires powerful machine)"
    echo "  cd performance/k6 && k6 run load-test-700k.js"
    echo ""
    echo "📖 Documentation: PERFORMANCE-README.md"
    echo ""
}

# ═══════════════════════════════════════════════════════════════════════════════
# Main Script
# ═══════════════════════════════════════════════════════════════════════════════

main() {
    print_header
    
    # Step 1: Check requirements
    check_requirements
    echo ""
    
    # Step 2: Optimize system (optional)
    read -p "Optimize system parameters for high performance? (recommended) (Y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]] || [[ -z $REPLY ]]; then
        optimize_system
    fi
    echo ""
    
    # Step 3: Build frontend
    read -p "Build Next.js frontend? (Y/n) " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]] || [[ -z $REPLY ]]; then
        build_frontend
    else
        print_warning "Skipping frontend build. Make sure it's already built!"
    fi
    echo ""
    
    # Step 4: Start performance stack
    start_performance_stack
    echo ""
    
    # Step 5: Start backend services
    start_backend_services
    echo ""
    
    # Step 6: Wait for startup
    print_info "Waiting for all services to fully start (30 seconds)..."
    sleep 30
    echo ""
    
    # Step 7: Health check
    check_health
    echo ""
    
    # Step 8: Summary
    print_summary
}

# Run main function
main "$@"
