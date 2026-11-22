# PixelStack Operational Scripts

This directory contains operational scripts, deployment automation, and maintenance utilities for PixelStack Enterprise and the Artemify Platform.

---

## Script Directory

### 1. Platform Operations & Health
- `status.sh` - Checks real-time container health, PostgreSQL connectivity, Redis latency, and exposes quick access endpoints.
- `ops.sh` - Docker Compose operational helper for container inspection and execution.
- `auto-resources.sh` - Dynamically inspects host CPU and RAM to calculate container resource allocations.

### 2. Database & Migrations
- `generate-saleor-token.mjs` - Probes database state, performs zero-config authentication handshake with Saleor-Rust, and issues/rotates App tokens.
- `run-migrations.sh` - Executes Drizzle ORM convergent database migrations inside the `custom-api` container.
- `failover-promote.sh` - Automates PostgreSQL read replica promotion during primary database failover.

### 3. Backup & Disaster Recovery
- `backup-cron-wrapper.sh` - Scheduled cron task wrapper for custom-format PostgreSQL dumps and MinIO snapshots.
- `restore-from-backup.sh` - Restores PostgreSQL databases and MinIO object storage from archived backups.
- `clean_backup.py` - Sanitizes backup volumes and rotates historical snapshots based on retention policies.

### 4. Container & Docker Maintenance
- `deploy-from-ghcr.sh` - Pulls pre-built production images from GitHub Container Registry and performs zero-downtime container replacement.
- `docker-cleanup.sh` - Prunes dangling Docker images, build caches, and unused volumes safely.
- `cleanup-orphans.sh` - Removes orphaned Docker networks and stale anonymous volumes.
- `time-sync.sh` - Verifies and synchronizes system clock timestamps across containers.

---

## Canonical CLI Interface

For day-to-day operations, use the canonical `./pixelstack` CLI in the repository root:

```bash
# Start the full stack
./pixelstack start

# Check service status
./pixelstack status

# Tail service logs
./pixelstack logs custom-api
```
