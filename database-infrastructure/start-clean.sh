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
echo -e "${YELLOW} Checking Docker...${NC}"
command -v docker >/dev/null 2>&1 || { echo -e "${RED}❌ Docker not found!${NC}"; exit 1; }
echo -e "${GREEN}✅ Docker OK${NC}\n"

# Directories
mkdir -p postgres/{config,scripts,init} redis clickhouse/config minio monitoring/{prometheus/alerts,grafana/{dashboards,datasources}} 2>/dev/null || true

load_dotenv_file() {
    local env_file="$1"
    local line key val
    [ -f "$env_file" ] || return 0
    while IFS= read -r line || [ -n "$line" ]; do
        line="${line%$'\r'}"
        [[ -z "${line//[[:space:]]/}" || "$line" =~ ^[[:space:]]*# ]] && continue
        line="${line#export }"
        [[ "$line" != *=* ]] && continue
        key="${line%%=*}"
        key="${key//[[:space:]]/}"
        val="${line#*=}"
        if [[ "$val" =~ ^\"(.*)\"([[:space:]]*#.*)?$ ]]; then
            val="${BASH_REMATCH[1]}"
        elif [[ "$val" =~ ^\'(.*)\'([[:space:]]*#.*)?$ ]]; then
            val="${BASH_REMATCH[1]}"
        else
            val="${val%%#*}"
            val="${val%"${val##*[![:space:]]}"}"
        fi
        if [ -z "${!key+x}" ]; then
            export "$key=$val"
        fi
    done < "$env_file"
}

sync_pgadmin_servers() {
    local db="${POSTGRES_DB:-pixelstack_db}"
    local user="${POSTGRES_USER:-pixelstack}"
    local target="postgres/servers.json"
    if command -v python3 >/dev/null 2>&1; then
            PG_DB="$db" PG_USER="$user" python3 - "$target" << 'PYSCRIPT'
import json, os, sys
from pathlib import Path
p = Path(sys.argv[1])
data = json.loads(p.read_text()) if p.exists() else {"Servers": {"1": {"Name": "PixelStack PostgreSQL Primary", "Group": "PixelStack", "Host": "postgres-primary", "Port": 5432, "SSLMode": "prefer"}}}
data["Servers"]["1"]["MaintenanceDB"] = os.environ["PG_DB"]
data["Servers"]["1"]["Username"] = os.environ["PG_USER"]
p.write_text(json.dumps(data, indent=2) + "\n")
PYSCRIPT
    fi
}

load_dotenv_file .env
sync_pgadmin_servers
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
load_dotenv_file .env
echo -e "\n${BLUE}🔍 Quick Tests:${NC}"
docker exec pixelstack_postgres_primary pg_isready -U pixelstack >/dev/null 2>&1 && \
    echo -e "${GREEN}✅ PostgreSQL${NC}" || echo -e "${RED}❌ PostgreSQL${NC}"
docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD:-redis_secure_password_2025}" pixelstack_redis_master redis-cli --no-auth-warning ping >/dev/null 2>&1 && \
    echo -e "${GREEN}✅ Redis${NC}" || echo -e "${RED}❌ Redis${NC}"
docker exec pixelstack_clickhouse_shard1 clickhouse-client --password "${CLICKHOUSE_PASSWORD:-clickhouse_secure_password}" --query "SELECT 1" >/dev/null 2>&1 && \
    echo -e "${GREEN}✅ ClickHouse${NC}" || echo -e "${RED}❌ ClickHouse${NC}"

# Access info
echo -e "\n${BLUE}🎉 Access URLs:${NC}"
echo "  • Grafana:         http://localhost:3002"
echo "  • Prometheus:      http://localhost:9090"
echo "  • pgAdmin:         http://localhost:5050"
echo "  • Redis Commander: http://localhost:8081"
echo "  • MinIO Console:   http://localhost:5115"

echo -e "\n${BLUE}📚 Commands:${NC}"
echo "  • Logs:   docker compose -f docker-compose.db.yml logs -f"
echo "  • Stop:   docker compose -f docker-compose.db.yml down"
echo "  • Health: ./health-check.sh"

echo -e "\n${GREEN}✨ Done!${NC}\n"
