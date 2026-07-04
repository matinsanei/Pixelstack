#!/usr/bin/env bash
# PixelStack Lite — Start all services locally
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
ROOT="$SCRIPT_DIR"
API_DIR="$ROOT/packages/api"
CMS_DIR="$ROOT/packages/cms"
ARTEMIS_API_DIR="$ROOT/packages/artemis-api"
ARTEMIS_FE_DIR="$ROOT/packages/artemis-frontend"
WEB_DIR="$ROOT/packages/web"
LOG_DIR="/tmp/pixelstack-lite"

mkdir -p "$LOG_DIR"
mkdir -p "$ROOT/packages/api/data"
mkdir -p "$CMS_DIR/data"
mkdir -p "$CMS_DIR/public/uploads"

kill_service() {
  local name=$1
  local pidfile="$LOG_DIR/${name}.pid"
  if [ -f "$pidfile" ]; then
    local pid=$(cat "$pidfile")
    if kill -0 "$pid" 2>/dev/null; then
      echo "Stopping $name (PID $pid)..."
      kill "$pid" 2>/dev/null || true
      sleep 1
      kill -9 "$pid" 2>/dev/null || true
    fi
    rm -f "$pidfile"
  fi
}

stop_all() {
  echo "Stopping all services..."
  kill_service "strapi"
  kill_service "api"
  kill_service "artemis-api"
  kill_service "artemis-frontend"
  kill_service "web"
  for port in 3000 3001 3100 4029 1337; do
    lsof -ti:$port 2>/dev/null | xargs kill -9 2>/dev/null || true
  done
  echo "All services stopped."
}

start_cms() {
  echo "Starting Strapi CMS on port 1337..."
  cd "$CMS_DIR"
  npx strapi develop > "$LOG_DIR/strapi.log" 2>&1 &
  echo $! > "$LOG_DIR/strapi.pid"
  sleep 15
  if curl -sf -o /dev/null -w '' http://localhost:1337/_health 2>/dev/null; then
    echo "  ✅ Strapi CMS is running (PID $(cat "$LOG_DIR/strapi.pid"))"
  else
    echo "  ❌ Strapi failed to start. Check $LOG_DIR/strapi.log"
  fi
}

start_api() {
  echo "Starting Custom API on port 3000..."
  cd "$API_DIR"
  pnpm dev > "$LOG_DIR/api.log" 2>&1 &
  echo $! > "$LOG_DIR/api.pid"
  sleep 3
  if curl -sf http://localhost:3000/health > /dev/null 2>&1; then
    echo "  ✅ Custom API is running (PID $(cat "$LOG_DIR/api.pid"))"
  else
    echo "  ❌ API failed to start. Check $LOG_DIR/api.log"
  fi
}

start_artemis_api() {
  echo "Starting Artemis API on port 3100..."
  cd "$ARTEMIS_API_DIR"
  pnpm dev > "$LOG_DIR/artemis-api.log" 2>&1 &
  echo $! > "$LOG_DIR/artemis-api.pid"
  sleep 3
  if curl -sf http://localhost:3100/health > /dev/null 2>&1; then
    echo "  ✅ Artemis API is running (PID $(cat "$LOG_DIR/artemis-api.pid"))"
  else
    echo "  ⚠️  Artemis API may still be starting. Check $LOG_DIR/artemis-api.log"
  fi
}

start_artemis_frontend() {
  echo "Starting Artemis Frontend on port 4029..."
  cd "$ARTEMIS_FE_DIR"
  pnpm dev > "$LOG_DIR/artemis-frontend.log" 2>&1 &
  echo $! > "$LOG_DIR/artemis-frontend.pid"
  sleep 3
  if curl -sf http://localhost:4029 > /dev/null 2>&1; then
    echo "  ✅ Artemis Frontend is running (PID $(cat "$LOG_DIR/artemis-frontend.pid"))"
  else
    echo "  ⚠️  Artemis Frontend may still be starting. Check $LOG_DIR/artemis-frontend.log"
  fi
}

start_web() {
  echo "Starting Web Frontend on port 3001..."
  cd "$WEB_DIR"
  pnpm dev > "$LOG_DIR/web.log" 2>&1 &
  echo $! > "$LOG_DIR/web.pid"
  sleep 4
  if curl -sf -o /dev/null -w '' http://localhost:3001/en 2>/dev/null; then
    echo "  ✅ Web Frontend is running (PID $(cat "$LOG_DIR/web.pid"))"
  else
    echo "  ⚠️  Web Frontend may still be starting. Check $LOG_DIR/web.log"
  fi
}

status() {
  echo "=== PixelStack Lite Status ==="
  for svc in strapi api artemis-api artemis-frontend web; do
    pidfile="$LOG_DIR/${svc}.pid"
    if [ -f "$pidfile" ] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
      echo "  ✅ $svc: running (PID $(cat "$pidfile"))"
    else
      echo "  ❌ $svc: not running"
    fi
  done
}

logs() {
  local svc=${1:-api}
  tail -f "$LOG_DIR/${svc}.log"
}

case "${1:-start}" in
  start)
    echo "🚀 Starting PixelStack Lite..."
    start_cms
    start_api
    start_artemis_api
    start_artemis_frontend
    start_web
    echo ""
    echo "=== Services ==="
    echo "  Strapi CMS:        http://localhost:1337"
    echo "  Custom API:        http://localhost:3000"
    echo "  Artemis API:       http://localhost:3100"
    echo "  Artemis Frontend:  http://localhost:4029"
    echo "  Web Frontend:      http://localhost:3001"
    echo ""
    echo "  Logs: $LOG_DIR/"
    ;;
  stop)
    stop_all
    ;;
  restart)
    stop_all
    sleep 2
    $0 start
    ;;
  status)
    status
    ;;
  logs)
    logs "$2"
    ;;
  *)
    echo "Usage: $0 {start|stop|restart|status|logs [service]}"
    ;;
esac
