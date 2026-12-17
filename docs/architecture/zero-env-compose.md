# Zero-Env Compose Bootstrapping Architecture

> Document Purpose: Explain the zero-environment-variable bootstrap architecture, secret sanitization, and fallback-free container initialization in PixelStack Enterprise.  
> Status: Fully Operational (Implemented in Commits `5fbe2c1c`, `c7b68dbd`, `1f33791c`, `3e5cdc7b`).

---

## 1. Architectural Motivation

Previously, running or bootstrapping the Docker Compose stack required an extensive `.env` file with over 200 configuration keys and fragile inter-service secrets. This created several operational liabilities:
- **Secret Leakage:** Committing or distributing sample `.env` files exposed static keys, development tokens, and database passwords.
- **Boot Fragility:** Missing environment variables triggered fatal Docker Compose interpolation errors before containers could start.
- **Multi-Tenant Inflexibility:** Hardcoded static environment keys conflicted with Artemify's dynamic per-tenant secret isolation.

---

## 2. Zero-Env Design Principles

### 2.1 Default Dynamic Interpolation
Docker Compose uses bash-style parameter expansion with resilient internal defaults:
```yaml
environment:
  NODE_ENV: ${NODE_ENV:-production}
  DOMAIN_NAME: ${DOMAIN_NAME:-artemify.cloud}
  PORT: ${PORT:-3000}
```
If no `.env` file exists on the host, `docker compose up` starts with secure, container-local defaults without throwing interpolation errors, except for the shared RabbitMQ password. `scripts/stoat-init.sh` generates `STOAT_RABBIT_PASS` into `.env` (mode 0600) when it is missing; run it once before the first `docker compose up -d` (see section 4). The variable is required and has no static fallback.

### 2.2 Elimination of Static Fallback Secrets
Commit `c7b68dbd` purged hardcoded fallback secret strings (such as static JWT signing keys or admin passwords) from `docker-compose.yml`:
- Critical services generate ephemeral credentials or negotiate secrets during the initialization phase.
- Inter-service communication inside the Docker network (`pixelstack-network`) relies on secure internal bridge networking and mutual authentication.

### 2.3 Elimination of Fatal Compose Checks
Fatal bash assertions requiring an existing `.env` file were eliminated. Containers that require specialized runtime configuration fetch secrets dynamically via DB discovery or internal handshakes. The one retained nonempty check is `STOAT_RABBIT_PASS` for RabbitMQ; `scripts/stoat-init.sh` provisions it into `.env` automatically before Compose runs.

---

## 3. Ephemeral Handshakes and Database Discovery

For services requiring shared credentials (such as Custom API BFF and Saleor-Rust, or Custom API and Social-Rust):
1. **Dynamic Saleor Handshake:** `scripts/generate-saleor-token.mjs` probes the database or ephemeral key storage, issues an authorized service token, and mounts it into the runtime context without exposing secrets in compose YAML.
2. **gRPC Shared Token:** Social-Rust and Custom API communicate over internal gRPC using tokens negotiated via runtime environment parameters.
3. **Internal Network Boundary:** Edge proxy (Traefik) exposes only ports 80 and 443. All internal services (`postgres`, `redis`, `saleor-db`, `social-rust`, `custom-api`) communicate across the internal Docker bridge network without public exposure.

---

## 4. Operational Commands

```bash
# Provision the shared RabbitMQ secret into .env if missing (idempotent,
# mode 0600), then boot the entire stack without manual .env edits
./scripts/stoat-init.sh
docker compose up -d

# Verify container health across zero-env bootstrap
docker compose ps

# Inspect logs of services utilizing dynamic discovery
docker compose logs custom-api
docker compose logs saleor-rust
```
