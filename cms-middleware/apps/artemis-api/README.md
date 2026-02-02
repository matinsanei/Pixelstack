# Artemis API - Enterprise Backend

Production-grade RESTful API for the Artemis SDUI Engine. Built for **100k+ req/day** with AST-based code generation, Redis caching, PostgreSQL persistence, and comprehensive security.

## 🚀 Quick Start

```bash
# Install dependencies
pnpm install

# Generate database migrations
pnpm db:generate

# Apply migrations to PostgreSQL
pnpm db:migrate

# Start development server (hot reload with tsx)
pnpm dev

# Start production server
pnpm start
```

Server runs on `http://localhost:3100`

## 🏗️ Enterprise Architecture

### Core Features

✅ **AST-Based Code Generation** - Babel-powered React/Next.js/Vue code generation (NOT string concatenation)  
✅ **Type-Safe** - Zod schemas + Drizzle ORM with full TypeScript support  
✅ **High-Performance** - Redis caching (95% faster on cache hit)  
✅ **Dual Authentication** - API Keys + JWT with permission-based access  
✅ **Structured Logging** - Pino with microsecond precision + request tracing  
✅ **Version Control** - Component versioning with rollback support  
✅ **Rate Limiting** - Global (100 req/15min) + codegen (20 req/min)  
✅ **Security Hardened** - Helmet, CORS, input validation, non-root Docker  
✅ **JSend Responses** - Consistent API response format  
✅ **Health Checks** - Comprehensive monitoring with DB/Redis status

## 📡 API Endpoints

### Authentication Headers
```http
X-API-Key: your-api-key          # For service-to-service
Authorization: Bearer <jwt>       # For user requests
```

### Code Generation
- `POST /api/codegen/generate` - Generate React/Next.js code from Canvas elements
  ```json
  {
    "elements": [...],
    "framework": "react|nextjs|vue",
    "typescript": true,
    "designTokens": {...}
  }
  ```

- `POST /api/codegen/components` - Save component with versioning
- `POST /api/codegen/components/:id/versions` - Create new version
- `POST /api/codegen/components/:id/rollback/:version` - Rollback to version
- `GET /api/codegen/components/:id` - Get component details
- `GET /api/codegen/components/:id/versions` - Get all versions

### Health & Monitoring
- `GET /health` - Basic health check
- `GET /health/detailed` - Database + Redis + system metrics

## 🏗️ Architecture

```
artemis-api/
├── src/
│   ├── app.ts                      # Main Express application
│   ├── codegen/
│   │   └── generator.ts            # AST-based code generator (Babel)
│   ├── config/
│   │   └── logger.ts               # Pino structured logging
│   ├── controllers/
│   │   └── codegen.controller.ts   # Business logic layer
│   ├── db/
│   │   ├── connection.ts           # PostgreSQL connection pool
│   │   └── schema.ts               # Drizzle ORM schemas
│   ├── errors/
│   │   └── AppError.ts             # Custom error hierarchy
│   ├── middleware/
│   │   ├── auth.ts                 # API Key + JWT authentication
│   │   ├── errorHandler.ts         # Global error handler
│   │   ├── rateLimit.ts            # Rate limiting configs
│   │   └── validate.ts             # Zod validation middleware
│   ├── repositories/
│   │   └── component.repository.ts # Data access layer
│   ├── routes/
│   │   ├── codegen.routes.ts       # Code generation routes
│   │   └── health.routes.ts        # Health check routes
│   ├── schemas/
│   │   └── canvas.ts               # Zod validation schemas
│   ├── services/
│   │   └── cache.service.ts        # Redis caching service
│   └── utils/
│       └── response.ts             # JSend response helpers
├── drizzle.config.ts               # Drizzle configuration
├── Dockerfile                      # Multi-stage production build
├── tsconfig.json                   # TypeScript configuration
└── package.json
```

### Database Schema (Drizzle ORM)

**components_vault** - Component storage with versioning
- `id` (UUID) - Primary key
- `name`, `description`, `category`
- `canvas_state` (JSONB) - Canvas elements
- `generated_code` (TEXT) - AST-generated code
- `framework`, `typescript`
- `version` (INTEGER) - Current version
- `parent_id` (UUID) - For versioning
- `created_at`, `updated_at`

**generation_history** - Code generation metrics
- `id` (UUID)
- `elements_count`, `framework`, `typescript`
- `generation_time_ms` - Performance tracking
- `cache_hit` (BOOLEAN)

**api_keys** - API authentication
- `id` (UUID)
- `name`, `key_hash`
- `permissions` (JSONB)
- `last_used_at`, `expires_at`

## 🔧 Environment Variables

Copy `.env.example` to `.env` and configure:

```env
# Server
PORT=3100
NODE_ENV=production

# Database
DATABASE_URL=postgresql://user:password@localhost:5432/artemis

# Redis
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# Authentication
JWT_SECRET=your-secret-key-here-min-32-chars
JWT_EXPIRES_IN=7d
API_KEY_SALT_ROUNDS=12

# Frontend
FRONTEND_URL=http://localhost:5173

# Rate Limiting
RATE_LIMIT_WINDOW_MS=900000      # 15 minutes
RATE_LIMIT_MAX_REQUESTS=100
CODEGEN_RATE_LIMIT_WINDOW_MS=60000  # 1 minute
CODEGEN_RATE_LIMIT_MAX=20

# Caching
CACHE_TTL_SECONDS=3600           # 1 hour
```

## 📦 Tech Stack

### Core Framework
- **Node.js 20+** - Runtime
- **Express 4.19.2** - Web framework
- **TypeScript** - Via tsx for development

### Database & ORM
- **PostgreSQL** - Primary database
- **Drizzle ORM 0.45.1** - Type-safe ORM
- **postgres 3.4.8** - PostgreSQL driver

