#!/bin/bash
set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Starting Database Infrastructure...${NC}\n"

# Prerequisites
echo -e "${YELLOW}�� Checking Docker...${NC}"
command -v docker >/dev/null 2>&1 || { echo -e "${RED}❌ Docker not found!${NC}"; exit 1; }
echo -e "${GREEN}✅ Docker OK${NC}\n"

# Directories
mkdir -p postgres/{config,scripts,init} redis clickhouse/config minio monitoring/{prometheus/alerts,grafana/{dashboards,datasources}} 2>/dev/null || true
chmod +x postgres/scripts/setup-replica.sh 2>/dev/null || true

# Start services (quiet mode)
echo -e "${YELLOW}🐳 Starting containers (this may take 30-60 seconds)...${NC}"
docker compose -f docker-compose.db.yml up -d 2>&1 | grep -E "(Created|Started|Error|Network)" || true

echo -e "\n${YELLOW}⏳ Waiting 30s for initialization...${NC}"
sleep 30

# Status
echo -e "\n${BLUE}📊 Container Status:${NC}"
docker compose -f docker-compose.db.yml ps --format "table {{.Name}}\t{{.Status}}"

# Quick tests
echo -e "\n${BLUE}🔍 Quick Tests:${NC}"
docker exec ignitestack_postgres_primary pg_isready -U ignitestack >/dev/null 2>&1 && \
    echo -e "${GREEN}✅ PostgreSQL${NC}" || echo -e "${RED}❌ PostgreSQL${NC}"
docker exec ignitestack_redis_master redis-cli -a "redis_secure_password_2025" --no-auth-warning ping >/dev/null 2>&1 && \
    echo -e "${GREEN}✅ Redis${NC}" || echo -e "${RED}❌ Redis${NC}"
docker exec ignitestack_clickhouse_shard1 clickhouse-client --query "SELECT 1" >/dev/null 2>&1 && \
    echo -e "${GREEN}✅ ClickHouse${NC}" || echo -e "${RED}❌ ClickHouse${NC}"

# Access info
echo -e "\n${BLUE}🎉 Access URLs:${NC}"
echo "  • Grafana:         http://localhost:3000"
echo "  • Prometheus:      http://localhost:9090"
echo "  • pgAdmin:         http://localhost:5050"
echo "  • Redis Commander: http://localhost:8081"
echo "  • MinIO Console:   http://localhost:5115"

echo -e "\n${BLUE}📚 Commands:${NC}"
echo "  • Logs:   docker compose -f docker-compose.db.yml logs -f"
echo "  • Stop:   docker compose -f docker-compose.db.yml down"
echo "  • Health: ./health-check.sh"

echo -e "\n${GREEN}✨ Done!${NC}\n"
