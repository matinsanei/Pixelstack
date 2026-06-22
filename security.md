
# PixelStack Enterprise Security Architecture

> Built by a single engineer under severe internet restrictions in Iran.  
> Most components are implemented; some are fully designed and ready for production deployment.

---

## 1. Overview

PixelStack security follows a **defense-in-depth** model with **ten independent layers**:

1. Edge Security (Traefik + WAF + Rate Limiting)
2. Authentication & Authorization (Authelia SSO)
3. Network Segmentation (7 isolated Docker networks)
4. Container Hardening (capabilities, seccomp, AppArmor, read‑only FS)
5. API & Backend Security (custom middlewares, CSP, rate limiting)
6. Database Security (Replication, PgBouncer, SCRAM‑SHA‑256)
7. Cache Security (Redis Sentinel with password)
8. Secrets Management (generation & rotation)
9. Artemis Plugin Runtime Security (Zero‑Trust code execution)
10. Intrusion Detection & Prevention (CrowdSec, Coraza WAF)

---

## 2. Edge Security

### Traffic Flow
```
Client (HTTPS/443) → Traefik (Edge Router) → Backend Services
```
- **Traefik v3** is the **only** entry point exposed to the internet (ports 80/443).  
- All internal services communicate exclusively within Docker networks.  
- Database and cache ports are **not** exposed on the host in production.

### TLS & HTTPS
- HTTP → HTTPS automatic redirect (`web` → `websecure` entrypoint).
- Self‑signed wildcard certificate (`*.pixelstack.cloud`) for local development.
- Let’s Encrypt ACME resolver **ready to enable** once a public domain is pointed to a server.
- HTTP/2 enabled on `websecure` entrypoint.

### Security Headers
Applied via Traefik middleware (`secure-headers`):
```
frameDeny: true
browserXssFilter: true
contentTypeNosniff: true
referrerPolicy: strict-origin-when-cross-origin
server: (hidden)
```
`monitoring-headers` for internal tools uses `X‑Frame‑Options: SAMEORIGIN` and a strict CSP to allow same‑origin framing (e.g., pgAdmin).

**HSTS** is configured with `forceSTSHeader: true` and `stsSeconds=31536000` – active only in production after trusted certificates.

### Rate Limiting
- **API** (`api.pixelstack.cloud`): 300 req/min average, burst 600.
- Applied via Traefik file middleware `api-ratelimit`.

### Authentication (Authelia SSO)
- **Tier 1** (critical services: Redis, Traefik dashboard, Ops Center, Alertmanager): password **+** TOTP (2FA).
- **Tier 2** (read‑only monitoring: Prometheus, Jaeger, Grafana, pgAdmin): password only.
- Brute‑force protection: 5 failed attempts → 10‑minute ban.
- Session: inactivity 30min, expiration 4h, remember‑me 7d.
- Forward authentication: every protected request is validated by Authelia before reaching the backend.

---

## 3. Network Segmentation

Seven isolated Docker bridge networks are defined (`security/network/docker-compose.networks.yml`):

| Network | Subnet | Internal | Purpose |
|---------|--------|----------|---------|
| `pixelstack-dmz` | 172.21.1.0/24 | No | Traefik, Authelia |
| `pixelstack-frontend` | 172.21.10.0/24 | No | Web, Admin, Dashboard, MinIO LB |
| `pixelstack-api` | 172.21.20.0/24 | No | Custom API, Saleor, Strapi, Artemis |
| `pixelstack-database` | 172.21.30.0/24 | **Yes** | PostgreSQL, PgBouncer, ClickHouse |
| `pixelstack-cache` | 172.21.40.0/24 | **Yes** | Redis, Sentinel |
| `pixelstack-monitoring` | 172.21.50.0/24 | No | Prometheus, Grafana, etc. |
| `pixelstack-storage` | 172.21.60.0/24 | No | MinIO nodes |

- `pixelstack-database` and `pixelstack-cache` are **`internal: true`** – no internet access possible.
- Services are placed in networks according to the principle of least privilege.  
  Example: `custom-api` is in `pixelstack-api`, `pixelstack-database`, `pixelstack-cache`, and `pixelstack-storage` – it can reach data stores but is not directly exposed.

---

## 4. Container Security Hardening

All services use a hardening profile (`security/container-security/docker-compose.security.yml`):

