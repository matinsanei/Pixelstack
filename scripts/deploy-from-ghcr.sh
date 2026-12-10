#!/usr/bin/env bash
# ============================================================================
# deploy-from-ghcr.sh — Pull GHCR images locally, ship to server, deploy
# ============================================================================
# For servers that cannot reach ghcr.io (private packages):
#
#   1. Reads `git remote -v` → infers the GHCR registry (owner/repo)
#   2. Computes the default image tag from the current branch + short SHA
#   3. `docker pull` each selected image locally
#   4. `docker save | gzip` into resumable artifacts under /tmp/ghcr-deploy
#   5. `rsync --partial --append-verify` → resumable transfer with progress %
#   6. On the server: `docker load`, retags each new image to the exact name
#      the running compose container currently uses (no compose edits needed),
#      recreates the services, prints health status
#
# Interrupted mid-way? Just run again: finished steps are detected and
# skipped (pulled images exist, artifact markers present, rsync resumes).
#
# Usage:  ./scripts/deploy-from-ghcr.sh [options]
#   --force      re-pull / re-compress even if cached artifacts exist
#   --yes        non-interactive: use saved config / flag values, no prompts
#                (SSH password: saved config → env GHCR_DEPLOY_PASSWORD → prompt)
#   --services S quoted space-separated list (default: saved config)
#   --remote R   git remote used to infer the GHCR registry
#   --tag T      image tag (default: <branch>-<7-char sha>)
#   --services S quoted space-separated list (default: saved config)
#
# First run answers the prompts once; remote/host/user/path/services/password
# are then persisted in ~/.ghcr-deploy.conf (chmod 600) and reused on every
# later run. Typical deploy afterwards is a single command:
#   ./scripts/deploy-from-ghcr.sh --yes
# (env GHCR_DEPLOY_PASSWORD still takes priority over the saved password)
# ============================================================================

set -euo pipefail

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'

info()  { echo -e "${CYAN}▸${NC} $*"; }
ok()    { echo -e "${GREEN}✔${NC} $*"; }
warn()  { echo -e "${YELLOW}⚠${NC} $*"; }
die()   { echo -e "${RED}✖ $*${NC}" >&2; exit 1; }

FORCE=0; ASSUME_YES=0
OPT_REMOTE=""; OPT_TAG=""; OPT_SERVICES=""
OPT_HOST="${GHCR_DEPLOY_HOST:-}"; OPT_USER="${GHCR_DEPLOY_USER:-}"
OPT_PATH="${GHCR_DEPLOY_PATH:-}"; SSH_PASS="${GHCR_DEPLOY_PASSWORD:-}"

while [[ $# -gt 0 ]]; do
  case "$1" in
    --force)    FORCE=1 ;;
    --yes)      ASSUME_YES=1 ;;
    --remote)   OPT_REMOTE="$2"; shift ;;
    --tag)      OPT_TAG="$2"; shift ;;
    --services) OPT_SERVICES="$2"; shift ;;
    --host)     OPT_HOST="$2"; shift ;;
    --user)     OPT_USER="$2"; shift ;;
    --path)     OPT_PATH="$2"; shift ;;
    *) die "Unknown argument: $1 (supported: --force --yes --remote --tag --services --host --user --path, env GHCR_DEPLOY_PASSWORD)" ;;
  esac
  shift
done

command -v docker  >/dev/null || die "docker not found"
command -v rsync   >/dev/null || die "rsync not found"
command -v sshpass >/dev/null || die "sshpass not found (apt install sshpass)"
command -v git     >/dev/null || die "git not found"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"
ARTIFACT_DIR="/tmp/ghcr-deploy"
CONFIG_FILE="$HOME/.ghcr-deploy.conf"
mkdir -p "$ARTIFACT_DIR"

confirm() {
  [[ "$ASSUME_YES" == "1" ]] && return 0
  local answer=""
  read -r -p "$(echo -e "${BOLD}$1 [y/N]: ${NC}")" answer || true
  [[ "${answer,,}" == "y" || "${answer,,}" == "yes" ]]
}

