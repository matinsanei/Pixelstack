# Kubernetes (`k8s/`) Audit & Modernization Guide

This document summarizes the drift between `k8s/` (mostly authored in Feb 2026) and the current `docker-compose.yml` stack, plus a step-by-step migration and CI testing plan.

## 1. Key Findings

1. **Local-only image tags (`0eae6097`)**
   - `k8s/12-infrastructure.yaml`, `k8s/13-backend-apps.yaml`, `k8s/14-frontend-apps.yaml`, and `k8s/14-database-init-jobs.yaml` reference local-only tags (`pixelstack-custom-api:latest`, `pixelstack/saleor-api:latest`, `pixelstack-strapi-enterprise:latest`, etc.) with `imagePullPolicy: IfNotPresent`.
   - Remote clusters and CI runners (`kind` / `k3s`) cannot pull these unless switched to `ghcr.io/<owner>/<repo>/...` or loaded explicitly.

2. **Service Drift vs `docker-compose.yml`**
   - `k8s/13-backend-apps.yaml` still deploys `strapi-enterprise` (`1337`), whereas the active stack uses `artemis-api`, `social-rust`, and `ar-cms`.
   - Missing workloads in `k8s/`: `saleor-rust`, `social-rust`, `realtime`, `hub`, `stoat-api`, `stoat-events`, `lldap`, and the Next.js `web-frontend`.
   - `STRAPI_SCHEMAS_DIR=/app/strapi-components` is already present in the custom API deployment and matches Compose; no change is needed.

3. **Service Discovery & Port Mismatches**
   - `saleor-worker` in `k8s/13-backend-apps.yaml` waits on `redis-master:6379` in `initContainers` while `REDIS_URL` / `CELERY_BROKER_URL` point to `saleor-redis:6379/1`.
   - Note: `artemis-frontend` uses the `artemis-api` **Service** port 5000, which correctly forwards to container port 3100 (`k8s/20-services.yaml`). This is intentional and must not be "fixed" to 3100.

4. **Tracked Secrets & Backup Bloat**
   - `k8s/01-secrets.yaml`, `k8s/.deploy-temp/`, `k8s/.deploy-local-temp/`, `k8s/cluster-backup-20260210-204204.yaml`, and `k8s/cluster-restore-cleaned.yaml` reside inside `k8s/` and break recursive `kubectl apply -f k8s/`.

## 2. Testing Kubernetes in GitHub Actions (Without a Live Cluster)

The active workflow lives at `.github/workflows/k8s-ci-test.yml` (runs on PRs and pushes touching `k8s/`):

1. **`kubeconform`** validates every deployable YAML under `k8s/` (CRD schemas are skipped via `-ignore-missing-schemas`).
2. **`kind` (Kubernetes in Docker)** boots a single-node cluster, installs the Traefik CRDs, injects ephemeral test secrets (including `saleor-rsa-key`), starts PostgreSQL and Redis, and waits for both StatefulSets to become Ready. Application manifests that reference local-only image tags are validated with `kubectl apply --dry-run=server` instead of being started.
