# 🔓 Artemis API - Frictionless Development Mode

## Overview

Artemis API features a **fully autonomous development environment** that removes friction from local development. The server starts and functions even when external dependencies (PostgreSQL, Redis) are unavailable, with automatic fallback mechanisms.

## 🚀 Quick Start

### Option 1: With Docker Dependencies (Optimal)

```bash
# Start containers (in root directory)
docker-compose up -d postgres redis

# Auto-detect Docker network and generate .env.development
cd cms-middleware/apps/artemis-api
pnpm bootstrap

# Start development server
pnpm dev
```

### Option 2: Zero Dependencies (Autonomous)

```bash
# Just start the server - fallbacks activate automatically
cd cms-middleware/apps/artemis-api
pnpm dev
```

**That's it!** The server will:
- Use SQLite database (`./artemis_dev.db`)
- Use in-memory cache (Map)
- Bypass authentication
- Work completely offline

---

## 🎯 Core Features

### 1. Dynamic Database Connectivity

**Smart Connection Resolution:**
```typescript
// Tries in order:
1. PostgreSQL with Docker IP detection (172.17.x.x, host.docker.internal)
2. PostgreSQL on localhost:5432
3. Auto-fallback to SQLite (./artemis_dev.db)
```

**Visual Feedback:**
```
🔌 Using PostgreSQL (172.17.0.2:5432)
✅ Database connected
```
Or:
```
⚠️  PostgreSQL unavailable, using SQLite fallback
📦 Database: ./artemis_dev.db
```

**Database Introspection:**
```bash
curl http://localhost:3100/api/dev/system-info | jq '.database'
# {
#   "mode": "sqlite",
#   "database": "./artemis_dev.db"
# }
```

### 2. Redis Mock Service

**Automatic Fallback:**
```typescript
// Cache service tries:
1. Connect to Redis (REDIS_HOST:REDIS_PORT)
2. On failure → in-memory Map with TTL support
```

**Visual Feedback:**
```
📦 Using IN-MEMORY cache (Redis unavailable)
⚠️  Cache is volatile - data lost on restart
```

**Mock Cache Features:**
- TTL support with auto-cleanup (60s intervals)
- Pattern deletion with regex matching
- Health checks and statistics
- Thread-safe Map operations

**Cache Introspection:**
```bash
curl http://localhost:3100/api/dev/system-info | jq '.cache'
# {
#   "type": "mock",
#   "entries": 3,
#   "uptime": "1m 23s"
# }
```

### 3. DEV_MODE Authentication Bypass

**Zero-Friction Testing:**
```bash
# ❌ Production: Requires X-API-Key header
curl -X POST http://localhost:3100/api/codegen/generate \
  -H "X-API-Key: your-key" \
  -d '...'

# ✅ DEV_MODE: No auth needed
curl -X POST http://localhost:3100/api/codegen/generate \
  -d '...'
```

**Activation:**
```env
DEV_MODE=true
# OR
NODE_ENV=development
```

**Security:**
- Only active when `DEV_MODE=true` or `NODE_ENV=development`
- Production deployment requires real authentication
- Visual indicators in response headers:
  ```
  X-Dev-Mode: true
  X-Auth-Bypass: active
  ```

**Mock User Injection:**
```typescript
// DEV_MODE injects:
req.user = {
  id: 'dev-user-123',
  email: 'dev@artemis.local',
  role: 'admin',
  permissions: ['*'] // All permissions granted
}
```

### 4. Bootstrap Script

**Auto-Detection:**
```bash
pnpm bootstrap
```

**What It Does:**
1. Inspects Docker containers (`docker inspect`)
2. Detects PostgreSQL IP (e.g., `172.17.0.2`)
3. Detects Redis IP (e.g., `172.17.0.3`)
4. Generates `.env.development` with optimal values
5. Validates container status

**Sample Output:**
```
🔍 Detecting Docker network configuration...

✅ PostgreSQL container: artemis-postgres (172.17.0.2)
✅ Redis container: artemis-redis (172.17.0.3)

📝 Generated .env.development:

DATABASE_URL=postgresql://artemis_user:artemis_password@172.17.0.2:5432/artemis
REDIS_HOST=172.17.0.2
REDIS_PORT=6379
DEV_MODE=true
NODE_ENV=development
JWT_SECRET=dev-secret-key-change-in-production

🎉 Bootstrap complete! Run 'pnpm dev' to start.
```

### 5. Hot-Swap Generator Testing

**Instant AST Testing:**
```bash
# Test generator with TSX output to console
curl -X POST http://localhost:3100/api/dev/test-generator \
  -H "Content-Type: application/json" \
  -d '{
    "elements": [
      {
        "type": "PixelButton",
        "attributes": {
          "variant": "primary",
          "label": "Click Me"
        }
      }
    ]
  }'
```

