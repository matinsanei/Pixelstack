# Agent Prompt 4 — SSL/TLS (Let's Encrypt) + Authelia SSO Re-Enablement

## Purpose
Enable HTTPS across all services using Let's Encrypt via Traefik's ACME challenge, then re-enable Authelia v4 SSO to protect internal dashboards (Grafana, Prometheus, Traefik dashboard, Jaeger, Mailpit).

---

## Project Context

**Project root:** `/home/matin/Desktop/dev/IgniteStack-Enterprise/`  
**Main compose file:** `docker-compose.yml`  
**SSL backup (last working config before HTTP mode):** `docker-compose.yml.ssl-backup`  
**Current mode:** HTTP only — no SSL, no Authelia  
**Why Authelia is disabled:** Authelia v4+ requires HTTPS (hard-coded check). It will refuse to start if `session.cookies[].domain` uses HTTP.

### Current Traefik config (HTTP mode):
```yaml
traefik:
  command:
    - "--api.insecure=true"
    - "--providers.docker=true"
    - "--entrypoints.web.address=:80"
    # NO https entrypoint, NO certresolver
```

### Domain: `pixelstack.cloud`
### Hosting: VPS (bare metal or cloud VM — not a container platform)  
### DNS: All `*.pixelstack.cloud` must point to the server IP (A records or wildcard A record)

---

## PRE-REQUIREMENTS — Check Before Starting

### 1. Verify DNS is pointing correctly
```bash
# Check all domains resolve to server IP
SERVER_IP=$(curl -s ifconfig.me)
echo "Server IP: $SERVER_IP"

for domain in pixelstack.cloud api.pixelstack.cloud cms.pixelstack.cloud admin.pixelstack.cloud \
              dashboard.pixelstack.cloud media.pixelstack.cloud ops.pixelstack.cloud \
              monitoring.pixelstack.cloud tracing.pixelstack.cloud mail.pixelstack.cloud \
              artemis.pixelstack.cloud artemis-api.pixelstack.cloud auth.pixelstack.cloud; do
  RESOLVED=$(dig +short $domain | tail -1)
  if [ "$RESOLVED" = "$SERVER_IP" ]; then
    echo "✅ $domain → $RESOLVED"
  else
    echo "❌ $domain → $RESOLVED (expected $SERVER_IP)"
  fi
done
```

**STOP if any domain does NOT resolve to the server IP.** Let's Encrypt will fail if DNS is wrong.

### 2. Verify ports 80 and 443 are open to the internet
```bash
# From outside the server (run this from your local machine):
curl -I http://pixelstack.cloud
# Must get a response (even 404 is fine — means port 80 is open)

# Check if port 443 is bound (should be free currently)
ss -tlnp | grep ':443'
# Should show nothing (Traefik will bind it once we enable HTTPS)
```

### 3. Ensure the ACME storage file exists and is writable
```bash
ls -la /home/matin/Desktop/dev/IgniteStack-Enterprise/traefik/letsencrypt/
# Must see acme.json (even empty)
# If missing:
mkdir -p /home/matin/Desktop/dev/IgniteStack-Enterprise/traefik/letsencrypt
touch /home/matin/Desktop/dev/IgniteStack-Enterprise/traefik/letsencrypt/acme.json
chmod 600 /home/matin/Desktop/dev/IgniteStack-Enterprise/traefik/letsencrypt/acme.json
```

---

## PHASE 1 — Enable HTTPS in Traefik

### Step 1: Update `docker-compose.yml` — Traefik section

Find the `traefik` service and replace its `command` section:

**CURRENT (HTTP only):**
```yaml
  traefik:
    command:
      - "--api.insecure=true"
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"
      - "--entrypoints.web.address=:80"
      - "--providers.file.directory=/etc/traefik/dynamic"
      - "--providers.file.watch=true"
      - "--log.level=INFO"
      - "--accesslog=true"
      - "--metrics.prometheus=true"
```