ask() { # ask PROMPT DEFAULT_VAR_NAME OUT_VAR
  local prompt="$1" outvar="$3" def="${!2:-}"
  local val=""
  # Non-interactive mode: take the default (or empty) without prompting
  if [[ "$ASSUME_YES" == "1" ]]; then
    printf -v "$outvar" '%s' "${def:-}"
    return
  fi
  if [[ -n "$def" ]]; then
    read -r -p "$(echo -e "${BOLD}${prompt}${NC} [${def}]: ")" val || true
    printf -v "$outvar" '%s' "${val:-$def}"
  else
    read -r -p "$(echo -e "${BOLD}${prompt}${NC}: ")" val || true
    printf -v "$outvar" '%s' "$val"
  fi
}

load_conf()  {
  # shellcheck source=/dev/null
  [[ -f "$CONFIG_FILE" ]] && source "$CONFIG_FILE" || true
}
# Single-quote a value for safe inclusion in the sourced config (handles
# spaces, quotes, $, etc. in the SSH password without breaking shell syntax).
shell_quote() {
  printf "'%s'" "$(printf '%s' "$1" | sed "s/'/'\\\\''/g")"
}
save_conf() {
  {
    printf 'CONF_REMOTE=%s\n' "$(shell_quote "${CONF_REMOTE:-}")"
    printf 'CONF_SERVICES=%s\n' "$(shell_quote "${CONF_SERVICES:-}")"
    printf 'CONF_SERVER_HOST=%s\n' "$(shell_quote "${CONF_SERVER_HOST:-}")"
    printf 'CONF_SERVER_USER=%s\n' "$(shell_quote "${CONF_SERVER_USER:-}")"
    printf 'CONF_SERVER_PATH=%s\n' "$(shell_quote "${CONF_SERVER_PATH:-}")"
    printf 'CONF_SERVER_PASSWORD=%s\n' "$(shell_quote "${CONF_SERVER_PASSWORD:-}")"
  } > "$CONFIG_FILE"
  chmod 600 "$CONFIG_FILE"
}
load_conf

# Saved values act as defaults unless overridden by flags/env
OPT_HOST="${OPT_HOST:-${CONF_SERVER_HOST:-}}"
OPT_USER="${OPT_USER:-${CONF_SERVER_USER:-}}"
OPT_PATH="${OPT_PATH:-${CONF_SERVER_PATH:-}}"
SSH_PASS="${SSH_PASS:-${CONF_SERVER_PASSWORD:-}}"

echo -e "${BOLD}═══════════════════════════════════════════════${NC}"
echo -e "${BOLD}  PixelStack — offline GHCR deploy${NC}"
echo -e "${BOLD}═══════════════════════════════════════════════${NC}"

