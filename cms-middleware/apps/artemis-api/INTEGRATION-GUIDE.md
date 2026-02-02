# Artemis API - Deep Integration Guide

**Version:** 2.0.0 - Native Ubuntu Execution  
**Framework:** Next.js 14+ App Router Optimized  
**Architecture:** Hybrid Logic & Service Bridge

---

## 🎯 Strategic Overview

This refactored Artemis API eliminates Docker dependency for **maximum debugging velocity** while introducing:

1. **Next.js App Router Intelligence** - Automatic RSC vs Client Component detection
2. **PixelStack Component Registry** - Custom component mapping (PixelButton, PixelCard, PixelHero)
3. **Design Token Hydration** - Strapi tokens → CSS Variables
4. **Live Preview System** - Hot preview without Next.js rebuild
5. **Localhost-Native** - PostgreSQL + Redis on Ubuntu host

---

## 🏗️ Architecture Enhancements

### 1. Next.js App Router Code Generation

**Key Features:**
- Detects interactive props (`onClick`, `onChange`, etc.) and auto-injects `'use client'` directive
- Generates Server Components by default (RSC)
- Uses absolute imports with `@/` aliases
- TypeScript-first with strict interfaces

**Example Output:**

```typescript
'use client';  // ← Auto-injected when onClick detected

import { PixelButton } from '@/components/ui/pixel-button';

export default function HeroSection(props: {}) {
  return (
    <div className="container mx-auto">
      <PixelButton 
        variant="primary" 
        size="lg"
        onClick={() => console.log('clicked')}  // ← Triggers client directive
      >
        Get Started
      </PixelButton>
    </div>
  );
}
```

### 2. Component Registry System

**Registry Location:** `src/services/component-registry.service.ts`

**Built-in Components:**

| Component ID | Import Path | Interactive | Props |
|-------------|-------------|-------------|-------|
| `PixelButton` | `@/components/ui/pixel-button` | Yes | variant, size, pixelated, glowEffect, onClick |
| `PixelCard` | `@/components/ui/pixel-card` | No | variant, padding, pixelCorners, glitchEffect |
| `PixelHero` | `@/components/sections/pixel-hero` | Yes | title, slides, autoplay, pixelTransition |

**Usage in Canvas JSON:**

```json
{
  "elements": [
    {
      "type": "PixelButton",
      "attributes": {
        "variant": "primary",
        "size": "lg",
        "glowEffect": true,
        "onClick": "handleClick"
      },
      "children": [
        { "type": "text", "content": "Click Me" }
      ]
    }
  ]
}
```

**Generated Code:**

```typescript
import { PixelButton } from '@/components/ui/pixel-button';

// Artemis automatically:
// 1. Imports the correct component
// 2. Maps props with defaults
// 3. Validates prop types
// 4. Adds 'use client' if needed
```

### 3. Design Tokens → CSS Variables

**Input (Strapi Design Tokens):**

```json
{
  "designTokens": {
    "colors": {
      "primary": "#3B82F6",
      "secondary": "#8B5CF6",
      "accent": "#F59E0B"
    },
    "spacing": {
      "base": 4,
      "scale": [8, 16, 24, 32, 48, 64]
    },
    "borderRadius": {
      "md": "8px",
      "lg": "12px"
    }
  }
}
```

**Output (Generated Code with CSS Variables):**

```typescript
/**
 * Design Tokens (CSS Variables)
 * Apply to root element or use in Tailwind config
 * 
 * :root {
 *   --color-primary: #3B82F6;
 *   --color-secondary: #8B5CF6;
 *   --color-accent: #F59E0B;
 *   --spacing-base: 4px;
 *   --radius-md: 8px;
 *   --radius-lg: 12px;
 * }
 */

export default function Component(props: {}) {
  return (
    <div style={{ 
      backgroundColor: 'var(--color-primary)',
      borderRadius: 'var(--radius-lg)'
    }}>
      {/* Component content */}
    </div>
  );
}
```

### 4. Preview Hydration System

**Endpoint:** `GET /api/canvas/preview/:componentId`

**Purpose:** Provides "render-on-the-fly" capability without full Next.js build

**Features:**
- Merges Artemis component logic
- Fetches Saleor product data (optional)
- Fetches Strapi content/media (optional)
- Applies design tokens
- Returns executable React code + hydrated context

**Request:**

```bash
GET /api/canvas/preview/component-123?includeSaleor=true&includeStrapi=true
Headers:
  X-API-Key: your-api-key
```

**Response:**

