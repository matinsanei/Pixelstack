#!/bin/bash
# ═══════════════════════════════════════════════════════════════════
# Health Check & Performance Test Script
# Verifies the health and performance of all database infrastructure services
# ═══════════════════════════════════════════════════════════════════

set -u
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -z "${REDIS_PASSWORD:-}" ] && [ -f "${SCRIPT_DIR}/.env" ]; then
  _raw_redis_line="$(grep -E '^[[:space:]]*(export[[:space:]]+)?REDIS_PASSWORD=' "${SCRIPT_DIR}/.env" | tail -n 1 || true)"
  _raw_redis_val="${_raw_redis_line#*=}"
  case "$_raw_redis_val" in
    \"*) _raw_redis_val="${_raw_redis_val#\"}"; _raw_redis_val="${_raw_redis_val%%\"*}" ;;
    \'*) _raw_redis_val="${_raw_redis_val#\'}"; _raw_redis_val="${_raw_redis_val%%\'*}" ;;
    *) _raw_redis_val="${_raw_redis_val%%#*}"; _raw_redis_val="$(printf '%s' "$_raw_redis_val" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')" ;;
  esac
  REDIS_PASSWORD="$_raw_redis_val"
fi
export REDIS_PASSWORD="${REDIS_PASSWORD:?REDIS_PASSWORD must be set}"

# Terminal colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

PASSED=0
FAILED=0

# Test helper function
test_service() {
    local name="$1"
    local command="$2"
    
    echo -ne "${YELLOW}Testing $name...${NC} "
    
    if eval "$command" > /dev/null 2>&1; then
        echo -e "${GREEN}✅ PASS${NC}"
        PASSED=$((PASSED + 1))
        return 0
    else
        echo -e "${RED}❌ FAIL${NC}"
        FAILED=$((FAILED + 1))
        return 1
    fi
}

echo -e "${BLUE}"
echo "═══════════════════════════════════════════════════════════════════"
echo "   🏥 Database Infrastructure Health Check"
echo "═══════════════════════════════════════════════════════════════════"
echo -e "${NC}"

# ═══════════════════════════════════════════════════════════════════
# Container Status Verification
# ═══════════════════════════════════════════════════════════════════
echo -e "${BLUE}1️⃣  Container Status${NC}"

test_service "PostgreSQL Primary" "docker ps | grep pixelstack_postgres_primary | grep -q Up"
test_service "PostgreSQL Replica 1" "docker ps | grep pixelstack_postgres_replica_1 | grep -q Up"
test_service "PostgreSQL Replica 2" "docker ps | grep pixelstack_postgres_replica_2 | grep -q Up"
test_service "PgBouncer" "docker ps | grep pixelstack_pgbouncer | grep -q Up"
test_service "Redis Master" "docker ps | grep pixelstack_redis_master | grep -q Up"
test_service "Redis Replica 1" "docker ps | grep pixelstack_redis_replica_1 | grep -q Up"
test_service "Redis Replica 2" "docker ps | grep pixelstack_redis_replica_2 | grep -q Up"
test_service "Redis Sentinel 1" "docker ps | grep pixelstack_redis_sentinel_1 | grep -q Up"
test_service "ClickHouse Shard 1" "docker ps | grep pixelstack_clickhouse_shard1 | grep -q Up"
test_service "ClickHouse Shard 2" "docker ps | grep pixelstack_clickhouse_shard2 | grep -q Up"
test_service "MinIO Node 1" "docker ps | grep pixelstack_minio_1 | grep -q Up"
test_service "MinIO LB" "docker ps | grep pixelstack_minio_lb | grep -q Up"
test_service "Prometheus" "docker ps | grep pixelstack_prometheus | grep -q Up"
test_service "Grafana" "docker ps | grep pixelstack_grafana | grep -q Up"

echo ""

# ═══════════════════════════════════════════════════════════════════
# Service Connectivity Tests
# ═══════════════════════════════════════════════════════════════════
echo -e "${BLUE}2️⃣  Service Connectivity${NC}"

test_service "PostgreSQL Primary Connection" "docker exec pixelstack_postgres_primary pg_isready -U pixelstack"
test_service "PostgreSQL Primary Query" "docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c 'SELECT 1' -t"
test_service "Redis Master PING" 'docker exec -e REDISCLI_AUTH="$REDIS_PASSWORD" pixelstack_redis_master redis-cli ping | grep -q PONG'
test_service "ClickHouse Query" "docker exec pixelstack_clickhouse_shard1 clickhouse-client --query 'SELECT 1'"
test_service "MinIO Health" "curl -sf http://localhost:9000/minio/health/live"
test_service "Prometheus API" "curl -sf http://localhost:9090/-/healthy"
test_service "Grafana API" "curl -sf http://localhost:3000/api/health"

echo ""

# ═══════════════════════════════════════════════════════════════════
# PostgreSQL Replication Status
# ═══════════════════════════════════════════════════════════════════
echo -e "${BLUE}3️⃣  PostgreSQL Replication${NC}"

echo -ne "${YELLOW}Checking replication status...${NC} "
REPLICATION_COUNT=$(docker exec pixelstack_postgres_primary psql -U pixelstack -t -c "SELECT count(*) FROM pg_stat_replication;" | tr -d ' ')

if [ "${REPLICATION_COUNT:-0}" -ge "1" ]; then
    echo -e "${GREEN}✅ $REPLICATION_COUNT replica(s) connected${NC}"
    PASSED=$((PASSED + 1))