# ── Step 1: pick git remote → infer GHCR registry ──────────────────────────
mapfile -t REMOTES < <(git remote)
[[ ${#REMOTES[@]} -gt 0 ]] || die "No git remotes configured"

echo ""
git remote -v | sed 's/^/    /'
echo ""
if [[ -n "$OPT_REMOTE" ]]; then
  [[ " ${REMOTES[*]} " == *" $OPT_REMOTE "* ]] || die "Remote '$OPT_REMOTE' not found in: ${REMOTES[*]}"
  SEL_REMOTE="$OPT_REMOTE"
elif [[ -n "${CONF_REMOTE:-}" && " ${REMOTES[*]} " == *" ${CONF_REMOTE} "* ]]; then
  if [[ "$ASSUME_YES" == "1" ]]; then
    SEL_REMOTE="$CONF_REMOTE"
    ok "Remote from saved config: $SEL_REMOTE (use --remote <name> to override)"
  else
    echo ""
    warn "Saved remote: $CONF_REMOTE"
    if confirm "Keep saved remote '$CONF_REMOTE'? (No = choose another)"; then
      SEL_REMOTE="$CONF_REMOTE"
      ok "Remote from saved config: $SEL_REMOTE"
    elif [[ ${#REMOTES[@]} -eq 1 ]]; then
      SEL_REMOTE="${REMOTES[0]}"
    else
      info "Available remotes:"
      select sel in "${REMOTES[@]}"; do [[ -n "$sel" ]] && SEL_REMOTE="$sel" && break; done
    fi
  fi
elif [[ ${#REMOTES[@]} -eq 1 ]]; then
  SEL_REMOTE="${REMOTES[0]}"
else
  info "Available remotes:"
  select sel in "${REMOTES[@]}"; do [[ -n "$sel" ]] && SEL_REMOTE="$sel" && break; done
fi
CONF_REMOTE="$SEL_REMOTE"

REMOTE_URL="$(git remote get-url "$SEL_REMOTE")"
# git@github.com:owner/repo.git  |  https://github.com/owner/repo.git
OWNER_REPO="$(sed -E 's#.*[:/]([^/]+/[^/]+)(\.git)?$#\1#' <<<"$REMOTE_URL" | sed -E 's#\.git$##')"
[[ "$OWNER_REPO" == */* ]] || die "Could not parse owner/repo from: $REMOTE_URL"
GHCR_REGISTRY="ghcr.io/$(echo "$OWNER_REPO" | tr '[:upper:]' '[:lower:]')"

ok "Registry inferred: ${BOLD}$GHCR_REGISTRY${NC}  (from remote '$SEL_REMOTE')"

# ── Step 2: image tag (branch-sha convention) ───────────────────────────────
BRANCH="$(git rev-parse --abbrev-ref HEAD)"
SHORT_SHA="$(git rev-parse --short=7 HEAD)"
# shellcheck disable=SC2034
DEFAULT_TAG="${OPT_TAG:-${BRANCH}-${SHORT_SHA}}"
ask "Image tag" DEFAULT_TAG IMAGE_TAG
ok "Tag: $IMAGE_TAG"

# ── Step 3: services/images to deploy ───────────────────────────────────────
# Service names must match both the GHCR image name (CI matrix) and the
# `com.docker.compose.service` label. The admin panel lives in apps/admin-vip
# but is deployed as service/image `admin-frontend`.
# shellcheck disable=SC2034
DEFAULT_SERVICES="${OPT_SERVICES:-${CONF_SERVICES:-web-frontend custom-api admin-frontend}}"
ask "Services (space-separated)" DEFAULT_SERVICES SERVICES
CONF_SERVICES="$SERVICES"; save_conf

IMAGES=()
for svc in $SERVICES; do IMAGES+=("$GHCR_REGISTRY/$svc:$IMAGE_TAG"); done

echo ""
info "Images to deploy:"
for img in "${IMAGES[@]}"; do echo "      $img"; done
confirm "Pull these images now?" || die "Aborted"

# ── Step 4: pull (skipped if image already exists locally) ──────────────────
for img in "${IMAGES[@]}"; do
  if [[ "$FORCE" -eq 0 ]] && docker image inspect "$img" >/dev/null 2>&1; then
    ok "Already local, skipping pull: $img"
  else
    info "Pulling: $img"
    docker pull "$img"
  fi
done

# ── Step 5: compress (resumable — marker file marks completion) ─────────────
declare -A ARTIFACTS
for img in "${IMAGES[@]}"; do
  safe="$(tr '/:' '--' <<<"$img")"
  art="$ARTIFACT_DIR/${safe}.tar.gz"
  done_marker="$art.done"
  ARTIFACTS[$img]="$art"
  if [[ "$FORCE" -eq 0 && -f "$done_marker" && -s "$art" ]]; then
    ok "Artifact ready (cached): $(du -h "$art" | cut -f1) $art"
  else
    rm -f "$done_marker" "$art"
    info "Compressing: $img"
    docker save "$img" | gzip > "$art"
    touch "$done_marker"
    ok "Compressed: $(du -h "$art" | cut -f1) $art"
  fi
done

# ── Step 6: server credentials & target path ────────────────────────────────
echo ""
ask "Server host (IP or hostname)" OPT_HOST SERVER_HOST
ask "SSH user"                       OPT_USER SERVER_USER
ask "Deploy path on server"         OPT_PATH SERVER_PATH
CONF_SERVER_HOST="$SERVER_HOST"
CONF_SERVER_USER="$SERVER_USER"
CONF_SERVER_PATH="$SERVER_PATH"
save_conf
if [[ -z "$SSH_PASS" ]]; then
  read -r -s -p "$(echo -e "${BOLD}SSH password for ${SERVER_USER}@${SERVER_HOST}:${NC} ")" SSH_PASS || true
  echo ""
fi
[[ -n "$SERVER_HOST" && -n "$SERVER_USER" && -n "$SERVER_PATH" && -n "$SSH_PASS" ]] \
  || die "Server host/user/path/password are all required"
# Persist the password (like host/user/path) so later runs are non-interactive;
# keep the config file root-only (chmod in save_conf).
CONF_SERVER_PASSWORD="$SSH_PASS"
save_conf

SSH_OPTS=(-o StrictHostKeyChecking=accept-new -o ServerAliveInterval=30)
run_ssh() { sshpass -p "$SSH_PASS" ssh "${SSH_OPTS[@]}" "${SERVER_USER}@${SERVER_HOST}" "$@"; }

info "Testing SSH connection..."
run_ssh "echo ok" >/dev/null || die "SSH connection failed"
ok "SSH connected: ${SERVER_USER}@${SERVER_HOST}"

# ── Step 7: resumable transfer with progress ────────────────────────────────
run_ssh "mkdir -p /root/imports"
TRANSFER_DONE=true
for img in "${IMAGES[@]}"; do
  art="${ARTIFACTS[$img]}"
  base="$(basename "$art")"
  info "Transferring $(du -h "$art" | cut -f1) → /root/imports/$base (rsync progress below)"
  if ! sshpass -p "$SSH_PASS" rsync -P --partial --append-verify --inplace \
        -e "ssh ${SSH_OPTS[*]}" "$art" "${SERVER_USER}@${SERVER_HOST}:/root/imports/$base"; then
    warn "Transfer interrupted for $base — run this script again to resume."
    TRANSFER_DONE=false
    break
  fi
  ok "Transferred: $base"
done
"$TRANSFER_DONE" || die "Transfer incomplete — fix connectivity and re-run; completed steps will be skipped."

# ── Step 8: load images on server ───────────────────────────────────────────
for img in "${IMAGES[@]}"; do
  base="$(basename "${ARTIFACTS[$img]}")"
  info "Server: docker load ← /root/imports/$base"
  run_ssh "gunzip -c /root/imports/$base | docker load" || die "docker load failed for $base"
  ok "Loaded: $img"
done

# ── Step 9: retag to whatever the running containers use + recreate ─────────
info "Matching loaded images to the tags compose currently runs..."
for svc in $SERVICES; do
  new_img="$GHCR_REGISTRY/$svc:$IMAGE_TAG"
  RUNNING_TAG="$(run_ssh "docker ps --filter label=com.docker.compose.service=$svc --format '{{.Image}}' | head -n1" || true)"
  if [[ -n "$RUNNING_TAG" ]]; then
    run_ssh "docker tag '$new_img' '$RUNNING_TAG'"
    ok "Retagged $new_img → $RUNNING_TAG"
  else
    warn "No running compose container found for service '$svc' — compose must already reference $new_img"
  fi
done

info "Recreating services: $SERVICES"
# --no-deps / --no-build: never touch infrastructure (postgres/redis/pgbouncer)
# and never rebuild from the bind-mounted source on the server. Keeps data
# volumes and user sessions untouched across deploys.
run_ssh "cd '$SERVER_PATH' && docker compose up -d --no-deps --no-build $SERVICES" || die "docker compose up failed"

# ── Step 9b: web-frontend deploy stabilization (anti-503) ────────────────────
# The edge chain (varnish → nginx → web) used to 503 after a web recreate:
# every layer resolved `web-frontend` ONCE at its own startup and kept dialing
# the dead container IP until a full down/up. The edge is recreate-proof now
# (dynamic resolvers in nginx.conf + haproxy server-template + varnish probing
# nginx-static), but we still hard-enforce the guarantee: wait until the new
# web container is HEALTHY, then bounce varnish + nginx so the edge always
# enters the new build with fresh DNS and a cold (malloc) cache.
if echo " $SERVICES " | grep -qw "web-frontend"; then
  info "web-frontend in the deploy set — stabilization routine:"
  info "  waiting for pixelstack_web_frontend health (start_period can be slow)…"
  run_ssh "cd '$SERVER_PATH' && for i in \$(seq 1 60); do st=\$(docker inspect pixelstack_web_frontend --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' 2>/dev/null); [ \"\$st\" = healthy ] && break; sleep 5; done; echo \"web health after wait: \$st\""
  ok "Waiting on web health finished."
  info "  bouncing varnish + nginx (fresh DNS + cold cache at the edge)…"
  run_ssh "cd '$SERVER_PATH' && docker compose restart varnish-cache nginx-static" || warn "edge bounce failed (non-fatal — edge is dynamic now)"
  info "  purging stale objects & verifying the internal edge chain…"
  run_ssh "cd '$SERVER_PATH' && docker compose exec -T varnish-cache varnishadm ban 'req.url ~ .' 2>/dev/null || true"
  pub="$(run_ssh "curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:8080/ 2>/dev/null || echo 000" || true)"
  case "$pub" in
    200|301|302) ok "Edge chain probe after deploy: HTTP $pub" ;;
    *)           warn "Edge chain probe returned HTTP $pub — check ./pixelstack logs varnish / haproxy" ;;
  esac
fi

# ── Step 10: health report ──────────────────────────────────────────────────
sleep 8
echo ""
info "Container status:"
run_ssh "docker ps --format 'table {{.Names}}\t{{.Status}}' | head -20"

for svc in $SERVICES; do
  c="$(run_ssh "docker ps --all --filter label=com.docker.compose.service=$svc --format '{{.Names}}' | head -n1" || true)"
  if [[ -z "$c" ]]; then warn "No container found for service '$svc'"; continue; fi
  st="$(run_ssh "docker inspect '$c' --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}'" || true)"
  if [[ "$st" == "healthy" ]]; then ok "$c is healthy"
  elif [[ "$st" == "none" ]]; then warn "$c has no healthcheck defined"
  else warn "$c health: $st (may still be starting — check logs)"; fi
done

echo ""
echo -e "${GREEN}${BOLD}Deployment finished.${NC}"

# ── Step 11: automatic cleanup (only on success) ────────────────────────────
# Previous versions kept artifacts for resume; now we clean automatically
# after a successful deploy. Interrupted runs still keep artifacts for resume
# because we only reach here when TRANSFER_DONE=true and `docker compose up` succeeded.
info "Cleaning up deploy artifacts..."

# Remote: remove the tarballs we just loaded (keep the directory itself)
if run_ssh "rm -f /root/imports/*.tar.gz /root/imports/*.tar 2>/dev/null; echo ok" >/dev/null; then
  ok "Remote cleaned: /root/imports/*.tar.gz"
else
  warn "Remote cleanup failed (non-critical)"
fi

# Local: remove compressed artifacts and done-markers for this tag
# (next deploy will re-pull/re-compress if needed — use --force to bypass cache anyway)
if rm -f "$ARTIFACT_DIR"/*.tar.gz "$ARTIFACT_DIR"/*.done 2>/dev/null; then
  ok "Local cleaned: $ARTIFACT_DIR/"
else
  warn "Local cleanup: nothing to remove"
fi

# Server: prune dangling images left by the retag (old layers no longer referenced)
# -f = only dangling (<none>) images, safe. Add `until=24h` to keep very recent dangling for debugging if needed.
if run_ssh "docker image prune -f 2>&1 | head -20" >/dev/null; then
  ok "Server dangling images pruned"
else
  warn "Server image prune failed (non-critical)"
fi

# Optional: show disk usage after cleanup
run_ssh "df -h / | tail -1; docker system df 2>&1 | head -20" || true

warn "Security: rotate the server root password if it was shared over chat/email."
