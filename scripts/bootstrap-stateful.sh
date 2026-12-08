#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
COMPOSE_FILE="${COMPOSE_FILE:-$ROOT_DIR/docker-compose.yml}"
MODE="${1:-all}"

if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1090
  source "$ROOT_DIR/.env"
  set +a
fi

compose() {
  docker compose -f "$COMPOSE_FILE" "$@"
}

require_env() {
  local name="$1"
  local value="${!name:-}"
  if [[ -z "$value" ]]; then
    echo "Missing required environment variable: $name" >&2
    exit 1
  fi
}

exec_in_custom_api() {
  compose exec -T \
    -e ADMIN_EMAIL="${ADMIN_EMAIL:-}" \
    -e ADMIN_PASSWORD="${ADMIN_PASSWORD:-}" \
    -e ADMIN_FIRST_NAME="${ADMIN_FIRST_NAME:-Admin}" \
    -e ADMIN_LAST_NAME="${ADMIN_LAST_NAME:-User}" \
    custom-api "$@"
}

exec_in_saleor() {
  compose exec -T \
    -e SALEOR_SUPERUSER_PASSWORD="${SALEOR_SUPERUSER_PASSWORD:-}" \
    -e SALEOR_SITE_DOMAIN="${SALEOR_SITE_DOMAIN:-api.pixelstack.cloud}" \
    -e SALEOR_SITE_NAME="${SALEOR_SITE_NAME:-api.pixelstack.cloud}" \
    -e SALEOR_PRODUCT_WEBHOOK_URL="${SALEOR_PRODUCT_WEBHOOK_URL:-http://custom-api:3000/api/webhooks/saleor/product}" \
    -e SALEOR_WEBHOOK_SECRET="${SALEOR_WEBHOOK_SECRET:-}" \
    saleor-api "$@"
}

wait_for_custom_api_setup() {
  local attempts=30
  local delay=5
  local status_file error_file
  status_file="$(mktemp)"
  error_file="$(mktemp)"

  for ((i = 1; i <= attempts; i++)); do
    if exec_in_custom_api node --input-type=module <<'NODE' >"$status_file" 2>"$error_file"
const response = await fetch('http://127.0.0.1:3000/api/auth/setup/status');
if (!response.ok) {
  process.exit(1);
}

const body = await response.json();
console.log(JSON.stringify(body));
NODE
    then
      cat "$status_file"
      rm -f "$status_file" "$error_file"
      return 0
    fi

    if (( i < attempts )); then
      echo "Waiting for custom-api auth setup endpoint..." >&2
      sleep "$delay"
    fi
  done

  cat "$error_file" >&2 || true
  echo "Timed out waiting for custom-api auth setup endpoint." >&2
  rm -f "$status_file" "$error_file"
  return 1
}

bootstrap_custom_api() {
  require_env ADMIN_EMAIL
  require_env ADMIN_PASSWORD

  echo "Bootstrapping custom-api database and first admin..."
  compose up -d custom-api
  wait_for_custom_api_setup

  exec_in_custom_api pnpm db:init

  exec_in_custom_api node --input-type=module <<'NODE'
const payload = {
  email: process.env.ADMIN_EMAIL,
  password: process.env.ADMIN_PASSWORD,
  firstName: process.env.ADMIN_FIRST_NAME || 'Admin',
  lastName: process.env.ADMIN_LAST_NAME || 'User',
};

const response = await fetch('http://127.0.0.1:3000/api/auth/setup', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(payload),
});

const body = await response.text();
console.log(body);

if (response.ok) {
  process.exit(0);
}

if ([403, 409].includes(response.status)) {
  console.log('Admin setup already completed; skipping bootstrap.');
  process.exit(0);
}

process.exit(1);
NODE
}

bootstrap_saleor() {
  require_env SALEOR_SUPERUSER_PASSWORD

  echo "Bootstrapping Saleor database, superuser, and webhook seed..."
  compose up -d saleor-api saleor-db saleor-redis
  exec_in_saleor python manage.py migrate
  exec_in_saleor python manage.py populatedb --createsuperuser --superuser_password "$SALEOR_SUPERUSER_PASSWORD"
  exec_in_saleor python manage.py shell <<PY
from django.conf import settings
from django.contrib.sites.models import Site

Site.objects.update_or_create(
    pk=getattr(settings, 'SITE_ID', 1),
    defaults={'domain': '${SALEOR_SITE_DOMAIN:-api.pixelstack.cloud}', 'name': '${SALEOR_SITE_NAME:-api.pixelstack.cloud}'},
)
print('Saleor site configured')
PY
  exec_in_saleor python manage.py shell <<'PY'
import os

from saleor.app.models import App
from saleor.permission.enums import ProductPermissions
from saleor.webhook.event_types import WebhookEventAsyncType
from saleor.webhook.models import Webhook, WebhookEvent

target_url = os.environ.get('SALEOR_PRODUCT_WEBHOOK_URL', 'http://custom-api:3000/api/webhooks/saleor/product')
secret_key = os.environ.get('SALEOR_WEBHOOK_SECRET', '')

app, _ = App.objects.update_or_create(
    identifier='pixelstack.product.webhook',
    defaults={
        'name': 'PixelStack Product Webhook',
        'is_active': True,
    },
)
app.permissions.set([ProductPermissions.MANAGE_PRODUCTS])

webhook, _ = Webhook.objects.update_or_create(
    app=app,
    target_url=target_url,
    defaults={
        'name': 'PixelStack Product Cache Invalidation',
        'is_active': True,
        'secret_key': secret_key,
        'subscription_query': None,
        'custom_headers': {},
        'filterable_channel_slugs': [],
    },
)

WebhookEvent.objects.filter(webhook=webhook).delete()
for event_type in (
    WebhookEventAsyncType.PRODUCT_CREATED,
    WebhookEventAsyncType.PRODUCT_UPDATED,
    WebhookEventAsyncType.PRODUCT_DELETED,
):
    WebhookEvent.objects.create(webhook=webhook, event_type=event_type)

print(f'Webhook seeded: {webhook.target_url}')
PY
}

case "$MODE" in
  all)
    bootstrap_custom_api
    bootstrap_saleor
    ;;
  custom-api)
    bootstrap_custom_api
    ;;
  saleor)
    bootstrap_saleor
    ;;
  *)
    echo "Usage: $0 [all|custom-api|saleor]" >&2
    exit 1
    ;;
esac