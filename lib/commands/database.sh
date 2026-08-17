#!/bin/bash

database_help() {
  echo -e "${WHITE}Database:${NC}"
  echo -e "  ${GREEN}pixelstack database failover status${NC}    - Show primary/replica status and lag"
  echo -e "  ${GREEN}pixelstack database failover promote [n]${NC}- Promote replica-N to primary (manual failover)"
  echo -e "  ${GREEN}pixelstack database failover simulate${NC}  - Simulate PostgreSQL failover"
  echo -e "  ${GREEN}pixelstack database replica add [index]${NC} - Add a new PostgreSQL replica"
}

db_env_defaults() {
  load_env
  POSTGRES_USER="${POSTGRES_USER:-pixelstack}"
  POSTGRES_PASSWORD="${POSTGRES_PASSWORD:-pixelstack_secure_password_2025}"
  POSTGRES_DB="${POSTGRES_DB:-pixelstack_db}"
}

db_service_to_container() {
  local service="$1"
  local prefix="${PIXELSTACK_CONTAINER_PREFIX:-pixelstack_}"
  echo "${prefix}${service//-/_}"
}

db_list_services() {
  local services=("postgres-primary" "postgres-replica-1" "postgres-replica-2")
  local extra_file="$PIXELSTACK_ROOT/docker-compose.replicas.yml"
  if [ -f "$extra_file" ]; then
    while read -r service; do
      services+=("$service")
    done < <(awk -F: '/^[[:space:]]*postgres-replica-[0-9]+:/ {gsub(/^[[:space:]]+|[[:space:]]+$/, "", $1); print $1}' "$extra_file")
  fi
  printf "%s\n" "${services[@]}" | awk '!seen[$0]++'
}

db_query() {
  local container="$1"
  local query="$2"
  db_env_defaults
  docker exec -e PGPASSWORD="$POSTGRES_PASSWORD" "$container" \
    psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "$query" 2>/dev/null | head -n 1 | tr -d '\r' | tr -d '\n'
}

database_failover_status() {
  print_header
  ensure_docker_running
  db_env_defaults
  echo -e "${WHITE}PostgreSQL cluster status:${NC}"
  local svc
  while read -r svc; do
    local service="$svc"
    local container
    container="$(db_service_to_container "$service")"
    if ! docker_container_exists "$container"; then
      echo -e "  ${YELLOW}${service}${NC}: not found"
      continue
    fi
    if ! docker_container_running "$container"; then
      echo -e "  ${RED}${service}${NC}: stopped"
      continue
    fi
    local in_recovery
    in_recovery="$(db_query "$container" "SELECT pg_is_in_recovery();")"
    if [ "$in_recovery" = "t" ]; then
      local lag
      lag="$(db_query "$container" "SELECT COALESCE(EXTRACT(EPOCH FROM now() - pg_last_xact_replay_timestamp())::int, 0);")"
      echo -e "  ${CYAN}${service}${NC}: Replica (lag: ${lag}s)"
    else
      local replicas
      replicas="$(db_query "$container" "SELECT COUNT(*) FROM pg_stat_replication;")"
      echo -e "  ${GREEN}${service}${NC}: Primary (replicas: ${replicas})"
    fi
  done < <(db_list_services)
}

database_failover_promote() {
  local index="${1:-1}"
  bash "$PIXELSTACK_ROOT/scripts/failover-promote.sh" "$index"
}

database_failover_simulate() {
  print_header
  ensure_docker_running
  ensure_compose_file
  db_env_defaults
  confirm_action "This will stop the primary and promote replica-1. Continue?" || return 0

  local primary_container
  primary_container="$(db_service_to_container "postgres-primary")"
  local replica_container
  replica_container="$(db_service_to_container "postgres-replica-1")"

  if ! docker_container_running "$replica_container"; then
    log_error "Replica-1 is not running."
    return 1
  fi

  log_warn "Stopping postgres-primary..."
  dc stop postgres-primary

  log_info "Promoting replica-1 to primary..."
  docker exec -u postgres "$replica_container" pg_ctl promote -D /var/lib/postgresql/data >/dev/null
  log_success "Replica-1 promoted."

  log_info "Updating internal network alias for postgres-primary..."
  if docker_container_exists "$primary_container"; then
    docker network disconnect pixelstack-network "$primary_container" >/dev/null 2>&1 || true
  fi
  docker network disconnect pixelstack-network "$replica_container" >/dev/null 2>&1 || true
  docker network connect --alias postgres-primary pixelstack-network "$replica_container"

  log_info "Restarting PgBouncer..."
  dc restart pgbouncer

  database_failover_status

  echo ""
  log_warn "Dependent services may need a restart, for example custom-api and strapi-enterprise."
  if confirm_action "Restart dependent services?"; then
    dc restart custom-api strapi-enterprise artemis-api saleor-api || true
    log_success "Selected services restarted."
  fi
}