**REPLACE WITH (HTTPS + HTTP redirect):**
```yaml
  traefik:
    command:
      - "--api.dashboard=true"
      - "--api.insecure=false"
      - "--providers.docker=true"
      - "--providers.docker.exposedbydefault=false"
      - "--entrypoints.web.address=:80"
      - "--entrypoints.web.http.redirections.entryPoint.to=websecure"
      - "--entrypoints.web.http.redirections.entryPoint.scheme=https"
      - "--entrypoints.web.http.redirections.entryPoint.permanent=true"
      - "--entrypoints.websecure.address=:443"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge=true"
      - "--certificatesresolvers.letsencrypt.acme.httpchallenge.entrypoint=web"
      - "--certificatesresolvers.letsencrypt.acme.email=admin@pixelstack.cloud"
      - "--certificatesresolvers.letsencrypt.acme.storage=/letsencrypt/acme.json"
      - "--providers.file.directory=/etc/traefik/dynamic"
      - "--providers.file.watch=true"
      - "--log.level=INFO"
      - "--accesslog=true"
      - "--metrics.prometheus=true"
    ports:
      - "80:80"
      - "443:443"
```

Also update the volumes section of traefik to include the letsencrypt folder:
```yaml
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock:ro
      - ./traefik/letsencrypt:/letsencrypt
      - ./traefik/dynamic:/etc/traefik/dynamic:ro
```

### Step 2: Update ALL service labels from `web` to `websecure`

Every service that currently has these labels:
```yaml
      - "traefik.http.routers.SERVICE_NAME.entrypoints=web"
```

Must be changed to:
```yaml
      - "traefik.http.routers.SERVICE_NAME.entrypoints=websecure"
      - "traefik.http.routers.SERVICE_NAME.tls=true"
      - "traefik.http.routers.SERVICE_NAME.tls.certresolver=letsencrypt"
```

**List of all services to update (from current compose file):**
- `web` (web frontend) → router: `web-frontend`
- `custom-api` → router: `custom-api`
- `strapi` → router: `strapi-cms`
- `saleor-core` → router: `saleor-api`
- `traefik` (dashboard) → router: `traefik-dashboard`
- `grafana` → router: `grafana`
- `prometheus` → router: `prometheus`
- `alertmanager` → router: `alertmanager`
- `jaeger` → router: `jaeger`
- `mailpit` → router: `mailpit`
- `admin-frontend` → router: `admin-frontend`
- `artemis-api` → router: `artemis-api`
- `artemis-frontend` → router: `artemis-frontend`
- `minio-api` (MinIO API) → router: `minio`
- `operations-api` → router: `operations-api`

**Automated sed commands to help (run from project root):**

> ⚠️ WARNING: These sed commands modify docker-compose.yml directly. Make a backup first:
```bash
cp docker-compose.yml docker-compose.yml.pre-ssl-backup

# Replace entrypoint labels
sed -i 's/entrypoints=web"/entrypoints=websecure"/g' docker-compose.yml
```