else
    echo -e "${RED}❌ No replicas connected${NC}"
    FAILED=$((FAILED + 1))
fi

# Replication Lag
echo -ne "${YELLOW}Checking replication lag...${NC} "
docker exec pixelstack_postgres_primary psql -U pixelstack -c "SELECT client_addr, state, sync_state, replay_lag FROM pg_stat_replication;" -x 2>/dev/null || echo -e "${YELLOW}⚠️  Unable to check${NC}"

echo ""

# ═══════════════════════════════════════════════════════════════════
# Redis Replication Status
# ═══════════════════════════════════════════════════════════════════
echo -e "${BLUE}4️⃣  Redis Replication${NC}"

echo -ne "${YELLOW}Checking Redis replication...${NC} "
REDIS_REPLICAS=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli INFO replication 2>/dev/null | grep connected_slaves | cut -d: -f2 | tr -d '\r')

if [ "${REDIS_REPLICAS:-0}" -ge "1" ]; then
    echo -e "${GREEN}✅ $REDIS_REPLICAS replica(s) connected${NC}"
    PASSED=$((PASSED + 1))
else
    echo -e "${RED}❌ No replicas connected${NC}"
    FAILED=$((FAILED + 1))
fi

# Redis Sentinel Status
echo -ne "${YELLOW}Checking Sentinel status...${NC} "
if SENTINEL_OUTPUT=$(docker exec pixelstack_redis_sentinel_1 redis-cli -p 26379 SENTINEL master "${REDIS_MASTER_NAME:-mymaster}" 2>/dev/null) \
    && [ -n "$SENTINEL_OUTPUT" ] \
    && ! printf '%s
' "$SENTINEL_OUTPUT" | grep -q "^ERR" \
    && printf '%s
' "$SENTINEL_OUTPUT" | tr -d '' | grep -qx "${REDIS_MASTER_NAME:-mymaster}"; then
    echo -e "${GREEN}✅ Sentinel is monitoring master${NC}"
    PASSED=$((PASSED + 1))
else
    echo -e "${RED}❌ Sentinel not configured${NC}"
    FAILED=$((FAILED + 1))
fi

echo ""

# ═══════════════════════════════════════════════════════════════════
# Performance Metrics Overview
# ═══════════════════════════════════════════════════════════════════
echo -e "${BLUE}5️⃣  Performance Metrics${NC}"

# PostgreSQL Active Connections
echo -ne "${YELLOW}PostgreSQL active connections...${NC} "
PG_CONNECTIONS=$(docker exec pixelstack_postgres_primary psql -U pixelstack -t -c "SELECT count(*) FROM pg_stat_activity WHERE state = 'active';" | tr -d ' ')
echo -e "${GREEN}$PG_CONNECTIONS${NC}"

# Redis Memory Usage
echo -ne "${YELLOW}Redis memory usage...${NC} "
REDIS_MEMORY=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master redis-cli INFO memory 2>/dev/null | grep used_memory_human | cut -d: -f2 | tr -d '\r')
echo -e "${GREEN}$REDIS_MEMORY${NC}"

# PostgreSQL Database Size
echo -ne "${YELLOW}PostgreSQL database size...${NC} "
DB_SIZE=$(docker exec pixelstack_postgres_primary psql -U pixelstack -t -c "SELECT pg_size_pretty(pg_database_size('pixelstack_db'));" | tr -d ' ')
echo -e "${GREEN}$DB_SIZE${NC}"

echo ""

# ═══════════════════════════════════════════════════════════════════
# Quick Performance Tests
# ═══════════════════════════════════════════════════════════════════
echo -e "${BLUE}6️⃣  Quick Performance Tests${NC}"

# PostgreSQL Query Performance
echo -ne "${YELLOW}PostgreSQL query speed...${NC} "
PG_TIME=$( (time docker exec pixelstack_postgres_primary psql -U pixelstack -d pixelstack_db -c "SELECT count(*) FROM pg_class;" > /dev/null 2>&1) 2>&1 | grep real | awk '{print $2}')
echo -e "${GREEN}$PG_TIME${NC}"

# Redis Latency
echo -ne "${YELLOW}Redis latency...${NC} "
REDIS_LATENCY=$(docker exec -e REDISCLI_AUTH="${REDIS_PASSWORD}" pixelstack_redis_master timeout 3 redis-cli --latency -i 1 2>/dev/null | tail -1 || true)
echo -e "${GREEN}$REDIS_LATENCY${NC}"

echo ""

# ═══════════════════════════════════════════════════════════════════
# Final Test Summary
# ═══════════════════════════════════════════════════════════════════
echo -e "${BLUE}"
echo "═══════════════════════════════════════════════════════════════════"
echo "   📊 Test Summary"
echo "═══════════════════════════════════════════════════════════════════"
echo -e "${NC}"

TOTAL=$((PASSED + FAILED))
SUCCESS_RATE=$((PASSED * 100 / TOTAL))

echo -e "${GREEN}✅ Passed: $PASSED${NC}"
echo -e "${RED}❌ Failed: $FAILED${NC}"
echo -e "${BLUE}📈 Success Rate: $SUCCESS_RATE%${NC}"
echo ""

if [ $FAILED -eq 0 ]; then
    echo -e "${GREEN}🎉 All tests passed! System is healthy.${NC}"
    exit 0
else
    echo -e "${RED}⚠️  Some tests failed. Please review the logs.${NC}"
    echo ""
    echo "To view logs:"
    echo "  docker compose -f docker-compose.db.yml logs -f"
    exit 1
fi
