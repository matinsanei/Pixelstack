# Kubernetes (`k8s/`) Audit & Modernization Guide

This document summarizes the drift between `k8s/` (mostly authored in Feb 2026) and the current `docker-compose.yml` stack, plus a step-by-step migration and CI testing plan.

## 1. Key Findings

1. **Local-only image tags (`0eae6097`)**
   - `k8s/12-infrastructure.yaml`, `k8s/13-backend-apps.yaml`, `k8s/14-frontend-apps.yaml`, and `k8s/14-database-init-jobs.yaml` reference local-only tags (`pixelstack-custom-api:latest`, `pixelstack/saleor-api:latest`, `pixelstack-strapi-enterprise:latest`, etc.) with `imagePullPolicy: IfNotPresent`.
   - Remote clusters and CI runners (`kind` / `k3s`) cannot pull these unless switched to `ghcr.io/<owner>/<repo>/...` or loaded explicitly.

2. **Service Drift vs `docker-compose.yml`**
   - `k8s/13-backend-apps.yaml` still deploys `strapi-enterprise` (`1337`), whereas the active stack uses `artemis-api`, `social-rust`, and `ar-cms`.
   - Missing workloads in `k8s/`: `saleor-rust`, `social-rust`, `realtime`, `hub`, `stoat-api`, `stoat-events`, `lldap`, and Astro `storefront`.
   - `docker-compose.yml` was updated in `b00a707d` to use `STRAPI_SCHEMAS_DIR=/app/strapi-components`, while `k8s/13-backend-apps.yaml` was not updated.

3. **Service Discovery & Port Mismatches**
   - `saleor-worker` in `k8s/13-backend-apps.yaml` waits on `redis-master:6379` in `initContainers` while `REDIS_URL` / `CELERY_BROKER_URL` point to `saleor-redis:6379/1`.
   - `artemis-frontend` in `k8s/14-frontend-apps.yaml` waits on `artemis-api:5000` while `k8s/20-services.yaml` maps `5000 -> targetPort: 3100`.

4. **Tracked Secrets & Backup Bloat**
   - `k8s/01-secrets.yaml`, `k8s/.deploy-temp/`, `k8s/.deploy-local-temp/`, `k8s/cluster-backup-20260210-204204.yaml`, and `k8s/cluster-restore-cleaned.yaml` reside inside `k8s/` and break recursive `kubectl apply -f k8s/`.

## 2. Testing Kubernetes in GitHub Actions (Without a Live Cluster)

Yes — you can validate and test `k8s/` directly inside GitHub Actions using:
1. **`kubeconform`** (fast schema + CRD validation on every PR).
2. **`kind` (Kubernetes in Docker)** on `ubuntu-latest` to boot a real single-node Kubernetes cluster in CI, inject ephemeral test secrets, apply core manifests (`00-namespace.yaml`, `02-configmap.yaml`, `10-postgres.yaml`, `11-redis.yaml`), and verify pods become `Ready`.

Copy `templates/github-actions/k8s-ci-test.yml` to `.github/workflows/k8s-ci-test.yml` to enable this pipeline.