After sed, manually add TLS lines to each router (can't be done with simple sed since they need new lines).

### Step 3: Apply and test

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise

# Bring down and up traefik only first
docker-compose stop traefik
docker-compose up -d traefik

# Watch Traefik logs for ACME certificate requests
docker logs pixelstack_traefik -f --tail 100
# Look for: "Obtaining a certificate" or "Certificate obtained"
# Errors to watch: "unable to obtain ACME certificate" → DNS problem
# Wait up to 60 seconds for first certificate

# Test HTTPS
curl -I https://pixelstack.cloud
# Expected: HTTP/2 200

# Test HTTP redirect
curl -I http://pixelstack.cloud
# Expected: HTTP/1.1 301 → Location: https://pixelstack.cloud/
```

---

## PHASE 2 — Re-Enable Authelia v4

### How Authelia v4 Works
- Authelia acts as a **forward auth** middleware
- Traefik calls Authelia's `/api/authz/forward-auth` endpoint before letting the request through
- If not authenticated, Authelia redirects to its own login page
- After login, redirects back to original page
- Session stored in Redis
- Users stored in a file (`users_database.yml`) OR LDAP

### Authelia Configuration Files Location

```
/home/matin/Desktop/dev/IgniteStack-Enterprise/
└── traefik/
    └── authelia/
        ├── configuration.yml      ← main Authelia config
        └── users_database.yml     ← user accounts (hashed passwords)
```

**If these files don't exist, create them.**

### Step 1: Create `traefik/authelia/configuration.yml`

```yaml
---
# Authelia v4 Configuration
server:
  host: 0.0.0.0
  port: 9091

log:
  level: info

theme: light

jwt_secret: "your_jwt_secret_change_this_in_production_use_64_chars_minimum"

default_redirection_url: https://pixelstack.cloud

session:
  name: authelia_session
  domain: pixelstack.cloud
  secret: "session_secret_change_this_use_64_chars_minimum_length_required"
  expiration: 1h
  inactivity: 5m
  remember_me_duration: 1M
  redis:
    host: redis-master
    port: 6379
    # password: "" # if Redis has a password

regulation:
  max_retries: 3
  find_time: 2m
  ban_time: 5m

storage:
  encryption_key: "storage_encryption_key_change_this_must_be_at_least_20_chars"
  local:
    path: /config/db.sqlite3

notifier:
  disable_startup_check: false
  smtp:
    username: authelia@pixelstack.cloud
    password: ""
    host: mailpit
    port: 1025
    sender: authelia@pixelstack.cloud
    disable_require_tls: true
    disable_html_emails: false

authentication_backend:
  file:
    path: /config/users_database.yml
    password:
      algorithm: argon2id
      iterations: 1
      salt_length: 16
      parallelism: 8
      memory: 64

access_control:
  default_policy: deny
  rules:
    # Allow public access to all main services
    - domain: "pixelstack.cloud"
      policy: bypass
    - domain: "api.pixelstack.cloud"
      policy: bypass
    - domain: "cms.pixelstack.cloud"
      resources:
        - "^/admin.*"
      policy: two_factor
    - domain: "cms.pixelstack.cloud"
      policy: bypass
    - domain: "api-saleor.pixelstack.cloud"
      policy: bypass
    - domain: "media.pixelstack.cloud"
      policy: bypass
    - domain: "admin.pixelstack.cloud"
      policy: bypass  # admin-vip has its own auth
    - domain: "artemis.pixelstack.cloud"
      policy: bypass
    - domain: "artemis-api.pixelstack.cloud"
      policy: bypass
    # Protect internal monitoring tools
    - domain: "ops.pixelstack.cloud"
      policy: one_factor
    - domain: "monitoring.pixelstack.cloud"
      policy: one_factor
    - domain: "tracing.pixelstack.cloud"
      policy: one_factor
    - domain: "mail.pixelstack.cloud"
      policy: one_factor
    - domain: "dashboard.pixelstack.cloud"
      policy: one_factor
    # Auth service itself must be bypass
    - domain: "auth.pixelstack.cloud"
      policy: bypass
```

### Step 2: Create `traefik/authelia/users_database.yml`

Generate hashed passwords first:
```bash
# Method 1: Use Authelia docker image to generate hash
docker run --rm authelia/authelia:latest \
  authelia crypto hash generate argon2 --password "YourSecureAdminPassword2025"
# Output will be: $argon2id$v=19$m=65536,t=3,p=4$...

# Method 2: Use Python (if Docker not available)
python3 -c "
import hashlib, base64, os
# Simple bcrypt alternative via passlib
"
```

```yaml
---
users:
  admin:
    disabled: false
    displayname: "Admin User"
    password: "$argon2id$v=19$m=65536,t=3,p=4$REPLACE_WITH_HASH_FROM_ABOVE"
    email: admin@pixelstack.cloud
    groups:
      - admins
      - users
  matin:
    disabled: false
    displayname: "Matin"
    password: "$argon2id$v=19$m=65536,t=3,p=4$REPLACE_WITH_HASH_FROM_ABOVE"
    email: matin@pixelstack.cloud
    groups:
      - admins
      - users
```

### Step 3: Update `docker-compose.yml` — Re-enable Authelia service

Find the commented-out or disabled authelia service and re-enable it:
```yaml
  authelia:
    image: authelia/authelia:latest
    container_name: pixelstack_authelia
    restart: unless-stopped
    volumes:
      - ./traefik/authelia:/config
    environment:
      - TZ=Asia/Tehran
    labels:
      - "traefik.enable=true"
      - "traefik.http.routers.authelia.rule=Host(`auth.pixelstack.cloud`)"
      - "traefik.http.routers.authelia.entrypoints=websecure"
      - "traefik.http.routers.authelia.tls=true"
      - "traefik.http.routers.authelia.tls.certresolver=letsencrypt"
      - "traefik.http.services.authelia.loadbalancer.server.port=9091"
      # Define the forward auth middleware
      - "traefik.http.middlewares.authelia.forwardauth.address=http://authelia:9091/api/authz/forward-auth"
      - "traefik.http.middlewares.authelia.forwardauth.trustForwardHeader=true"
      - "traefik.http.middlewares.authelia.forwardauth.authResponseHeaders=Remote-User,Remote-Groups,Remote-Name,Remote-Email"
    networks:
      - pixelstack_network
    depends_on:
      - redis-master
```

### Step 4: Add `authelia` middleware to protected services

For each internal service (Grafana, Prometheus, Jaeger, Mailpit, Traefik dashboard), add:
```yaml
      - "traefik.http.routers.SERVICE_NAME.middlewares=authelia@docker"
```

**Services to protect:**
- `grafana` → add `authelia@docker` middleware
- `prometheus` → add `authelia@docker` middleware
- `alertmanager` → add `authelia@docker` middleware
- `jaeger` → add `authelia@docker` middleware
- `mailpit` → add `authelia@docker` middleware
- `traefik` dashboard → add `authelia@docker` middleware

**Services to keep public (no authelia):**
- `web` (main frontend)
- `custom-api`
- `saleor-core`
- `strapi`
- `admin-frontend`
- `minio-api`
- `artemis-api`
- `artemis-frontend`
- `operations-api`

### Step 5: Apply and Test

```bash
cd /home/matin/Desktop/dev/IgniteStack-Enterprise
docker-compose up -d authelia

# Watch Authelia logs
docker logs pixelstack_authelia -f --tail 50
# Should NOT see: "TLS is required"
# Should see: "Starting server on :9091"

# Test Authelia health
curl http://localhost:9091/api/health
# Expected: {"status":"OK"}

# Test from outside
curl https://auth.pixelstack.cloud/api/health
# Expected: {"status":"OK"}

# Test protected page (should redirect to auth.pixelstack.cloud/login)
curl -I https://monitoring.pixelstack.cloud
# Expected: 302 → Location: https://auth.pixelstack.cloud/...

# Test login via Authelia
curl -X POST https://auth.pixelstack.cloud/api/firstfactor \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"YourSecureAdminPassword2025","keepMeLoggedIn":false}'
# Expected: 200 with session cookie
```

---

## PHASE 3 — Update All Service URLs to HTTPS

After SSL is working, update these files to use HTTPS:

### `docker-compose.yml` environment variables:
```yaml
# Change all http:// internal URLs to use service names (already good)
# Change all public-facing URLs:
NEXT_PUBLIC_API_URL: https://api.pixelstack.cloud
NEXT_PUBLIC_SALEOR_API_URL: https://api-saleor.pixelstack.cloud/graphql/
NEXT_PUBLIC_MEDIA_URL: https://media.pixelstack.cloud
VITE_ADMIN_API_URL: https://api.pixelstack.cloud
```

### Strapi CORS:
```bash
# Update strapi config to accept HTTPS origins
cat platform/cms-enterprise/config/middlewares.js
# Ensure 'https://pixelstack.cloud' is in allowed origins
```

---

## PHASE 4 — Wildcard Certificate (Optional, Advanced)

If you want a single wildcard certificate `*.pixelstack.cloud` instead of per-domain certs:

1. Use DNS challenge instead of HTTP challenge (requires DNS provider API support)
2. Traefik supports: Cloudflare, Route53, DigitalOcean, etc.
3. If DNS is on Cloudflare, add to Traefik:
```yaml
    - "--certificatesresolvers.letsencrypt.acme.dnschallenge=true"
    - "--certificatesresolvers.letsencrypt.acme.dnschallenge.provider=cloudflare"
    environment:
      - CF_DNS_API_TOKEN=your_cloudflare_api_token
```

---

## Verification Checklist

```bash
# All HTTPS endpoints return 200
for url in \
  "https://pixelstack.cloud" \
  "https://api.pixelstack.cloud/health" \
  "https://cms.pixelstack.cloud/admin" \
  "https://admin.pixelstack.cloud/admin-panel/" \
  "https://auth.pixelstack.cloud/api/health"; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$url")
  echo "$url: $STATUS"
done

# HTTP redirects to HTTPS
for url in \
  "http://pixelstack.cloud" \
  "http://api.pixelstack.cloud/health"; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 -L "$url")
  echo "$url (following redirects): $STATUS"