**Output (printed to server console):**
```tsx
// ✅ Generated TSX:

import { PixelButton } from '@artemis/components';

export default function ArtemisComponent() {
  return (
    <PixelButton variant="primary">
      Click Me
    </PixelButton>
  );
}
```

**Benefits:**
- Zero database writes
- Instant feedback
- Console output for easy debugging
- No need to query `/api/codegen/generate`

---

## 🛠️ Development Endpoints

### POST /api/dev/test-generator

Quick AST generator testing with console output.

**Request:**
```json
{
  "elements": [
    {
      "type": "PixelCard",
      "attributes": {
        "title": "Test Card",
        "variant": "elevated"
      },
      "children": [
        {
          "type": "PixelButton",
          "attributes": { "variant": "secondary" }
        }
      ]
    }
  ]
}
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "output": "<generated TSX>",
    "components": ["PixelCard", "PixelButton"],
    "metadata": {
      "parseTime": "3ms",
      "generateTime": "1ms"
    }
  }
}
```

### GET /api/dev/registry

List all registered PixelStack components.

**Response:**
```json
{
  "status": "success",
  "data": {
    "components": [
      {
        "name": "PixelButton",
        "category": "interactive",
        "props": ["variant", "size", "disabled"]
      },
      {
        "name": "PixelCard",
        "category": "containers",
        "props": ["variant", "elevation", "padding"]
      }
    ],
    "count": 2
  }
}
```

### GET /api/dev/system-info

Complete system debugging information.

**Response:**
```json
{
  "status": "success",
  "data": {
    "database": {
      "mode": "sqlite",
      "database": "./artemis_dev.db"
    },
    "cache": {
      "type": "mock",
      "entries": 5
    },
    "auth": {
      "devMode": true,
      "bypass": "active"
    },
    "uptime": "2m 45s",
    "memory": {
      "used": "45.2 MB",
      "total": "128 MB"
    }
  }
}
```

### POST /api/dev/cache/clear

Clear all cache entries (Redis or mock).

**Response:**
```json
{
  "status": "success",
  "data": {
    "message": "Cache cleared",
    "entriesCleared": 12
  }
}
```

### POST /api/dev/test-component

Test specific PixelStack component with prop validation.

**Request:**
```json
{
  "component": "PixelButton",
  "props": {
    "variant": "primary",
    "size": "large",
    "disabled": false
  }
}
```

**Response:**
```json
{
  "status": "success",
  "data": {
    "component": "PixelButton",
    "valid": true,
    "generated": "<PixelButton TSX>"
  }
}
```

---

## 🔍 Validation Script

**Smart Validation:**
```bash
pnpm validate
```

**Fallback Detection:**
```
🔍 Validating Environment Variables...

✅ DATABASE_URL is set
✅ REDIS_HOST is set
⚠️  JWT_SECRET missing - using dev default
✅ DEV_MODE enabled - auto-fallback active

🗄️  Validating Database Connection...

⚠️  Using SQLite fallback: ./artemis_dev.db
✅ SQLite connection successful

📦 Validating Redis Connection...

⚠️  Using in-memory cache (Redis unavailable)
✅ Mock cache service active

🎨 Validating Component Registry...

✅ 3 components registered

✨ Validation Summary:
   Pass: 5
   Warn: 3
   Fail: 0
```

---

## 📋 Environment Variables

### Required (with Auto-Fallback)

```env
# Database - falls back to SQLite
DATABASE_URL=postgresql://user:pass@localhost:5432/artemis

# Redis - falls back to in-memory Map
REDIS_HOST=localhost
REDIS_PORT=6379

# JWT - uses dev default if missing in DEV_MODE
JWT_SECRET=your-secret-key-min-32-chars
```

### Development Flags

```env
# Enable DEV_MODE features
DEV_MODE=true

# Node environment
NODE_ENV=development

# Server
PORT=3100
NODE_ENV=development

# Frontend (optional)
FRONTEND_URL=http://localhost:3000
```

### Auto-Generated Defaults (DEV_MODE Only)

When missing in development:
```env
DATABASE_URL=postgresql://artemis_user:artemis_password@localhost:5432/artemis
REDIS_HOST=localhost
JWT_SECRET=dev-secret-key-change-in-production-min-32-chars
DEV_MODE=true
```

---

## 🎭 Workflow Examples

### Scenario 1: First Time Setup

```bash
# Clone repo
git clone <repo>
cd cms-middleware/apps/artemis-api

# Install dependencies
pnpm install

# Start with auto-fallback (no Docker needed)
pnpm dev

# ✅ Server starts with SQLite + Mock cache
```

### Scenario 2: With Docker Containers