- **`cap_drop: ALL`** – remove all Linux capabilities.
- **`cap_add`** – only necessary capabilities restored (e.g., `NET_BIND_SERVICE` for Traefik, `CHOWN`/`FOWNER` for databases).
- **`no-new-privileges: true`** – prevents privilege escalation via setuid binaries.
- **`apparmor=docker-default`** (or custom profiles for Traefik, Nginx).
- **`seccomp` profile** – custom syscall filter for Traefik (`traefik.json`), default for others.
- **Read‑only root filesystem** (`read_only: true`) for stateless services (Traefik, Nginx, HAProxy, etc.).
- **`tmpfs`** for directories requiring write access (`/tmp`, `/var/run`) with `noexec,nosuid,nodev`.
- **User namespacing** – services run as non‑root users (e.g., `node`, `postgres`, `redis`, `nobody`).

---

## 5. Application & API Security

### Backend (Custom API) Middlewares
Custom middleware chain (Express) located in `platform/apps/api/src/middlewares/`:

| Middleware | Purpose |
|------------|---------|
| `auth.middleware` | JWT verification with secure algorithm enforcement (no `none`). |
| `adminAuth.middleware` | Admin role check. |
| `rateLimit.middleware` | Per‑route rate limiting (backup to Traefik). |
| `validate.middleware` | Input sanitization and validation (prevents SQLi, XSS). |
| `asyncHandler` | Graceful error handling for async routes. |

### Frontend (Next.js) Security Headers
Set directly in `next.config.ts` for all routes:

```js
X-DNS-Prefetch-Control: on
X-XSS-Protection: 1; mode=block
X-Frame-Options: SAMEORIGIN
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Content-Security-Policy: (see below)
```

**CSP** (Content Security Policy):
- Default: `default-src 'self'`
- Script: `script-src 'self' 'unsafe-eval' 'unsafe-inline'` *(in development; production will use nonce/hash)*
- Images: includes `https://media.pixelstack.cloud`
- Connect: includes `https://api.pixelstack.cloud`
- `frame-ancestors 'self'`

*Note: CSP will be tightened for production by removing `unsafe-inline` and enforcing HTTPS-only sources.*

---

## 6. Database Security

### PostgreSQL
- **Cluster:** 1 Primary + 2 Streaming Replicas (synchronous replication).
- **Connection pooling:** PgBouncer in front of Primary.
- **Authentication:** `SCRAM-SHA-256` (replaced weak `md5`).
- **Write/Read splitting:** Custom API writes via PgBouncer (Primary), reads directly from Replica‑1.
- **pg_hba.conf** restricts access to trusted IPs within Docker network.
- **Healthchecks:** continuous monitoring and automatic failover scripts ready.

### Redis
- **High Availability:** 1 Master + 2 Replicas + 3 Sentinels.
- **Password protection:** `requirepass` and `masterauth` set.
- **Persistence:** AOF + RDB snapshots.
- **Network isolation:** entirely within `pixelstack-cache` (internal network).

---

## 7. Secrets Management

- All secrets stored in `.env` (never committed).
- **`security/secrets/generate-secrets.sh`** – generates strong random secrets for all components (JWT, DB, MinIO, Redis, etc.).
- **`security/secrets/rotate-secrets.sh`** – automated rotation per service (e.g., PostgreSQL password rotation with minimal downtime).

---

## 8. Artemis Plugin Runtime Security (Zero‑Trust)

Artemis is PixelStack’s **plugin runtime** that executes third‑party code directly in the user’s browser **without rebuilding** the host application. Security is critical; the architecture is Zero‑Trust:

### 8.1 Plugin Integrity
- Every plugin has a **SHA‑256 hash** stored in its manifest.
- **BFF (Next.js server)** verifies the hash against an allowlist before serving any plugin code.  
  Invalid hash → `403 Forbidden`.

### 8.2 Capability Declaration
- `plugin.json` contains a `permissions` field defining allowed API endpoints and browser features:
  ```json
  {
    "permissions": {
      "network": ["api.pixelstack.cloud"],
      "storage": ["localStorage"]
    }
  }
  ```
- BFF compares this list with the tenant’s **policy** set by the admin. Violations → `403`.

### 8.3 Session Token (JWT)
- After validation, BFF issues a **short‑lived JWT** (5 minutes) containing:
  - Plugin ID
  - Plugin hash
  - Approved permissions
- The token is sent to the browser along with the plugin code.

