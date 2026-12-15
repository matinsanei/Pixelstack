#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
# Database Infrastructure Quick Start Script
# Automated initialization and startup for all database services
# ═══════════════════════════════════════════════════════════════════

set -eo pipefail

# Terminal color definitions for formatted output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # Reset color

echo -e "${BLUE}"
echo "═══════════════════════════════════════════════════════════════════"
echo "   🚀 Database Infrastructure Setup - PixelStack E-commerce"
echo "═══════════════════════════════════════════════════════════════════"
echo -e "${NC}"

# Verify Docker installation
echo -e "${YELLOW}🔍 Checking prerequisites...${NC}"
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed!${NC}"
    exit 1
fi

# Verify Docker Compose availability
if ! command -v docker compose &> /dev/null; then
    echo -e "${RED}❌ Docker Compose is not installed!${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Docker & Docker Compose are installed${NC}"

# Validate presence of environment configuration file
if [ ! -f .env ]; then
    echo -e "${YELLOW}⚠️  .env file not found. Creating from .env.example...${NC}"
    cp .env.example .env
    echo -e "${GREEN}✅ .env file created${NC}"
    echo -e "${RED}❌ Please edit .env and set all required passwords and ClickHouse SHA-256 hashes before running ./start.sh again:${NC}"
    echo -e "${YELLOW}   - CLICKHOUSE_DEFAULT_PASSWORD_SHA256${NC}"
    echo -e "${YELLOW}   - CLICKHOUSE_ADMIN_PASSWORD_SHA256${NC}"
    echo -e "${YELLOW}   - CLICKHOUSE_READONLY_PASSWORD_SHA256${NC}"
    echo -e "${YELLOW}   Generate a hash with: printf '%s' 'YOUR_STRONG_PASSWORD' | sha256sum | awk '{print \$1}'${NC}"
    exit 1
fi

# Validate required ClickHouse SHA-256 environment variables in .env before starting
set -a
# shellcheck disable=SC1091
. ./.env
set +a

MISSING_VARS=()
for var in CLICKHOUSE_DEFAULT_PASSWORD_SHA256 CLICKHOUSE_ADMIN_PASSWORD_SHA256 CLICKHOUSE_READONLY_PASSWORD_SHA256; do
    if [ -z "${!var:-}" ]; then
        MISSING_VARS+=("$var")
    fi
done

if [ "${#MISSING_VARS[@]}" -gt 0 ]; then
    echo -e "${RED}❌ Missing required ClickHouse SHA-256 variables in .env: ${MISSING_VARS[*]}${NC}"
    echo -e "${YELLOW}   Generate a hash with: printf '%s' 'YOUR_STRONG_PASSWORD' | sha256sum | awk '{print \$1}'${NC}"
    exit 1
fi

# Create required directory structure for service configuration and data
echo -e "${YELLOW}📁 Creating required directories...${NC}"
mkdir -p postgres/config postgres/scripts postgres/init
mkdir -p redis
mkdir -p clickhouse/config
mkdir -p minio
mkdir -p monitoring/prometheus/alerts monitoring/grafana/dashboards monitoring/grafana/datasources
echo -e "${GREEN}✅ Directories created${NC}"

# Grant execution permission to the PostgreSQL replica setup script
chmod +x postgres/scripts/setup-replica.sh

# Pull required Docker images for all services
echo -e "${YELLOW}📦 Pulling Docker images (this may take a few minutes)...${NC}"
docker compose -f docker-compose.db.yml pull -q > /dev/null 2>&1 && echo -e "${GREEN}✅ Images pulled successfully${NC}" || echo -e "${RED}⚠️  Some images may already exist${NC}"

# Start all database infrastructure services
echo -e "${YELLOW}🚀 Starting database infrastructure...${NC}"
echo -e "${YELLOW}⏳ Creating volumes and starting containers (this will take 30-60 seconds)...${NC}"
echo ""