### Caching & Performance
- **Redis** - High-speed caching (ioredis 5.9.2)
- **compression** - Response compression

### Code Generation
- **@babel/core 7.29.0** - AST parsing
- **@babel/generator 7.28.5** - Code generation
- **@babel/types 7.28.5** - AST node types

### Validation & Security
- **Zod 4.1.12** - Schema validation
- **jsonwebtoken 9.0.3** - JWT authentication
- **bcrypt 6.0.0** - Password hashing
- **Helmet 7.1.0** - Security headers
- **express-rate-limit 8.2.1** - Rate limiting
- **cors** - Cross-origin requests

### Logging & Monitoring
- **Pino 10.3.0** - Structured logging
- **pino-pretty 13.1.3** - Pretty logs in dev

### DevOps
- **Docker** - Multi-stage alpine build
- **dumb-init** - Proper signal handling

## � Development Commands

```bash
# Development
pnpm dev                  # Start with hot reload (tsx)
pnpm start                # Production server

# Database
pnpm db:generate          # Generate migrations from schema
pnpm db:migrate           # Apply migrations to database
pnpm db:push              # Push schema directly (dev only)
pnpm db:studio            # Open Drizzle Studio UI
pnpm db:drop             # Drop all tables (DANGER!)

# Testing & Quality
pnpm test                 # Run tests
pnpm test:coverage        # Test coverage report
pnpm lint                 # Lint code
pnpm format               # Format with Prettier
```

## 🐳 Docker Deployment

```bash
# Build image
docker build -t artemis-api:latest .

# Run container
docker run -d \
  -p 3100:3100 \
  -e DATABASE_URL=postgresql://... \
  -e REDIS_HOST=redis \
  -e JWT_SECRET=your-secret \
  --name artemis-api \
  artemis-api:latest

# Check health
curl http://localhost:3100/health/detailed
```

## 🔗 Integration with Frontend

Frontend uses authenticated API calls:

```javascript
import { artemisAPI } from './services/api';

// Generate React component from Canvas
const result = await artemisAPI.generateCode({
  elements: canvasElements,
  framework: 'react',
  typescript: true,
  designTokens: {
    colors: { primary: '#3B82F6' },
    spacing: { base: 4 }
  }
});

// Save component with versioning
await artemisAPI.saveComponent({
  name: 'HeroSection',
  category: 'marketing',
  canvasState: elements,
  generatedCode: result.code
});
```

## 📊 Performance Metrics

### Cache Performance
- **Cache Hit**: ~10ms response time (95% faster)
- **Cache Miss**: ~200ms (AST generation + compilation)
- **TTL**: 1 hour (configurable)

### Rate Limits
- **Global**: 100 requests / 15 minutes
- **Code Generation**: 20 requests / minute
- **Bypass**: Use `X-Skip-Rate-Limit: true` with admin API key

### Capacity
- **Target**: 100,000+ requests/day
- **Concurrency**: 50+ simultaneous requests
- **Database Pool**: 20 connections
- **Redis**: Persistent caching layer

## 🛡️ Security Features

1. **Dual Authentication**
   - API Keys for service-to-service
   - JWT tokens for user sessions
   - Permission-based access control

2. **Input Validation**
   - Zod schemas on all endpoints
   - Type-safe request/response
   - XSS protection via Helmet

3. **Rate Limiting**
   - Per-IP throttling
   - Endpoint-specific limits
   - Admin bypass capability

4. **Docker Hardening**
   - Non-root user (node:1000)
   - Alpine Linux (minimal attack surface)
   - Read-only root filesystem
   - Health checks

## 🐛 Troubleshooting

### Database Connection Issues
```bash
# Check PostgreSQL is running
psql -h localhost -U your_user -d artemis -c "SELECT 1"

# Verify DATABASE_URL format
echo $DATABASE_URL
# Should be: postgresql://user:password@host:5432/database
```

### Redis Connection Issues
```bash
# Check Redis is running
redis-cli -h localhost -p 6379 ping
# Should return: PONG

# Test connection
redis-cli -h localhost -p 6379 SET test "hello"
redis-cli -h localhost -p 6379 GET test
```

### Migration Errors
```bash
# Reset database (DANGER - deletes all data!)
pnpm db:drop
pnpm db:push

# Or rollback and re-apply
pnpm db:migrate
```

### Port Already in Use
```bash
# Find process using port 3100
lsof -i :3100
# Or
netstat -tuln | grep 3100

# Kill process
kill -9 <PID>
```

## 📝 API Response Format (JSend)

### Success Response
```json
{
  "status": "success",
  "data": {
    "code": "import React from 'react'...",
    "framework": "react",
    "typescript": true
  }
}
```

### Error Response
```json
{
  "status": "error",
  "message": "Validation failed",
  "code": "VALIDATION_ERROR",
  "details": [
    { "field": "elements", "message": "Must be an array" }
  ]
}
```

## 🎯 Production Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Use strong `JWT_SECRET` (min 32 chars)
- [ ] Configure PostgreSQL with SSL
- [ ] Enable Redis password authentication
- [ ] Set up database backups
- [ ] Configure reverse proxy (nginx/Traefik)
- [ ] Enable HTTPS with valid certificate
- [ ] Set up monitoring (Prometheus/Grafana)
- [ ] Configure log aggregation (ELK/Loki)
- [ ] Test rate limits under load
- [ ] Verify health checks in load balancer
- [ ] Set up alerting for errors

## 📄 License

MIT License - See LICENSE file for details

## 👥 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing`)
5. Open Pull Request

## 📞 Support

- Documentation: `/docs`
- Issues: GitHub Issues
- Email: support@pixelstack.io