### 8.4 Runtime API Guards
In the browser, `ArtemisRuntimeGuard` activates **before** the plugin runs:
- Wraps `fetch` / `XMLHttpRequest` in a **Proxy** that only permits requests to allowed domains.
- Virtualizes `localStorage` / `sessionStorage` (prefix‑based or isolated).
- Overrides `document.cookie` to block unauthorized cookie access.
- The plugin remains **unaware** of these restrictions.

### 8.5 Content Security Policy (CSP)
- BFF emits `Content-Security-Policy` headers with **nonce** values.
- Even if `new Function` requires `unsafe-eval`, it is limited to the nonce, preventing execution of any other injected script.
- All inline scripts not carrying the valid nonce are blocked by the browser.

### 8.6 Audit Logging
- Failed integrity checks or unauthorized API calls are **logged server‑side**.
- Any blocked attempt by the runtime guard in the browser generates a security event sent back to the server.

**Result:** Plugins run in a heavily sandboxed environment without `iframe`, with no performance penalty, and are fully compatible with the npm ecosystem.

---

## 9. Intrusion Detection & Prevention (Designed, Awaiting Deployment)

### Coraza WAF
- Web Application Firewall implemented as a **Traefik plugin** (middleware).
- Uses **OWASP Core Rule Set** to block SQLi, XSS, command injection, etc.
- Configuration file (`traefik-waf-plugin.yml`) exists; activation pending a production server.

### CrowdSec
- Behavior‑based IDS/IPS that analyzes Traefik access logs.
- Automatically blocks malicious IPs via a **Traefik bouncer**.
- Leverages global threat intelligence (community‑powered).
- `crowdsec-docker-compose.yml` ready; not yet deployed in the demo environment.

---

## 10. Kubernetes Readiness

- Kubernetes manifests (Deployments, Services, ConfigMaps) are prepared under `k8s/`.
- Full Helm chart not yet created; local hardware insufficient for testing.
- The architecture is container‑native and can be migrated to Kubernetes with minimal changes.

---

## 11. Security Audit (2026-06-23)

A comprehensive security audit was conducted on the Custom API authentication and authorization layer.

**Full report:** [`docs/security-audit-report.md`](docs/security-audit-report.md)

### Summary

| Severity | Count | Status |
|----------|-------|--------|
| CRITICAL | 4 | Open — Remediation planned |
| HIGH | 2 | Open — Remediation planned |
| MEDIUM | 2 | Open — Remediation planned |
| LOW | 2 | Open — Remediation planned |
| **Passed Tests** | **13** | **All passing** |

### Critical Findings
- **C1:** Hardcoded superuser password bypass (`config/index.ts`)
- **C2:** Refresh token cookie missing `Secure` flag
- **C3:** Registration activates accounts without email verification
- **C4:** Race condition on concurrent registration (no mutex)

### High Findings
- **H1:** Timing attack enables email enumeration via login
- **H2:** Superuser token `userId: "superuser"` causes DB query failure

### Passed Tests
SQL Injection, NoSQL Injection, JWT alg:none, XSS, Path Traversal, CORS, Security Headers, Rate Limiting, GraphQL Access Control, HTTP Method Tampering, Brute Force Protection — all **passing**.

---

## 12. Current Status

| Component | Status |
|-----------|--------|
| HTTPS & TLS | ✅ Active (self‑signed) |
| Authelia SSO + 2FA | ✅ Active |
| Network Segmentation | ⚙️ Configured (ready to deploy) |
| Container Hardening (cap, seccomp, AppArmor) | ⚙️ Profiles ready |
| WAF (Coraza) | 🧪 Designed (not deployed) |
| CrowdSec IDS | 🧪 Config ready (not deployed) |
| PostgreSQL Replication + SCRAM‑SHA‑256 | ✅ Active |
| Redis Sentinel with password | ✅ Active |
| Secrets Generation & Rotation | ✅ Scripts ready |
| Artemis Plugin Runtime Security | ✅ Active |
| Production Firewall & Kernel Hardening | ⏳ Pending server |

---

## 13. Future Security Roadmap

- **mTLS** between internal services (e.g., custom‑api → postgres, custom‑api → redis).
- **DDoS mitigation** via CDN (Cloudflare) or dedicated service.
- **Kubernetes Service Mesh** (Linkerd or Istio) with mutual TLS.
- **Hardware Security Module** (HSM) integration for signing keys in enterprise deployments.
- **Continuous compliance scanning** (CIS benchmarks) automated in CI/CD.

---

*Last updated: 2026-06-23  
Built with perseverance and zero budget by Matin Sanei.*