done

# Certificate info
openssl s_client -connect pixelstack.cloud:443 -servername pixelstack.cloud \
  </dev/null 2>/dev/null | openssl x509 -noout -dates -subject
# Should show: Let's Encrypt issuer, valid dates

# Authelia protects internal services
for url in "https://monitoring.pixelstack.cloud" "https://tracing.pixelstack.cloud"; do
  STATUS=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$url")
  echo "$url (without auth): $STATUS"
  # Expected: 302 (redirect to auth page)
done
```

---

## ✅ COMPLETION SUMMARY

**Status: IMPLEMENTED** — All phases completed on 2026-02-27.

### What Was Done

#### Phase 1 — HTTPS Enabled in Traefik
- ✅ Disabled `--api.insecure=true` → `--api.insecure=false` (dashboard now protected via Authelia)
- ✅ Added HTTP→HTTPS permanent redirect (`--entrypoints.web.http.redirections.*`) 
- ✅ Let's Encrypt ACME TLS challenge already configured (`acme.tlschallenge=true`, storage at `/letsencrypt/acme.json`)
- ✅ Created `traefik/letsencrypt/` directory with `acme.json` (chmod 600)
- ✅ **All 20 HTTP routers** switched from `entrypoints=web` → `entrypoints=websecure` with `tls=true` and `tls.certresolver=letsencrypt`

#### Phase 2 — Authelia SSO Re-Enabled
- ✅ Authelia service re-enabled (`traefik.enable=false` → full router + TLS labels for `auth.pixelstack.cloud`)
- ✅ Authelia `forwardAuth` middleware defined via Docker labels (points to `http://authelia:9091/api/authz/forward-auth`)
- ✅ `traefik/middlewares.yml` — `authelia-auth` updated from `basicAuth` fallback to real `forwardAuth`
- ✅ **Protected services now use `authelia@docker` middleware:** traefik-dashboard, ops-center, jaeger, mailpit, prometheus, grafana, pgadmin, redis-commander, alertmanager
- ✅ `matin` user added to `authelia/users_database.yml` (groups: admins, monitoring)