```json
{
  "status": "success",
  "data": {
    "component": {
      "id": "component-123",
      "name": "ProductHero",
      "version": 3,
      "framework": "nextjs",
      "category": "hero"
    },
    "canvas": {
      "elements": [...],
      "designTokens": {...}
    },
    "code": {
      "source": "'use client';\n\nimport { PixelHero } from '@/components/sections/pixel-hero';\n...",
      "imports": [
        { "componentName": "PixelHero", "importPath": "@/components/sections/pixel-hero", "isDefault": false }
      ],
      "hasClientDirective": true,
      "cssVariables": {
        "--color-primary": "#3B82F6",
        "--radius-lg": "12px"
      }
    },
    "context": {
      "saleor": {
        "products": [
          { "id": "prod-1", "name": "Gaming Laptop", "price": "$1299" }
        ]
      },
      "strapi": {
        "content": [
          { "id": 1, "title": "Summer Sale", "description": "..." }
        ],
        "designTokens": {...}
      }
    },
    "preview": {
      "generatedAt": "2026-02-02T...",
      "cacheHit": false,
      "renderUrl": "/preview/render/component-123"
    }
  }
}
```

---

## 🔧 Localhost Configuration

### Database (PostgreSQL)

**Connection:** `localhost:5432`

**Environment Variables:**

```bash
DATABASE_URL=postgresql://artemis_user:your_password@localhost:5432/artemis
```

**Setup:**

```bash
# Create database
sudo -u postgres createdb artemis
sudo -u postgres createuser artemis_user
sudo -u postgres psql -c "ALTER USER artemis_user WITH PASSWORD 'your_password';"
sudo -u postgres psql -c "GRANT ALL PRIVILEGES ON DATABASE artemis TO artemis_user;"

# Generate migrations
pnpm db:generate

# Apply migrations
pnpm db:migrate

# Verify
pnpm db:studio  # Opens Drizzle Studio at http://localhost:4983
```

### Redis Cache

**Connection:** `localhost:6379`

**Environment Variables:**

```bash
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=  # Leave empty if no password
REDIS_DB=0
```

**Setup:**

```bash
# Start Redis
sudo systemctl start redis
sudo systemctl enable redis

# Test connection
redis-cli ping  # Should return PONG
```

---

## 🚀 API Endpoints

### Code Generation

#### Generate Code with Design Tokens

```bash
POST /api/codegen/generate
Headers:
  Content-Type: application/json
  X-API-Key: your-api-key

Body:
{
  "elements": [
    {
      "type": "PixelButton",
      "attributes": {
        "variant": "primary",
        "onClick": "handleSubmit"
      },
      "children": [{ "type": "text", "content": "Submit" }]
    }
  ],
  "framework": "nextjs",
  "typescript": true,
  "designTokens": {
    "colors": {
      "primary": "#3B82F6"
    }
  }
}

Response:
{
  "status": "success",
  "data": {
    "code": "'use client';\n\nimport { PixelButton } from '@/components/ui/pixel-button';\n...",
    "framework": "nextjs",
    "typescript": true,
    "generationTime": 45,
    "cacheHit": false
  }
}
```

#### Save Component with Versioning

```bash
POST /api/codegen/components
Body:
{
  "name": "ProductCard",
  "category": "card",
  "canvasState": { "elements": [...] },
  "generatedCode": "...",
  "framework": "nextjs",
  "typescript": true
}

Response:
{
  "status": "success",
  "data": {
    "id": "uuid-here",
    "name": "ProductCard",
    "version": 1,
    "created_at": "2026-02-02T..."
  }
}
```

### Preview System

#### Get Hydrated Preview

```bash
GET /api/canvas/preview/:componentId?includeSaleor=true&includeStrapi=true

Response: (see Preview Hydration System section above)
```

#### Live Preview (No Save)

```bash
POST /api/canvas/preview/live
Body:
{
  "elements": [...],
  "designTokens": {...},
  "framework": "nextjs",
  "typescript": true
}

Response:
{
  "status": "success",
  "data": {
    "canvas": {...},
    "code": {
      "source": "...",
      "hasClientDirective": true,
      "cssVariables": {...}
    },
    "preview": {
      "generatedAt": "2026-02-02T..."
    }
  }
}
```

### Component Registry

The registry is automatically initialized on server start. To query:

```typescript
import { componentRegistry } from './services/component-registry.service';

// Get component info
const pixelButton = componentRegistry.getComponent('PixelButton');

// Validate props
const validation = componentRegistry.validateProps('PixelButton', {
  variant: 'primary',
  size: 'lg'
});

// Generate import
const importStmt = componentRegistry.generateImport('PixelCard');
```

---

## 🧪 Testing & Validation

