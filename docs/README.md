# PixelStack Enterprise & Artemify Documentation Hub

Welcome to the unified technical documentation repository for PixelStack Enterprise and the Artemify Platform (`artemify.cloud`). This directory contains the active architectural specifications, operational runbooks, security guides, and commerce documentation for the platform.

---

## Documentation Directory

### 1. Architecture & Core Systems
- [System Architecture Overview](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/overview.md) - Platform topology, ingress routing, microservices directory, and data flows.
- [Artemify Multi-Tenancy Architecture](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/multi-tenancy.md) - Tenant cryptographic isolation, dynamic subdomain routing, and automated hub provisioning.
- [Zero-Env Compose Bootstrapping](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/zero-env-compose.md) - Fallback-free container initialization, secret sanitization, and runtime defaults.
- [Saleor-Rust Commerce Core](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/saleor-rust-commerce.md) - Compiled commerce engine, dynamic token handshake, and GraphQL integration.
- [Social-Rust Core CMS](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/social-rust-cms.md) - Native Rust content engine, gRPC service authentication, feeds, and moderation.
- [Artemis Server-Driven UI & Sandboxing](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/artemis-sdui.md) - SDUI component registry, WebAssembly sandbox, and deprecation of browser eval.
- [Realtime Protocol & CinemaSync](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/architecture/realtime-protocol.md) - WebSocket event pipelines, high-precision CinemaSync video timestamps, and TURN routing.

### 2. E-Commerce & Payments
- [Cart Architecture & Database Locking](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/ecommerce/cart-system.md) - PostgreSQL JSONB cart design, `FOR UPDATE` transaction locks, and guest merges.
- [Payment Gateway & Reconciliation](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/ecommerce/payment-system.md) - ZarinPal integration, Cash on Delivery (COD), and 5-minute automated reconciliation cron.
- [Payment Failure Troubleshooting Runbook](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/ecommerce/payment-failure-runbook.md) - Diagnostic procedures and recovery steps for payment anomalies.
- [Enamad Legal Verification Guide](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/ecommerce/enamad-verification.md) - Legal merchant verification methods, Next.js proxy rewrite rules, and token management.

### 3. Security & Hardening
- [Server Hardening & Port Security](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/security/server-security.md) - Edge ingress restrictions, Traefik edge routing, UFW configuration, and log hygiene.
- [JWT Secret Rotation Runbook](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/security/jwt-secret-rotation-runbook.md) - Zero-downtime dual-secret rotation procedure for authentication tokens.
- [Rust Backend Security Hardening](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/security/rust-security-hardening.md) - Security audit and remediation across backend services (gRPC auth, DM encryption, token revocation).
- [Payment Security & Concurrency Audit](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/security/payment-security-audit.md) - Concurrency locks, idempotency guards, and TOCTOU callback protections.

### 4. Operations & DevOps
- [Multi-Tenant Operations Runbook](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/operations/tenant-ops-runbook.md) - Shop provisioning, quota enforcement, secret rotation, and merchant lifecycle management.
- [Backup & Disaster Recovery Guide](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/operations/backup-and-restore.md) - Full infrastructure backup procedures, MinIO snapshots, and PostgreSQL restore steps.
- [SSL/TLS & Domain Setup Guide](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/operations/ssl-setup-guide.md) - Traefik wildcard certificates, Cloudflare DNS, and SNI routing.
- [Platform Upgrade Guide](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/operations/upgrade-guide.md) - Zero-breaking platform upgrade procedures and database migration rules.

### 5. Load Testing & Benchmarks
Located in [`docs/load-tests/`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/docs/load-tests):
- `01-login-rate-limit.sh` - Validates rate limiting on authentication and OTP endpoints.
- `02-checkout-idempotency.sh` - Verifies duplicate order prevention under concurrent checkout submissions.
- `03-product-performance.sh` - Benchmarks product discovery and catalog read performance.
- `04-cart-performance.sh` - Tests concurrency row locks on cart mutations.
- `05-callback-idempotency.sh` - Simulates concurrent gateway callback replays.
- `06-multitenant-isolation.sh` - Audits cross-tenant data isolation and cryptographic partitioning.

---

## Historical Archive

Decommissioned systems, legacy Strapi notes, early monolith proposals, and historical migration records are organized in the [`archive/`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/archive) directory. Refer to [`archive/README.md`](file:///home/matin/Desktop/dev/PixelStack-Enterprise/archive/README.md) for details.