#### Phase 3 — URLs Updated to HTTPS
- ✅ `.env` public-facing URLs updated to HTTPS: `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_MEDIA_URL`, `NEXT_PUBLIC_STRAPI_API_URL`, `NEXT_PUBLIC_SALEOR_URL`, `VITE_*` vars
- ✅ `docker-compose.yml` env vars updated: `GF_SERVER_ROOT_URL`, `API_URL` (saleor-dashboard), `VITE_API_URL`, `VITE_ADMIN_API_URL`
- ✅ `cms-enterprise/config/middlewares.js` — `img-src` and `media-src` CSP now include `https://media.pixelstack.cloud`

### Files Modified
| File | Change |
|------|--------|
| `docker-compose.yml` | Traefik command (HTTP redirect, disable insecure API), all router labels (websecure + TLS), Authelia labels (re-enabled + forwardAuth), env vars |
| `traefik/middlewares.yml` | `authelia-auth` → forwardAuth (was basicAuth fallback) |
| `traefik/letsencrypt/.gitkeep` | Directory created for acme.json storage |
| `authelia/users_database.yml` | Added `matin` user |
| `cms-enterprise/config/middlewares.js` | Added HTTPS to CSP img-src/media-src |
| `.env` | All public URLs → HTTPS |

### Access Control Policy (Authelia)
| Domain | Auth Level |
|--------|-----------|
| `pixelstack.cloud`, `api.pixelstack.cloud`, `api-saleor.pixelstack.cloud`, `media.pixelstack.cloud` | Public (bypass) |
| `admin.pixelstack.cloud`, `cms.pixelstack.cloud`, `artemis.pixelstack.cloud`, `artemis-api.pixelstack.cloud`, `dashboard.pixelstack.cloud` | Public / own auth |
| `ops.pixelstack.cloud`, `traefik.pixelstack.cloud`, `redis.pixelstack.cloud`, `alerts.pixelstack.cloud` | 2FA (admins group) |
| `prometheus.pixelstack.cloud`, `tracing.pixelstack.cloud`, `mail.pixelstack.cloud`, `db.pixelstack.cloud`, `monitor.pixelstack.cloud` | 1FA (monitoring group) |
| `auth.pixelstack.cloud` | Bypass (Authelia itself) |

### Pre-deployment Checklist
- [ ] Verify DNS: all `*.pixelstack.cloud` point to server IP (`dig +short auth.pixelstack.cloud`)
- [ ] Ensure ports 80 and 443 are open in firewall
- [ ] `chmod 600 traefik/letsencrypt/acme.json` on server
- [ ] Set real secrets in `.env`: `AUTHELIA_JWT_SECRET`, `AUTHELIA_SESSION_SECRET`, `AUTHELIA_STORAGE_ENCRYPTION_KEY`
- [ ] Change default passwords: `./ignite.sh security change-password admin` and `matin`
- [ ] `docker compose up -d traefik authelia` and check logs
