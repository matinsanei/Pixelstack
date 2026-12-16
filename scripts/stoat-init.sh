#!/usr/bin/env bash
# Stoat (chat backend) one-shot init — makes deploy = pull + run.
# Idempotent: safe to re-run (never overwrites existing secrets/config,
# only appends missing [database]/[rabbit] sections).
#
# Usage (server):  DOMAIN=chat.artemify.cloud ./scripts/stoat-init.sh
# Requires: .env with DOMAIN_NAME and REDIS_PASSWORD (optional; defaults apply).
# Generates STOAT_RABBIT_PASS into .env (mode 0600) when it is missing, so
# Docker Compose can boot without manual .env editing.
set -euo pipefail
cd "$(dirname "$0")/.."

DOMAIN="${DOMAIN:-chat.${DOMAIN_NAME:-artemify.cloud}}"
ENV_FILE=".env"
STOAT_DIR="./stoat"

get_env() { # $1=key $2=default
    local v
    v=$(grep -E "^$1=" "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- || true)
    echo "${v:-$2}"
}

REDIS_PASS="$(get_env REDIS_PASSWORD redis_secure_password_2025)"
if [ -f "$ENV_FILE" ]; then
    if ! chmod 600 "$ENV_FILE"; then
        echo "ERROR: cannot set permissions on $ENV_FILE" >&2
        exit 1
    fi
fi
RABBIT_PASS="$(get_env STOAT_RABBIT_PASS "")"
if [ -z "$RABBIT_PASS" ]; then
    RABBIT_PASS="$(openssl rand -base64 24)"
    [ -f "$ENV_FILE" ] || touch "$ENV_FILE" || { echo "ERROR: cannot create $ENV_FILE" >&2; exit 1; }
    if ! chmod 600 "$ENV_FILE"; then
        echo "ERROR: cannot set permissions on $ENV_FILE; refusing to write secret" >&2
        exit 1
    fi
    printf '\nSTOAT_RABBIT_PASS=%s\n' "$RABBIT_PASS" >> "$ENV_FILE"
    echo "STOAT_RABBIT_PASS generated into .env (mode 0600)"
fi

mkdir -p "$STOAT_DIR"
chmod 700 "$STOAT_DIR"

# 1. Upstream config (non-interactive): reverse-proxy mode + video enabled.
if [ ! -f "$STOAT_DIR/Revolt.toml" ] || [ ! -f "$STOAT_DIR/secrets.env" ]; then
    rm -rf /tmp/stoat-gen
    git clone --depth 1 https://github.com/stoatchat/self-hosted /tmp/stoat-gen
    cd /tmp/stoat-gen
    printf 'y\ny\nn\n' | ./generate_config.sh "$DOMAIN"
    [ -f "$OLDPWD/$STOAT_DIR/Revolt.toml" ] || cp Revolt.toml "$OLDPWD/$STOAT_DIR/Revolt.toml"
    [ -f "$OLDPWD/$STOAT_DIR/secrets.env" ] || cp secrets.env "$OLDPWD/$STOAT_DIR/secrets.env"
    cd "$OLDPWD"
    chmod 644 "$STOAT_DIR/secrets.env" 2>/dev/null || true
    echo "Upstream Revolt.toml + secrets generated."
else
    echo "Revolt.toml + secrets.env exist — keeping them (no overwrite)."
fi

# 2. Our connection sections (append once).
if ! grep -q '^\[database\]' "$STOAT_DIR/Revolt.toml"; then
    cat >> "$STOAT_DIR/Revolt.toml" <<EOF

[database]
mongodb = "mongodb://stoat-mongo:27017/stoat"
redis = "redis://:$REDIS_PASS@redis-master:6379/2"

[rabbit]
host = "stoat-rabbit"
port = 5672
username = "stoat"
password = "$RABBIT_PASS"
default_exchange = "revolt.default"

[rabbit.queues]
acks = "internal.ack"
events = "internal.event"
EOF
    echo "[database]/[rabbit] sections appended."
else
    echo "[database] section present — refreshing redis password in place."
    python3 - "$STOAT_DIR/Revolt.toml" "$REDIS_PASS" <<'EOF'
import sys
path, pw = sys.argv[1], sys.argv[2]
lines = open(path).read().split('\n')
out, in_db = [], False
for ln in lines:
    if ln.strip() == '[database]':
        in_db = True
    elif ln.startswith('['):
        in_db = False
    if in_db and ln.strip().startswith('redis ='):
        ln = f'redis = "redis://:{pw}@redis-master:6379/2"'
    out.append(ln)
open(path, 'w').write('\n'.join(out))
EOF
fi
chmod 644 "$STOAT_DIR/Revolt.toml"
echo "OK: $STOAT_DIR ready (Revolt.toml + secrets.env, mode 600)."
