# PixelStack Enterprise (Artemify Platform)

> **PROPRIETARY SOFTWARE — ALL RIGHTS RESERVED.** Copyright © 2025–2026 Matin Sanei. Public visibility is for CI/CD only. No license is granted to use, copy, modify, host, deploy, or train AI/ML models on this codebase. See [LICENSE](LICENSE).

A unified, proprietary (All Rights Reserved), multi-tenant **Social Commerce, Real-Time Chat & Dynamic Storefront** monorepo — powered by **Rust** microservices (`saleor-rust`, `social-rust`, `ar-cms`), a **Node.js/TypeScript** BFF (`platform/apps/api`), **Next.js / React** web apps, and a **4.5 MB Native Kotlin / Jetpack Compose** Android client.

## Mobile App Showcase (4.5 MB Release APK)

<p align="center">
  <img src="assets/screenshots/storefront-cms.jpg" width="260" alt="Storefront & In-App CMS Studio" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/product-detail.jpg" width="260" alt="Product Detail & Instant Checkout" />
  &nbsp;&nbsp;
  <img src="assets/screenshots/messages-watch-together.jpg" width="260" alt="Real-Time Chat & Watch Together" />
</p>

<p align="center">
  <sub>Storefront &amp; In-App CMS Studio • Product Detail &amp; Instant Checkout • Real-Time Chat &amp; Watch Together</sub>
</p>

## Engineering Velocity

![PixelStack Daily Commit Activity](assets/commit-activity.svg)

---

## Monorepo Layout

| Path | Stack | Purpose |
|---|---|---|
| [`platform/apps/android`](platform/apps/android) | Kotlin, Jetpack Compose, R8 | Native Android app (~4.5 MB release APK) with social feed, real-time chat, storefront & in-app CMS studio |
| [`saleor-rust`](saleor-rust) | Rust (Tokio, async-graphql) | High-performance GraphQL commerce engine & multi-vendor marketplace |
| [`platform/apps/cms`](platform/apps/cms) | Rust (Axum), TypeScript | **AR-CMS** — runtime schema-driven headless CMS (Rust replacement for Strapi) |
| [`platform/apps/api`](platform/apps/api) | Node.js / TypeScript + `social-rust` (gRPC/WS) | Platform BFF, payments, realtime chat/presence, and social feed engine |
| [`platform/apps/web`](platform/apps/web) | Next.js / React | Web storefront |
| [`platform/apps/admin-vip`](platform/apps/admin-vip) | React / Vite | Multi-tenant admin dashboard |
| [`k8s`](k8s) | Kubernetes, Kind | Production manifests & 3-node Kind cluster simulation |
| [`docker-compose.yml`](docker-compose.yml) | Docker Compose | Full containerized stack |

---

## Key Capabilities

- **4.5 MB Native Android App**: Built with Jetpack Compose + R8 minification (`isMinifyEnabled = true`, `isShrinkResources = true`) — includes social feed, reels, real-time chat, storefront viewer, and a live CMS block studio.
- **Rust Commerce & CMS Core**: `saleor-rust` handles GraphQL catalog, carts, orders, and vendor layouts; `ar-cms` enables runtime schema updates without recompiling the backend; `social-rust` powers gRPC feed & WebSocket/WebTransport realtime messaging.
- **Unified CI/CD & K8s Simulation**: Path-filtered GitHub Actions workflows test Rust crates, TypeScript services, Android APK builds, Docker Compose config, and spin up a 3-node **Kind** Kubernetes cluster to validate manifests on every push.

---

## Quick Start

### 1. Validate Docker Compose
```bash
docker compose -f docker-compose.yml config --quiet
```

### 2. Run `saleor-rust` Contract Tests
```bash
cd saleor-rust
cargo test -p saleor-rustify-graphql --test contract_marketplace_gql --test schema_sdl
```

### 3. Build Android Release APK (~4.5 MB)
```bash
cd platform/apps/android
gradle :app:assembleRelease --no-daemon
```

### 4. Simulate Multi-Node Kubernetes Locally
```bash
kind create cluster --name pixelstack-sim --config k8s/kind-cluster.yaml
kubectl apply -f k8s/00-namespace.yaml -f k8s/01-secrets.yaml -f k8s/02-configmap.yaml
```

---

## Security & Configuration

- **Zero committed secrets**: All `.pem` keys, OAuth client secrets, keystores, and `.env` files are excluded from version control. Replace `CHANGE_ME_*` placeholders in [`k8s/01-secrets.yaml`](k8s/01-secrets.yaml) and environment variables before deploying.
- **Strict GraphQL Auth**: `saleor-rust` requires verified JWT Bearer tokens for authenticated marketplace mutations (opt-in local bypass only via `ALLOW_UNAUTHENTICATED_DEV=true`).

---

## License

**Proprietary — All Rights Reserved.** Copyright © 2025–2026 Matin Sanei. No license is granted to use, copy, modify, host, deploy, redistribute, or train AI/ML models on this software. See [LICENSE](LICENSE) and [LICENSE.md](LICENSE.md).