### Run Validation Script

```bash
cd cms-middleware/apps/artemis-api
./validate-setup.sh
```

**Output:**
```
╔═══════════════════════════════════════════════════════════╗
║   Artemis API - Integration Validation                   ║
║   Testing: Native Ubuntu | Localhost Connections         ║
╚═══════════════════════════════════════════════════════════╝

Phase 1: Infrastructure Validation
Testing: PostgreSQL Connection (localhost:5432)... ✅ PASS
Testing: Redis Connection (localhost:6379)... ✅ PASS
Testing: Node.js Version (>= 20)... ✅ PASS

Phase 2: Dependencies & File Structure
Testing: Component Registry Service... ✅ PASS
Testing: Enhanced Generator (Next.js RSC)... ✅ PASS
...

✨ ALL CHECKS PASSED! ✨
```

### Manual Testing

```bash
# 1. Start server
pnpm dev

# 2. Test health check
curl http://localhost:3100/health/detailed

# 3. Test code generation
curl -X POST http://localhost:3100/api/codegen/generate \
  -H "Content-Type: application/json" \
  -H "X-API-Key: test-key" \
  -d '{
    "elements": [{
      "type": "PixelButton",
      "attributes": { "variant": "primary", "onClick": "test" },
      "children": [{ "type": "text", "content": "Click" }]
    }],
    "framework": "nextjs",
    "typescript": true
  }'

# 4. Test live preview
curl -X POST http://localhost:3100/api/canvas/preview/live \
  -H "Content-Type: application/json" \
  -H "X-API-Key: test-key" \
  -d '{
    "elements": [...],
    "designTokens": { "colors": { "primary": "#3B82F6" } }
  }'
```

---

## 📊 Performance Metrics

### Target Specs (Native Ubuntu)
- **Throughput:** 100k+ requests/day
- **Code Generation:** ~10ms (cache hit), ~200ms (cache miss)
- **Database Pool:** 20 connections
- **Redis Cache TTL:** 1 hour (configurable)
- **Rate Limits:** 
  - Global: 100 req/15min
  - Codegen: 20 req/min

### Monitoring

```bash
# View logs with Pino
pnpm dev | pnpm exec pino-pretty

# Check database pool
psql -h localhost -U artemis_user -d artemis -c "SELECT count(*) FROM pg_stat_activity;"

# Check Redis memory
redis-cli info memory
```

---

## 🔐 Security Checklist

- [x] API Key authentication on all endpoints
- [x] Rate limiting (global + endpoint-specific)
- [x] Helmet security headers
- [x] CORS configuration
- [x] Input validation (Zod schemas)
- [x] PostgreSQL parameterized queries (SQL injection protection)
- [x] Environment variable secrets
- [x] Connection pool limits
- [ ] SSL/TLS for production (pending)
- [ ] JWT token expiry rotation (pending)

---

## 🐛 Troubleshooting

### "Database connection failed"
```bash
# Check PostgreSQL status
sudo systemctl status postgresql

# Check connection
psql -h localhost -U artemis_user -d artemis -c "SELECT 1"

# Reset password
sudo -u postgres psql -c "ALTER USER artemis_user WITH PASSWORD 'new_password';"
```

### "Redis connection error"
```bash
# Check Redis status
sudo systemctl status redis

# Test connection
redis-cli -h localhost -p 6379 ping

# Check config
redis-cli CONFIG GET bind
redis-cli CONFIG GET protected-mode
```

### "TypeScript compilation errors"
```bash
# Check for errors
pnpm exec tsc --noEmit

# Common fixes:
# 1. Missing type definitions: pnpm add -D @types/node
# 2. Module resolution: Check tsconfig.json paths
# 3. Import extensions: Ensure .js for imports (not .ts)
```

### "Component not found in registry"
```bash
# Available components:
# - PixelButton
# - PixelCard
# - PixelHero

# Check registry initialization
grep "Component registry initialized" logs/*.log
```

---

## 📚 Next Steps

1. **Frontend Integration:** Update Artemis Electron app to call preview endpoints
2. **Saleor Client:** Implement actual GraphQL client for product data
3. **Strapi Client:** Implement REST/GraphQL client for content/tokens
4. **Hot Module Reload:** Add WebSocket for real-time preview updates
5. **Component Playground:** Build interactive component testing UI
6. **Production Deploy:** Add nginx reverse proxy + SSL certificates

---

**Status:** ✅ Deep Integration Complete - Ready for Native Ubuntu Testing

**Debugging Velocity:** 🚀 Maximum (No Docker overhead)

**Next Phase:** Frontend → Backend Service Bridge Implementation