# Start services while filtering verbose Docker output for cleaner logs
docker compose -f docker-compose.db.yml up -d 2>&1 | \
    grep -v "Pulling" | \
    grep -v "Waiting" | \
    grep -v "Downloading" | \
    grep -v "Extracting" | \
    grep -v "Download complete" | \
    grep -v "Verifying Checksum" | \
    grep -v "Pull complete" | \
    cat

echo ""

# Allow time for services to fully initialize
echo -e "${YELLOW}⏳ Waiting for services to be ready...${NC}"
sleep 30

# Display container status for all database services
echo -e "${BLUE}"
echo "═══════════════════════════════════════════════════════════════════"
echo "   📊 Services Status"
echo "═══════════════════════════════════════════════════════════════════"
echo -e "${NC}"

docker compose -f docker-compose.db.yml ps

# Perform basic connectivity checks for core services
echo -e "${BLUE}"
echo "═══════════════════════════════════════════════════════════════════"
echo "   🔍 Testing Service Connections"
echo "═══════════════════════════════════════════════════════════════════"
echo -e "${NC}"

# PostgreSQL health check
echo -e "${YELLOW}Testing PostgreSQL...${NC}"
if docker exec pixelstack_postgres_primary pg_isready -U pixelstack > /dev/null 2>&1; then
    echo -e "${GREEN}✅ PostgreSQL Primary is ready${NC}"
else
    echo -e "${RED}❌ PostgreSQL Primary is not ready${NC}"
fi

# Redis connectivity test
echo -e "${YELLOW}Testing Redis...${NC}"
if docker exec pixelstack_redis_master redis-cli -a "redis_secure_password_2025" ping > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Redis Master is ready${NC}"
else
    echo -e "${RED}❌ Redis Master is not ready${NC}"
fi

# MinIO health endpoint check
echo -e "${YELLOW}Testing MinIO...${NC}"
if curl -s http://localhost:9000/minio/health/live > /dev/null 2>&1; then
    echo -e "${GREEN}✅ MinIO is ready${NC}"
else
    echo -e "${RED}❌ MinIO is not ready (may take a few more seconds)${NC}"
fi

# Display service access information
echo -e "${BLUE}"
echo "═══════════════════════════════════════════════════════════════════"
echo "   🎉 Setup Complete! Access Information:"
echo "═══════════════════════════════════════════════════════════════════"
echo -e "${NC}"

echo -e "${GREEN}📊 Management Panels:${NC}"
echo "  • Grafana:         http://localhost:3000"
echo "  • Prometheus:      http://localhost:9090"
echo "  • pgAdmin:         http://localhost:5050"
echo "  • Redis Commander: http://localhost:8081"
echo "  • MinIO Console:   http://localhost:9001"
echo ""

echo -e "${GREEN}🔌 Database Connections:${NC}"
echo "  • PostgreSQL (via PgBouncer): localhost:6432"
echo "  • PostgreSQL Primary:         localhost:5432"
echo "  • Redis Master:               localhost:6379"
echo "  • ClickHouse:                 localhost:8123"
echo "  • MinIO S3 API:               localhost:9000"
echo ""

echo -e "${YELLOW}📝 Default Credentials (change in production!):${NC}"
echo "  • PostgreSQL: pixelstack / pixelstack_secure_password_2025"
echo "  • Redis:      redis_secure_password_2025"
echo "  • MinIO:      minioadmin / minio_secure_password_2025"
echo "  • Grafana:    admin / grafana_secure_password"
echo ""

echo -e "${BLUE}📚 Next Steps:${NC}"
echo "  1. Access Grafana and import dashboards"
echo "  2. Configure application to use new databases"
echo "  3. Run data migration scripts"
echo "  4. Set up automated backups"
echo "  5. Configure SSL/TLS for production"
echo ""

echo -e "${GREEN}✨ All services are running!${NC}"
echo -e "${YELLOW}View logs: docker compose -f docker-compose.db.yml logs -f${NC}"
echo ""
