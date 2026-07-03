# Saleor & Strapi Upgrade Guide

> **Important:** Always backup your databases before any upgrade.

---

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Upgrading Saleor](#upgrading-saleor)
3. [Upgrading Strapi](#upgrading-strapi)
4. [Materialized Views](#materialized-views)
5. [Common Issues](#common-issues)
6. [Recovery](#recovery)

---

## Prerequisites

```bash
# 1. Backup Saleor database
docker exec -i pixelstack_saleor_db pg_dump -U saleor -d saleor --format=custom --compress=9 | gzip > backup_saleor_$(date +%Y%m%d_%H%M%S).sql.gz

# 2. Backup Strapi database
docker exec -i pixelstack_postgres_primary pg_dump -U pixelstack -d strapi_core_db --format=custom --compress=9 | gzip > backup_strapi_$(date +%Y%m%d_%H%M%S).sql.gz

# 3. Check current status
./pixelstack status
./pixelstack doctor
```

---

## Upgrading Saleor

### Current Version

| Component | Version |
|-----------|---------|
| Saleor Core | 3.22.5 |
| Saleor Dashboard | 3.22 |
| Python | 3.12 |
| PostgreSQL | 16 |

### Upgrade Steps

#### 1. Update Saleor Code

```bash
cd saleor-core

# If using a personal fork
git fetch upstream
git merge upstream/main

# Or if using saleor/saleor directly
git pull origin main
```

#### 2. Update Version in `pyproject.toml`

```toml
# saleor-core/pyproject.toml
[project]
version = "3.23.0"  # Set new version here
```

#### 3. Update Docker Image

```bash
# saleor-platform/docker-compose.yml
image: ghcr.io/saleor/saleor:3.23.0
```

#### 4. Rebuild and Restart

```bash
# Rebuild Saleor image
./pixelstack up --build saleor-api saleor-worker

# Or if you only want to run migrations
./pixelstack compose run --rm saleor-api python3 manage.py migrate
```

#### 5. Verify Migrations

```bash
# Check migration status
./pixelstack compose exec saleor-api python3 manage.py showmigrations

# Run remaining migrations (if not auto-executed)
./pixelstack compose exec saleor-api python3 manage.py migrate
```

### Important Notes About Saleor Migrations

**1. Migrations run automatically**

When the `saleor-api` container starts, this command executes:
```bash
python manage.py migrate && python manage.py populatedb --createsuperuser ...
```

So migrations run without manual intervention.

**2. Materialized views get reset**

The project has two custom materialized views created by the `init.ts` script:
- `product_details_view`
- `products_search_view`

> ⚠️ These views are NOT created by Saleor - they are created by your project.

When Saleor is upgraded:
- ✅ Saleor's own migrations run
- ⚠️ Table structure might change
- ⚠️ Materialized views might break

**Solution:**
```bash
# 1. Drop views before upgrade (optional but recommended)
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "DROP MATERIALIZED VIEW IF EXISTS product_details_view;"
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "DROP MATERIALIZED VIEW IF EXISTS products_search_view;"

# 2. Recreate views after upgrade
cd platform/apps/api
pnpm db:init
```

**3. Check view health**
```bash
# Check if views exist
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "SELECT matviewname FROM pg_matviews;"

# Manual refresh
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "REFRESH MATERIALIZED VIEW CONCURRENTLY product_details_view;"
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view;"
```

---

## Upgrading Strapi

### Current Version

| Component | Version |
|-----------|---------|
| Strapi | 5.49.0 |
| Node.js | 22 |
| PostgreSQL | 16 |

### Upgrade Steps

#### 1. Update Versions in `package.json`

```bash
cd cms-enterprise

# Update all Strapi packages
pnpm update @strapi/strapi@latest @strapi/plugin-cloud@latest @strapi/plugin-users-permissions@latest @strapi/provider-upload-aws-s3@latest
```

Or manually edit `cms-enterprise/package.json`:
```json
{
  "dependencies": {
    "@strapi/strapi": "5.50.0",
    "@strapi/plugin-cloud": "5.50.0",
    "@strapi/plugin-users-permissions": "5.50.0",
    "@strapi/provider-upload-aws-s3": "5.50.0"
  }
}
```

#### 2. Rebuild and Restart

```bash
# Rebuild Strapi image
./pixelstack up --build strapi-enterprise

# Or simple restart (if image doesn't need rebuild)
./pixelstack down strapi-enterprise
./pixelstack up strapi-enterprise
```

#### 3. Verify Migrations

```bash
# Strapi runs migrations automatically
# But you can check logs
./pixelstack logs strapi-enterprise | grep -i migration
```

### Important Notes About Strapi Migrations

**1. Migrations run automatically**

When the Strapi container starts, migrations run automatically.

**2. Content-Type Structure**

Content-Type structures are defined in these files:
```
cms-enterprise/src/api/
├── category/
│   └── content-types/category/schema.json
├── product/
│   └── content-types/product/schema.json
└── ...
```

> ⚠️ If you change these file structures, Strapi will automatically create the necessary migrations.

**3. Check Strapi Status**
```bash
# Check logs
./pixelstack logs strapi-enterprise --tail 50

# Health check
curl -f http://localhost:1337/ || echo "Strapi is not healthy"
```

---

## Materialized Views

### Current State

The project has two custom materialized views on the Saleor database:

| View | Purpose |
|------|---------|
| `product_details_view` | Full product info (price, stock, variants) |
| `products_search_view` | Product search with full-text support |

### Where Do These Come From?

These views are NOT created by Saleor. They are created by the project's init script:

```
platform/apps/api/src/db/init-scripts/create-views.sql
```

### Why Are They Important?

The views join to these tables:
```sql
product_product
product_productchannellisting
product_category
product_productvariant
product_productvariantchannellisting
warehouse_stock
product_productmedia
attribute_assignedproductvalue
attribute_attributevalue
attribute_attribute
channel_channel
```

**If Saleor renames, drops, or modifies columns in any of these tables, the views will break.**

### How to Manage Views

#### Initial Creation
```bash
cd platform/apps/api
pnpm db:init
```

#### Refresh Views (After Data Changes)
```bash
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "REFRESH MATERIALIZED VIEW CONCURRENTLY product_details_view;"
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "REFRESH MATERIALIZED VIEW CONCURRENTLY products_search_view;"
```

#### Check View Existence
```bash
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "SELECT matviewname FROM pg_matviews;"
```

#### Drop Views (Before Major Saleor Upgrade)
```bash
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "DROP MATERIALIZED VIEW IF EXISTS product_details_view;"
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "DROP MATERIALIZED VIEW IF EXISTS products_search_view;"
```

### Automatic View Refresh

The `init.ts` script runs on every service startup and refreshes the views. Also, the webhook route in `webhook.routes.js` refreshes views after data changes.

---

## Common Issues

### 1. Saleor Migration Error

**Cause:** Incompatibility between new version and current database

**Solution:**
```bash
# Check executed migrations
./pixelstack compose exec saleor-api python3 manage.py showmigrations

# Run migrations manually
./pixelstack compose exec saleor-api python3 manage.py migrate

# If problem persists, run specific migration
./pixelstack compose exec saleor-api python3 manage.py migrate <app_name> <migration_number>
```

### 2. Materialized View Corruption

**Cause:** Table structure changes in Saleor

**Solution:**
```bash
# 1. Drop views
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "DROP MATERIALIZED VIEW IF EXISTS product_details_view;"
docker exec -i pixelstack_saleor_db psql -U saleor -d saleor -c "DROP MATERIALIZED VIEW IF EXISTS products_search_view;"

# 2. Recreate views
cd platform/apps/api
pnpm db:init
```

### 3. Strapi Error After Upgrade

**Cause:** Plugin incompatibility or API changes

**Solution:**
```bash
# Check logs
./pixelstack logs strapi-enterprise --tail 100

# Full rebuild
./pixelstack down strapi-enterprise
./pixelstack up --build strapi-enterprise
```

### 4. Database Connection Error

**Cause:** Port or config changes

**Solution:**
```bash
# Check database status
./pixelstack status postgres-primary

# Test connection
docker exec -i pixelstack_postgres_primary pg_isready -U pixelstack
```

---

## Recovery

### Restore from Saleor Backup

```bash
# 1. Stop services
./pixelstack down saleor-api saleor-worker

# 2. Restore database
gunzip -c backup_saleor_YYYYMMDD_HHMMSS.sql.gz | \
  docker exec -i pixelstack_saleor_db pg_restore -U saleor -d saleor --no-privileges --no-owner

# 3. Restart
./pixelstack up saleor-api saleor-worker
```

### Restore from Strapi Backup

```bash
# 1. Stop service
./pixelstack down strapi-enterprise

# 2. Restore database
gunzip -c backup_strapi_YYYYMMDD_HHMMSS.sql.gz | \
  docker exec -i pixelstack_postgres_primary pg_restore -U pixelstack -d strapi_core_db --no-privileges --no-owner

# 3. Restart
./pixelstack up strapi-enterprise
```

### Complete Database Reset (⚠️ DANGEROUS - All data will be lost)

```bash
# Only in development environment
./pixelstack down
./pixelstack compose down --volumes saleor-db
./pixelstack up
```

---

## Upgrade Checklist

### Before Upgrade
- [ ] Backup Saleor database
- [ ] Backup Strapi database
- [ ] Check service status (`./pixelstack status`)
- [ ] Check error logs (`./pixelstack logs --tail 50`)

### During Upgrade
- [ ] Update code/version
- [ ] Rebuild Docker images
- [ ] Verify migrations executed

### After Upgrade
- [ ] Check service status
- [ ] Test API endpoints
- [ ] Check materialized views (if Saleor was upgraded)
- [ ] Test end-to-end functionality

---

## Quick Summary

| Service | Migrations | Main Risk |
|---------|------------|-----------|
| **Saleor** | Auto-executed | Materialized views may break |
| **Strapi** | Auto-executed | Content-Types may be incompatible |

**Golden Rule:** Always backup before upgrade, always test after upgrade.

---

## Resources

- [Saleor Documentation](https://docs.saleor.io/docs/3.x/)
- [Strapi Documentation](https://docs.strapi.io/)
- [Django Migrations](https://docs.djangoproject.com/en/5.0/topics/migrations/)
- [Project README](../README.md)