```bash
# Start containers
docker-compose up -d postgres redis

# Auto-detect and configure
pnpm bootstrap

# Start server (uses real PostgreSQL + Redis)
pnpm dev
```

### Scenario 3: Hot-Swap Component Testing

```bash
# Server running in terminal 1
pnpm dev

# Terminal 2: Test generator instantly
curl -X POST http://localhost:3100/api/dev/test-generator \
  -H "Content-Type: application/json" \
  -d @test-payload.json

# Check server console for generated TSX
```

### Scenario 4: Debugging Cache Issues

```bash
# Check cache type
curl http://localhost:3100/api/dev/system-info | jq '.cache'

# Clear cache
curl -X POST http://localhost:3100/api/dev/cache/clear

# Test cache again
curl http://localhost:3100/api/dev/system-info | jq '.cache'
```

---

## 🔐 Security Notes

### DEV_MODE Safety

**Active Protection:**
- DEV_MODE only triggers with explicit flag or NODE_ENV=development
- Production builds ignore DEV_MODE
- Response headers indicate when bypass is active

**What's Bypassed:**
- X-API-Key verification
- JWT token validation
- Permission checks
- Rate limiting (optional)

**What's NOT Bypassed:**
- Request validation (Zod schemas)
- Database constraints
- Business logic validation
- Error handling

### Production Checklist

Before deploying to production:

```env
# ❌ Remove DEV_MODE
# DEV_MODE=true

# ✅ Set production NODE_ENV
NODE_ENV=production

# ✅ Use real database
DATABASE_URL=postgresql://prod_user:strong_pass@prod-db:5432/artemis

# ✅ Use real Redis
REDIS_HOST=prod-redis.internal
REDIS_PASSWORD=strong_redis_password

# ✅ Use strong JWT secret
JWT_SECRET=<64-char-random-string>

# ✅ Disable dev endpoints (auto-disabled in production)
```

---

## 🎯 Best Practices

### 1. Use Bootstrap for Docker Setups

```bash
# Always run bootstrap when using Docker
pnpm bootstrap
pnpm dev
```

### 2. Check System Info on Startup

```bash
# Verify fallback status
curl http://localhost:3100/api/dev/system-info
```

### 3. Clear Cache When Switching Modes

```bash
# Switching from Redis → Mock or vice versa
curl -X POST http://localhost:3100/api/dev/cache/clear
```

### 4. Use Hot-Swap for Rapid Testing

```bash
# Don't use full /api/codegen/generate for testing
# Use /api/dev/test-generator instead
curl -X POST http://localhost:3100/api/dev/test-generator \
  -d @quick-test.json
```

### 5. Monitor Server Console

Dev mode prints rich debugging output:
```
🔓 DEV_MODE: Authentication bypassed
📦 Using IN-MEMORY cache
⚠️  PostgreSQL unavailable, using SQLite fallback
✅ [DEV] Generated component: PixelButton
```

---

## 🐛 Troubleshooting

### Issue: Server won't start

**Solution 1: Check SQLite permissions**
```bash
# Ensure write permissions
touch ./artemis_dev.db
chmod 644 ./artemis_dev.db
```

**Solution 2: Clear node_modules**
```bash
rm -rf node_modules
pnpm install
```

### Issue: Bootstrap fails to detect Docker

**Solution: Check container names**
```bash
# Bootstrap expects these names:
docker ps | grep postgres  # Should see container with 'postgres' in name
docker ps | grep redis     # Should see container with 'redis' in name

# Or manually set .env.development
cp .env.example .env.development
```

### Issue: Cache not working

**Solution: Check system info**
```bash
curl http://localhost:3100/api/dev/system-info

# If cache.type === "mock" and you want Redis:
docker-compose up -d redis
pnpm bootstrap
# Restart server
```

### Issue: Generated code not visible

**Solution: Check server console**
```
# /api/dev/test-generator prints to SERVER console, not curl response
# Check terminal where 'pnpm dev' is running
```

---

## 📚 Related Documentation

- [Component Registry](./src/services/component-registry.service.ts)
- [Database Connection](./src/db/connection.ts)
- [Cache Service](./src/services/cache.service.ts)
- [Dev Mode Middleware](./src/middleware/dev-mode.ts)
- [Bootstrap Script](./scripts/bootstrap.ts)

---

## 🎉 Summary

Artemis API's frictionless development environment means:

✅ **Zero-dependency startup** - Works without PostgreSQL or Redis  
✅ **Auto-fallback mechanisms** - SQLite and in-memory cache  
✅ **No authentication friction** - DEV_MODE bypass  
✅ **Hot-swap testing** - Instant AST generator feedback  
✅ **Auto-detection** - Bootstrap script configures Docker networking  
✅ **Rich debugging** - System info and health check endpoints  

**Result:** `pnpm dev` always works, regardless of external dependencies. 🚀