database_replica_add() {
  print_header
  ensure_compose_file
  ensure_docker_running
  local index="${1:-}"
  if [ -z "$index" ]; then
    local max_index=2
    local svc
    while read -r svc; do
      local service="$svc"
      local current="${service##*-}"
      if [[ "$current" =~ ^[0-9]+$ ]] && [ "$current" -gt "$max_index" ]; then
        max_index="$current"
      fi
    done < <(db_list_services | grep -E 'postgres-replica-[0-9]+' || true)
    index=$((max_index + 1))
  fi

  if ! [[ "$index" =~ ^[0-9]+$ ]]; then
    log_error "Replica index must be numeric."
    return 1
  fi

  local service="postgres-replica-${index}"
  local container
  container="$(db_service_to_container "$service")"

  if docker_container_exists "$container"; then
    log_error "This replica already exists."
    return 1
  fi

  confirm_action "Add a new replica named ${service}?" || return 0

  local replica_file="$PIXELSTACK_ROOT/docker-compose.replicas.yml"
  if [ ! -f "$replica_file" ]; then
    echo "services:" > "$replica_file"
  fi

  local host_port=$((5432 + index))
  local slot="replica_slot_${index}"
  if [ "$index" -eq 1 ]; then
    slot="replica_slot"
  fi

  if ! python3 - <<PY
from pathlib import Path

path = Path("${replica_file}")
try:
    content = path.read_text().splitlines()
except Exception as exc:
    raise SystemExit(f"Failed to read file: {exc}")

service_block = [
    "",
    "  ${service}:",
    "    image: postgres:16-alpine",
    "    container_name: ${container}",
    "    hostname: ${service}",
    "    environment:",
    "      POSTGRES_USER: \${POSTGRES_USER:-pixelstack}",
    "      POSTGRES_PASSWORD: \${POSTGRES_PASSWORD:-pixelstack_secure_password_2025}",
    "      POSTGRES_DB: \${POSTGRES_DB:-pixelstack_db}",
    "      POSTGRES_PRIMARY_HOST: postgres-primary",
    "      POSTGRES_PRIMARY_PORT: 5432",
    "      POSTGRES_REPLICATION_USER: \${POSTGRES_REPL_USER:-replicator}",
    "      POSTGRES_REPLICATION_PASSWORD: \${POSTGRES_REPL_PASSWORD:-replicator_secure_password}",
    "      POSTGRES_REPLICA_SLOT: ${slot}",
    "    ports:",
    "      - \"${host_port}:5432\"",
    "    volumes:",
    "      - postgres_replica_${index}_data:/var/lib/postgresql/data",
    "      - ./database-infrastructure/postgres/config/postgresql.replica.conf:/etc/postgresql/postgresql.conf",
    "      - ./database-infrastructure/postgres/scripts/replica-entrypoint.sh:/replica-entrypoint.sh",
    "    entrypoint: [\"/bin/bash\", \"/replica-entrypoint.sh\"]",
    "    depends_on:",
    "      postgres-primary:",
    "        condition: service_healthy",
    "    networks:",
    "      - pixelstack-network",
    "    restart: unless-stopped",
    "    deploy:",
    "      resources:",
    "        limits:",
    "          cpus: '\${POSTGRES_REPLICA_CPU_LIMIT:-1.5}'",
    "          memory: \${POSTGRES_REPLICA_MEM_LIMIT:-2G}",
    "        reservations:",
    "          cpus: '\${POSTGRES_REPLICA_CPU_RESERVE:-0.5}'",
    "          memory: \${POSTGRES_REPLICA_MEM_RESERVE:-512M}",
    "    healthcheck:",
    "      test: [\"CMD-SHELL\", \"pg_isready -U \${POSTGRES_USER:-pixelstack} -d \${POSTGRES_DB:-pixelstack_db}\"]",
    "      interval: 10s",
    "      timeout: 5s",
    "      retries: 5",
    "      start_period: 60s",
]

volume_indices = [i for i, line in enumerate(content) if line.strip() == "volumes:"]
if volume_indices:
    idx = volume_indices[0]
    new_content = content[:idx] + service_block + [""] + content[idx:]
else:
    new_content = content + service_block

if not any(line.strip() == "volumes:" for line in new_content):
    new_content.append("volumes:")

volume_key = f"  postgres_replica_{index}_data:"
if not any(line.strip() == volume_key.strip() for line in new_content):
    new_content.append(volume_key)

try:
    path.write_text("\n".join(new_content) + "\n")
except Exception as exc:
    raise SystemExit(f"Failed to write file: {exc}")
PY
  then
    log_error "Failed to update docker-compose.replicas.yml."
    return 1
  fi

  log_success "Replica service added to docker-compose.replicas.yml."
  log_info "Starting ${service}..."
  dc up -d "$service"
  log_success "New replica is running."
}

cmd_database() {
  local subcommand="${1:-help}"
  shift || true
  case "$subcommand" in
    failover)
      case "${1:-}" in
        promote) shift || true; database_failover_promote "${1:-}" ;;
        simulate) database_failover_simulate ;;
        status) database_failover_status ;;
        *) database_help ;;
      esac
      ;;
    replica)
      case "${1:-}" in
        add) shift || true; database_replica_add "${1:-}" ;;
        *) database_help ;;
      esac
      ;;
    help|--help|-h) database_help ;;
    *)
      log_error "Invalid database command."
      database_help
      return 1
      ;;
  esac
}
