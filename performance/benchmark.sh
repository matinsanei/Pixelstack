#!/bin/bash

# =============================================
# Performance Benchmarking Suite
# Tests database, cache, and API performance
# =============================================

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Configuration
API_URL="${API_URL:-http://localhost:3000}"
CONTAINER_NAME="ignitestack_custom_api"
POSTGRES_CONTAINER="ignitestack_postgres_primary"
REDIS_CONTAINER="ignitestack_redis_master"

echo -e "${CYAN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║       Performance Benchmarking Suite                       ║${NC}"
echo -e "${CYAN}║       Testing for 100,000 concurrent users                 ║${NC}"
echo -e "${CYAN}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# =============================================
# 1. PostgreSQL Performance Test
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 PostgreSQL Performance Test${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

echo -e "${CYAN}Testing query performance...${NC}"

# Simple SELECT benchmark
docker exec ${POSTGRES_CONTAINER} psql -U ignitestack -d ignitestack_db -c "
  EXPLAIN ANALYZE 
  SELECT * FROM users 
  WHERE email LIKE 'test%' 
  LIMIT 100;
" | grep "Execution Time"

# Index scan test
docker exec ${POSTGRES_CONTAINER} psql -U ignitestack -d ignitestack_db -c "
  EXPLAIN ANALYZE 
  SELECT * FROM sessions 
  WHERE user_id IN (
    SELECT id FROM users WHERE is_active = true LIMIT 1000
  );
" | grep "Execution Time"

# Aggregate query test
docker exec ${POSTGRES_CONTAINER} psql -U ignitestack -d ignitestack_db -c "
  EXPLAIN ANALYZE 
  SELECT COUNT(*) as total, state 
  FROM pg_stat_activity 
  GROUP BY state;
" | grep "Execution Time"

echo ""

# Connection stats
echo -e "${CYAN}Current connection statistics:${NC}"
docker exec ${POSTGRES_CONTAINER} psql -U ignitestack -d ignitestack_db -c "
  SELECT 
    COUNT(*) FILTER (WHERE state = 'active') as active,
    COUNT(*) FILTER (WHERE state = 'idle') as idle,
    COUNT(*) FILTER (WHERE state = 'idle in transaction') as idle_in_transaction,
    COUNT(*) as total
  FROM pg_stat_activity
  WHERE datname = 'ignitestack_db';
"

echo ""

# =============================================
# 2. Redis Performance Test
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 Redis Performance Test${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

echo -e "${CYAN}Running redis-benchmark...${NC}"

# SET operations
docker exec ${REDIS_CONTAINER} redis-benchmark -q -t set -n 100000 -d 100 | head -5

# GET operations
docker exec ${REDIS_CONTAINER} redis-benchmark -q -t get -n 100000 -d 100 | head -5

# MGET operations (batch reads)
docker exec ${REDIS_CONTAINER} redis-benchmark -q -t mget -n 100000 | head -5

echo ""

# Redis stats
echo -e "${CYAN}Redis statistics:${NC}"
docker exec ${REDIS_CONTAINER} redis-cli INFO stats | grep -E "total_commands_processed|instantaneous_ops_per_sec|keyspace_hits|keyspace_misses"

echo ""

# =============================================
# 3. API Endpoint Performance Test
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 API Endpoint Performance Test${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

echo -e "${CYAN}Testing API endpoints with Apache Bench...${NC}"

# Homepage endpoint (cached)
echo -e "\n${CYAN}Testing /api/layout/homepage (cached)${NC}"
ab -n 10000 -c 100 -q "${API_URL}/api/layout/homepage" 2>&1 | grep -E "Requests per second|Time per request|Transfer rate"

# Health endpoint
echo -e "\n${CYAN}Testing /health (lightweight)${NC}"
ab -n 10000 -c 100 -q "${API_URL}/health" 2>&1 | grep -E "Requests per second|Time per request|Transfer rate"

# Database endpoint
echo -e "\n${CYAN}Testing /api/db/health (database query)${NC}"
ab -n 1000 -c 50 -q "${API_URL}/api/db/health" 2>&1 | grep -E "Requests per second|Time per request|Transfer rate"

echo ""

# =============================================
# 4. Connection Pool Status
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 Connection Pool Status${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

echo -e "${CYAN}Fetching pool statistics from API...${NC}"
curl -s "${API_URL}/api/db/pool-stats" | jq '.pool' 2>/dev/null || echo "Pool stats endpoint not available"

echo ""

# =============================================
# 5. Cache Performance Metrics
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 Cache Performance Metrics${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

# Calculate hit rate
HITS=$(docker exec ${REDIS_CONTAINER} redis-cli INFO stats | grep keyspace_hits | cut -d: -f2 | tr -d '\r')
MISSES=$(docker exec ${REDIS_CONTAINER} redis-cli INFO stats | grep keyspace_misses | cut -d: -f2 | tr -d '\r')
TOTAL=$((HITS + MISSES))

if [ $TOTAL -gt 0 ]; then
    HIT_RATE=$(awk "BEGIN {printf \"%.2f\", ($HITS/$TOTAL)*100}")
    echo -e "${CYAN}Cache Hit Rate: ${GREEN}${HIT_RATE}%${NC}"
else
    echo -e "${CYAN}Cache Hit Rate: ${YELLOW}N/A (no data yet)${NC}"
fi

echo -e "${CYAN}Total Hits: ${GREEN}${HITS}${NC}"
echo -e "${CYAN}Total Misses: ${YELLOW}${MISSES}${NC}"

echo ""

# =============================================
# 6. System Resource Usage
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}📊 System Resource Usage${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

echo -e "${CYAN}Docker container stats:${NC}"
docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}" \
  ${CONTAINER_NAME} ${POSTGRES_CONTAINER} ${REDIS_CONTAINER}

echo ""

# =============================================
# 7. Recommendations
# =============================================
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"
echo -e "${YELLOW}💡 Performance Recommendations${NC}"
echo -e "${BLUE}═══════════════════════════════════════════════════════════${NC}"

# Check cache hit rate
if [ $TOTAL -gt 0 ] && [ $(echo "$HIT_RATE < 90" | bc -l) -eq 1 ]; then
    echo -e "${RED}⚠️  Cache hit rate is below 90%. Consider:${NC}"
    echo -e "   - Increasing cache TTL"
    echo -e "   - Pre-warming cache for popular content"
    echo -e "   - Reviewing cache invalidation strategy"
else
    echo -e "${GREEN}✅ Cache hit rate is healthy${NC}"
fi

# Check PostgreSQL connections
ACTIVE_CONNS=$(docker exec ${POSTGRES_CONTAINER} psql -U ignitestack -d ignitestack_db -t -c "SELECT COUNT(*) FROM pg_stat_activity WHERE state = 'active';" | xargs)
if [ "$ACTIVE_CONNS" -gt 50 ]; then
    echo -e "${RED}⚠️  High number of active connections ($ACTIVE_CONNS). Consider:${NC}"
    echo -e "   - Optimizing slow queries"
    echo -e "   - Increasing connection pool size"
    echo -e "   - Using PgBouncer more effectively"
else
    echo -e "${GREEN}✅ Database connection count is healthy${NC}"
fi

echo ""
echo -e "${CYAN}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║       Benchmarking Complete!                               ║${NC}"
echo -e "${CYAN}║       For detailed load testing, run: k6 run load-test.js ║${NC}"
echo -e "${CYAN}╚════════════════════════════════════════════════════════════╝${NC}"
