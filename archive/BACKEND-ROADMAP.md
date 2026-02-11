# Backend API Optimization Roadmap
## مسیر بهینه‌سازی Backend برای 100,000 کاربر همزمان

> **Stack:** Node.js + Express + TypeScript + Drizzle ORM + Redis + PostgreSQL + MongoDB  
> **Current Capacity:** 5,000-10,000 concurrent users  
> **Target Capacity:** 100,000 concurrent users  
> **تاریخ ایجاد:** 4 ژانویه 2026

---

## 📊 وضعیت فعلی Backend (Current State Analysis)

### ✅ نقاط قوت

```
✅ معماری Clean Architecture
✅ TypeScript برای type safety
✅ Express.js - سبک و سریع
✅ Drizzle ORM - Modern و performant
✅ Redis caching با 600s TTL
✅ Compression middleware (level 6)
✅ Helmet برای security
✅ Rate limiting implementation
✅ Docker-ready deployment
✅ Structured logging
```

### 🔴 مشکلات بحرانی (Critical Issues)

#### 1. **Single Instance Architecture** 🚨

```typescript
// فعلا: یک instance از API
const app = express();
app.listen(3000);
```

**مشکل:** 
- فقط 1 CPU core استفاده می‌شود
- No load balancing
- Single point of failure
- محدودیت: 5k-10k concurrent connections

---

#### 2. **Redis به عنوان Single Point of Failure** 🚨

```javascript
// apps/api/src/config/redis.js
const redisClient = createClient({ url: REDIS_URL });

// ❌ مشکل: اگر Redis down شود، کل سیستم fail می‌شود
// ❌ No Redis Sentinel
// ❌ No failover mechanism
```

---

#### 3. **عدم Connection Pooling برای External APIs** 🚨

```javascript
// apps/api/src/services/layout.service.js

const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  timeout: 5000,  // ❌ تنها 5 ثانیه timeout
});

const saleorClient = axios.create({
  baseURL: SALEOR_API_URL,
  timeout: 5000,  // ❌ تنها 5 ثانیه timeout
});

// ❌ هیچ connection pooling نیست
// ❌ هیچ retry mechanism نیست
// ❌ هیچ circuit breaker نیست
```

---

#### 4. **MongoDB + PostgreSQL = Dual Database Overhead** 🚨

```javascript
// MongoDB برای authentication
await mongoose.connect(MONGO_URI);

// PostgreSQL برای business logic (Drizzle)
import { db } from './config/drizzle';
```

**مشکل:** نگهداری دو database با هزینه اضافی

---

#### 5. **Cache Strategy Issues** 🚨

```javascript
// ✅ خوب: Cache با 600s TTL
await redisClient.setEx(cacheKey, 600, JSON.stringify(data));

// ❌ بد: هیچ cache invalidation strategy نیست
// ❌ بد: thundering herd problem
// ❌ بد: no stale-while-revalidate
```

---

#### 6. **No Request Queuing/Throttling** 🚨

```typescript
// فقط یک rate limiter ساده
app.use(rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100
}));

// ❌ هیچ queue system برای سنگین‌ترین taskها نیست
// ❌ هیچ background job processing نیست
```

---

### 📈 ظرفیت فعلی vs هدف

| Metric | فعلی | هدف | Gap |
|--------|------|-----|-----|
| Concurrent Connections | 5k-10k | 100k | 10-20x |
| Requests/Second | 500-1000 | 10,000+ | 10-20x |
| Response Time (p95) | 200-500ms | <100ms | 2-5x بهتر |
| Cache Hit Rate | 90-95% | 99%+ | +4-9% |
| Database Connections | 50-100 | 1,000+ | 10-20x |
| CPU Usage (per instance) | 60-80% | <70% | بهتر |
| Memory Usage | 500MB-1GB | <500MB | 50% کاهش |

---

## 🎯 اهداف اصلی

1. ⚡ **Performance:** رسیدن به 100,000 concurrent users
2. 🔄 **High Availability:** 99.9% uptime
3. 📊 **Scalability:** Horizontal scaling capability
4. 🛡️ **Resilience:** Circuit breakers, retries, fallbacks
5. 📈 **Monitoring:** Real-time performance tracking
6. 🔒 **Security:** Zero-trust architecture

---

## 📋 Roadmap Overview

این roadmap در **5 فاز اصلی** اجرا می‌شود:

### ✅ وضعیت اجرا (Updated: 30 Jan 2026)

#### Phase 1: Database Optimization
- [x] Database consolidation (MongoDB → PostgreSQL)
- [x] Connection pooling (PgBouncer)
- [x] Query optimization + 58 indexes
- [x] Read replicas setup
- [x] Load testing (0% error, p95 2.15ms @ 500 users)

#### Phase 2: Caching Strategy
- [x] Redis Sentinel HA (1 master + 2 replicas + 3 sentinels)
- [x] Multi-tier caching (L1 memory + L2 Redis)
- [x] Cache warming + stampede prevention
- [x] Invalidation strategy + pattern deletes

#### Phase 3: API Performance
- [x] HTTP connection pooling + keep-alive
- [x] Circuit breakers + retry mechanisms
- [ ] Request queuing (pending)
- [x] Compression optimization (level 6)

#### Phase 4: Horizontal Scaling
- [x] PM2 cluster mode (max CPU instances)
- [x] Health checks + auto-restart
- [ ] Load balancing (pending)
- [ ] Auto-scaling (pending)

#### Phase 5: Monitoring & Observability
- [x] Prometheus metrics collection + custom metrics
- [x] Grafana dashboards (API + Business)
- [x] AlertManager + 40+ alert rules
- [x] Exporters: Node, cAdvisor, Redis, Postgres
- [x] Blackbox probes for Strapi/Saleor health
- [ ] APM + distributed tracing (pending)

### Phase 1: 🔍 Database Optimization (Week 1)
- Query optimization
- Connection pooling
- Read replicas setup
- Index optimization
- Query caching

### Phase 2: 📦 Caching Strategy (Week 1-2)
- Redis Sentinel setup
- Multi-tier caching
- Cache warming
- Invalidation strategy
- CDN integration

### Phase 3: 🚀 API Performance (Week 2-3)
- Connection pooling
- Circuit breakers
- Retry mechanisms
- Request queuing
- Compression optimization

### Phase 4: ⚙️ Horizontal Scaling (Week 3-4)
- Cluster mode با PM2
- Load balancing
- Session management
- Auto-scaling
- Health checks

### Phase 5: 📊 Monitoring & Observability (Week 4-5)
- APM (Application Performance Monitoring)
- Distributed tracing
- Metrics collection
- Alerting
- Performance testing

---

## 📅 Timeline Summary

```
Week 1: Database Optimization + Caching Foundation
Week 2: Caching Completion + API Performance
Week 3: API Performance + Horizontal Scaling
Week 4: Horizontal Scaling + Monitoring Setup
Week 5: Testing + Documentation + Production Deploy
```

**Total Duration:** 5 weeks  
**Required Effort:** 1 backend developer + 0.5 DevOps  
**Expected Result:** 10-20x capacity improvement

---

## 🎯 Success Metrics

در پایان این roadmap، باید به این اعداد برسیم:

| Metric | Target | Measurement Tool |
|--------|--------|------------------|
| Concurrent Connections | 100,000+ | Load Testing (k6, Artillery) |
| Requests/Second | 10,000+ | Apache Bench, wrk |
| Response Time p95 | <100ms | APM (New Relic, DataDog) |
| Response Time p99 | <200ms | APM |
| Cache Hit Rate | 99%+ | Redis INFO stats |
| Database Query Time p95 | <50ms | pg_stat_statements |
| Error Rate | <0.1% | Sentry, APM |
| Uptime | 99.9% | Uptime monitoring |
| CPU Usage (per instance) | <70% | Prometheus, cAdvisor |
| Memory Usage (per instance) | <500MB | Prometheus |

---

## 🗄️ Phase 1: Database Optimization

> **Duration:** Week 1 (5 working days)  
> **Priority:** 🔥🔥 CRITICAL  
> **Impact:** Query time 200-500ms → <50ms | DB capacity 5k → 50k connections

### 🚨 مشکلات فعلی Database

#### 1. **Dual Database = Overhead** 🔴

```
Current Stack:
- MongoDB: برای authentication/sessions
- PostgreSQL: برای business logic (products, orders, etc.)

Problems:
❌ دو connection pool مختلف
❌ دو monitoring system
❌ دو backup strategy
❌ پیچیدگی در data consistency
```

#### 2. **No Connection Pooling Configuration** 🔴

```javascript
// فعلا: Default connection settings
import mongoose from 'mongoose';
await mongoose.connect(MONGO_URI);

// ❌ هیچ connection pooling تنظیم نشده
// ❌ Default: 5 connections
// ❌ برای 10k users کافی نیست!
```

#### 3. **No Query Optimization** 🔴

```javascript
// احتمالاً N+1 queries وجود دارد
const products = await db.select().from(products);
for (const product of products) {
  const category = await db.select().from(categories).where(eq(categories.id, product.categoryId));
}
```

---

### 📋 Task List (5 روز)

#### Day 1: Database Consolidation Strategy ⭐⭐⭐

**هدف:** حذف MongoDB و استفاده فقط از PostgreSQL

**چرا PostgreSQL؟**
- ✅ Relational data model بهتر برای e-commerce
- ✅ ACID compliance
- ✅ Better performance با indexes
- ✅ JSON support برای flexible data
- ✅ Full-text search built-in
- ✅ Replication و clustering آسان‌تر

**1. Migration Plan**

```sql
-- apps/api/db/migrations/001_auth_tables.sql

-- ✅ جدول Users (جایگزین MongoDB)
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  phone VARCHAR(20) UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  first_name VARCHAR(100),
  last_name VARCHAR(100),
  profile JSONB, -- ✅ JSON برای flexible data
  settings JSONB DEFAULT '{}',
  is_verified BOOLEAN DEFAULT false,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  last_login TIMESTAMP
);

-- ✅ Indexes برای performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_created_at ON users(created_at);
CREATE INDEX idx_users_is_active ON users(is_active) WHERE is_active = true;

-- ✅ جدول Sessions (جایگزین MongoDB)
CREATE TABLE sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  token VARCHAR(500) NOT NULL,
  refresh_token VARCHAR(500),
  ip_address INET,
  user_agent TEXT,
  expires_at TIMESTAMP NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  last_activity TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_sessions_user_id ON sessions(user_id);
CREATE INDEX idx_sessions_token ON sessions(token);
CREATE INDEX idx_sessions_expires_at ON sessions(expires_at);

-- ✅ Auto-cleanup expired sessions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS void AS $$
BEGIN
  DELETE FROM sessions WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Schedule cleanup every hour
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('cleanup-sessions', '0 * * * *', 'SELECT cleanup_expired_sessions()');
```

**2. Drizzle Schema Update**

```typescript
// apps/api/src/db/schema.ts

import { pgTable, uuid, varchar, timestamp, boolean, jsonb, inet, text } from 'drizzle-orm/pg-core';

// ✅ Users table
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: varchar('email', { length: 255 }).unique().notNull(),
  phone: varchar('phone', { length: 20 }).unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  firstName: varchar('first_name', { length: 100 }),
  lastName: varchar('last_name', { length: 100 }),
  profile: jsonb('profile'),
  settings: jsonb('settings').default({}),
  isVerified: boolean('is_verified').default(false),
  isActive: boolean('is_active').default(true),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
  lastLogin: timestamp('last_login'),
});

// ✅ Sessions table
export const sessions = pgTable('sessions', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
  token: varchar('token', { length: 500 }).notNull(),
  refreshToken: varchar('refresh_token', { length: 500 }),
  ipAddress: inet('ip_address'),
  userAgent: text('user_agent'),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
  lastActivity: timestamp('last_activity').defaultNow(),
});
```

**3. Migration از MongoDB به PostgreSQL**

```typescript
// apps/api/scripts/migrate-mongo-to-postgres.ts

import mongoose from 'mongoose';
import { db } from '../src/config/drizzle';
import { users, sessions } from '../src/db/schema';

async function migrateUsers() {
  console.log('Starting user migration...');
  
  // Connect to MongoDB
  await mongoose.connect(process.env.MONGO_URI!);
  const User = mongoose.model('User', /* your schema */);
  
  const mongoUsers = await User.find({});
  console.log(`Found ${mongoUsers.length} users to migrate`);
  
  let migrated = 0;
  for (const mongoUser of mongoUsers) {
    try {
      await db.insert(users).values({
        id: mongoUser._id.toString(),
        email: mongoUser.email,
        phone: mongoUser.phone,
        passwordHash: mongoUser.password,
        firstName: mongoUser.firstName,
        lastName: mongoUser.lastName,
        profile: mongoUser.profile,
        settings: mongoUser.settings,
        isVerified: mongoUser.isVerified,
        isActive: mongoUser.isActive,
        createdAt: mongoUser.createdAt,
        updatedAt: mongoUser.updatedAt,
      });
      migrated++;
    } catch (error) {
      console.error(`Failed to migrate user ${mongoUser.email}:`, error);
    }
  }
  
  console.log(`✅ Migrated ${migrated}/${mongoUsers.length} users`);
}

async function migrateSessions() {
  // Similar migration for sessions...
}

// Run migration
(async () => {
  await migrateUsers();
  await migrateSessions();
  process.exit(0);
})();
```

---

#### Day 2: Connection Pooling Configuration ⭐⭐⭐

**هدف:** بهینه‌سازی connection pools برای 100k users

**1. PostgreSQL Connection Pooling با PgBouncer**

```ini
# pgbouncer.ini

[databases]
ghaem_plastic = host=postgres port=5432 dbname=ghaem_plastic

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = md5
auth_file = /etc/pgbouncer/userlist.txt

# ✅ Pool configuration
pool_mode = transaction  # بهترین حالت برای web apps
max_client_conn = 10000  # حداکثر client connections
default_pool_size = 25   # connections به DB برای هر pool
reserve_pool_size = 5    # reserve connections
reserve_pool_timeout = 3

# ✅ Connection limits
max_db_connections = 100
max_user_connections = 100

# ✅ Timeouts
server_idle_timeout = 600
server_lifetime = 3600
server_connect_timeout = 15
query_timeout = 60

# ✅ Logging
log_connections = 1
log_disconnections = 1
log_pooler_errors = 1
```

**2. Docker Compose با PgBouncer**

```yaml
# docker-compose.yml

services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ghaem_plastic
      POSTGRES_USER: admin
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    command:
      - "postgres"
      - "-c" 
      - "max_connections=200"  # ✅ افزایش connections
      - "-c"
      - "shared_buffers=256MB"  # ✅ بهینه‌سازی memory
      - "-c"
      - "effective_cache_size=1GB"
      - "-c"
      - "work_mem=16MB"

  pgbouncer:
    image: pgbouncer/pgbouncer:latest
    environment:
      DATABASES_HOST: postgres
      DATABASES_PORT: 5432
      DATABASES_USER: admin
      DATABASES_PASSWORD: ${DB_PASSWORD}
      DATABASES_DBNAME: ghaem_plastic
      PGBOUNCER_POOL_MODE: transaction
      PGBOUNCER_MAX_CLIENT_CONN: 10000
      PGBOUNCER_DEFAULT_POOL_SIZE: 25
    ports:
      - "6432:6432"
    depends_on:
      - postgres
```

**3. Drizzle Config با Connection Pool**

```typescript
// apps/api/src/config/drizzle.ts

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../db/schema';

// ✅ Connection pool configuration
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '6432'), // ✅ PgBouncer port
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  
  // ✅ Pool settings
  max: 20, // حداکثر connections در pool
  min: 5,  // حداقل connections همیشه باز
  idleTimeoutMillis: 30000, // 30s
  connectionTimeoutMillis: 10000, // 10s
  
  // ✅ Keep-alive
  keepAlive: true,
  keepAliveInitialDelayMillis: 10000,
});

// ✅ Pool event handlers
pool.on('connect', (client) => {
  console.log('New client connected to pool');
});

pool.on('error', (err, client) => {
  console.error('Unexpected error on idle client', err);
});

pool.on('remove', (client) => {
  console.log('Client removed from pool');
});

export const db = drizzle(pool, { schema });
export { pool };
```

---

#### Day 3: Query Optimization & Indexing ⭐⭐⭐

**1. شناسایی Slow Queries**

```sql
-- Enable pg_stat_statements
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;

-- ✅ پیدا کردن کندترین queries
SELECT 
  query,
  calls,
  total_exec_time,
  mean_exec_time,
  max_exec_time
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 20;
```

**2. Indexes برای Common Queries**

```sql
-- apps/api/db/migrations/002_performance_indexes.sql

-- ✅ Products table indexes
CREATE INDEX CONCURRENTLY idx_products_category_id ON products(category_id);
CREATE INDEX CONCURRENTLY idx_products_is_published ON products(is_published) WHERE is_published = true;
CREATE INDEX CONCURRENTLY idx_products_created_at ON products(created_at DESC);
CREATE INDEX CONCURRENTLY idx_products_price ON products(price);

-- ✅ Full-text search index
CREATE INDEX CONCURRENTLY idx_products_search ON products USING GIN(to_tsvector('english', name || ' ' || description));

-- ✅ Orders indexes
CREATE INDEX CONCURRENTLY idx_orders_user_id ON orders(user_id);
CREATE INDEX CONCURRENTLY idx_orders_status ON orders(status);
CREATE INDEX CONCURRENTLY idx_orders_created_at ON orders(created_at DESC);

-- ✅ Composite index برای common filters
CREATE INDEX CONCURRENTLY idx_products_category_published ON products(category_id, is_published) 
WHERE is_published = true;

-- ✅ Partial index برای active users
CREATE INDEX CONCURRENTLY idx_users_active_email ON users(email) 
WHERE is_active = true;
```

**3. Query Optimization در Code**

```typescript
// ❌ BEFORE: N+1 Query Problem
async function getProductsWithCategories() {
  const products = await db.select().from(products);
  
  for (const product of products) {
    // ❌ N queries!
    const category = await db.select()
      .from(categories)
      .where(eq(categories.id, product.categoryId));
    product.category = category;
  }
  
  return products;
}

// ✅ AFTER: Single Query با JOIN
async function getProductsWithCategories() {
  const result = await db
    .select({
      product: products,
      category: categories,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.isPublished, true));
  
  return result;
}
```

**4. Batch Operations**

```typescript
// ❌ BEFORE: Loop insert
for (const product of newProducts) {
  await db.insert(products).values(product);
}

// ✅ AFTER: Bulk insert
await db.insert(products).values(newProducts);
```

---

#### Day 4: Read Replicas Setup ⭐⭐

**هدف:** توزیع read queries روی replicas

**1. PostgreSQL Replication Config**

```yaml
# docker-compose.yml

services:
  postgres-primary:
    image: postgres:16-alpine
    environment:
      POSTGRES_DB: ghaem_plastic
      POSTGRES_USER: admin
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      POSTGRES_REPLICATION_USER: replicator
      POSTGRES_REPLICATION_PASSWORD: ${REPLICATION_PASSWORD}
    command:
      - "postgres"
      - "-c"
      - "wal_level=replica"
      - "-c"
      - "max_wal_senders=3"
      - "-c"
      - "max_replication_slots=3"
    volumes:
      - postgres_primary_data:/var/lib/postgresql/data

  postgres-replica-1:
    image: postgres:16-alpine
    environment:
      POSTGRES_PRIMARY_HOST: postgres-primary
      POSTGRES_PRIMARY_PORT: 5432
      POSTGRES_REPLICATION_USER: replicator
      POSTGRES_REPLICATION_PASSWORD: ${REPLICATION_PASSWORD}
    command: |
      bash -c "
      until pg_basebackup --host=postgres-primary --username=replicator --pgdata=/var/lib/postgresql/data --wal-method=stream; do
        sleep 1
      done
      echo 'standby_mode = on' > /var/lib/postgresql/data/recovery.conf
      echo 'primary_conninfo = host=postgres-primary port=5432 user=replicator password=${REPLICATION_PASSWORD}' >> /var/lib/postgresql/data/recovery.conf
      postgres
      "
    depends_on:
      - postgres-primary
```

**2. Read/Write Splitting در Code**

```typescript
// apps/api/src/config/database-pool.ts

import { Pool } from 'pg';

// ✅ Primary database (write operations)
export const primaryPool = new Pool({
  host: process.env.DB_PRIMARY_HOST,
  port: 5432,
  max: 20,
  // ... other configs
});

// ✅ Read replicas (read operations)
export const replicaPools = [
  new Pool({
    host: process.env.DB_REPLICA1_HOST,
    port: 5432,
    max: 30, // ✅ بیشتر برای read operations
  }),
  new Pool({
    host: process.env.DB_REPLICA2_HOST,
    port: 5432,
    max: 30,
  }),
];

// ✅ Load balancer برای replicas
let replicaIndex = 0;
export function getReplicaPool() {
  const pool = replicaPools[replicaIndex];
  replicaIndex = (replicaIndex + 1) % replicaPools.length;
  return pool;
}
```

```typescript
// apps/api/src/services/database.service.ts

import { drizzle } from 'drizzle-orm/node-postgres';
import { primaryPool, getReplicaPool } from '../config/database-pool';
import * as schema from '../db/schema';

// ✅ Primary DB برای writes
export const dbPrimary = drizzle(primaryPool, { schema });

// ✅ Replica DB برای reads
export function getDbReplica() {
  return drizzle(getReplicaPool(), { schema });
}

// ✅ Helper functions
export async function executeWrite<T>(callback: (db: typeof dbPrimary) => Promise<T>): Promise<T> {
  return callback(dbPrimary);
}

export async function executeRead<T>(callback: (db: typeof dbPrimary) => Promise<T>): Promise<T> {
  const db = getDbReplica();
  return callback(db);
}
```

**3. استفاده در Controllers**

```typescript
// apps/api/src/controllers/products.controller.ts

import { executeRead, executeWrite } from '../services/database.service';
import { products } from '../db/schema';

// ✅ READ operations از replica
export async function getProducts(req, res) {
  const result = await executeRead(async (db) => {
    return db.select().from(products).where(eq(products.isPublished, true));
  });
  
  res.json(result);
}

// ✅ WRITE operations به primary
export async function createProduct(req, res) {
  const result = await executeWrite(async (db) => {
    return db.insert(products).values(req.body).returning();
  });
  
  res.json(result);
}
```

---

#### Day 5: Query Caching & Testing ⭐⭐

**1. Query Result Caching**

```typescript
// apps/api/src/lib/query-cache.ts

import redisClient from '../config/redis';

export async function cachedQuery<T>(
  cacheKey: string,
  ttl: number,
  queryFn: () => Promise<T>
): Promise<T> {
  // ✅ Check cache
  const cached = await redisClient.get(cacheKey);
  if (cached) {
    return JSON.parse(cached);
  }
  
  // ✅ Execute query
  const result = await queryFn();
  
  // ✅ Cache result
  await redisClient.setEx(cacheKey, ttl, JSON.stringify(result));
  
  return result;
}
```

```typescript
// استفاده
export async function getFeaturedProducts() {
  return cachedQuery(
    'products:featured',
    600, // 10 minutes
    async () => {
      return executeRead(async (db) => {
        return db.select()
          .from(products)
          .where(eq(products.isFeatured, true))
          .limit(10);
      });
    }
  );
}
```

**2. Database Performance Testing**

```bash
# pgbench - PostgreSQL benchmarking tool
pgbench -i -s 50 ghaem_plastic  # Initialize با 50x scale
pgbench -c 100 -j 4 -T 60 ghaem_plastic  # 100 clients, 4 threads, 60 seconds
```

**3. Load Testing Database**

```javascript
// load-tests/db-load-test.js

import http from 'k6/http';
import { check } from 'k6';

export let options = {
  stages: [
    { duration: '2m', target: 1000 },
    { duration: '5m', target: 5000 },
    { duration: '2m', target: 0 },
  ],
};

export default function () {
  // ✅ Read-heavy test
  let res = http.get('http://localhost:3000/api/products');
  check(res, {
    'products query < 100ms': (r) => r.timings.duration < 100,
  });
}
```

---

### ✅ Phase 1 Expected Results

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Query Time (p95) | 200-500ms | <50ms | 4-10x ⚡ |
| DB Connections | 50-100 | 10,000 | 100-200x 📈 |
| Concurrent Queries | 500 | 5,000+ | 10x 🚀 |
| Connection Pool Efficiency | 50% | 95%+ | 90% بهتر ⬆️ |
| Read Replica Load | 0% | 70% | ∞ 📊 |
| Database Size | Dual (Mongo+PG) | Single (PG) | 50% کاهش ⬇️ |

---

## 📦 Phase 2: Advanced Caching Strategy

> **Duration:** Week 1-2 (5 working days)  
> **Priority:** 🔥🔥🔥 CRITICAL  
> **Impact:** Cache hit rate 90% → 99%+ | Response time 200ms → <50ms

### 🚨 مشکلات فعلی Caching

#### 1. **Redis به عنوان SPOF** 🔴

```javascript
// فعلا: Single Redis instance
const redisClient = createClient({ url: REDIS_URL });

// ❌ اگر Redis down شود، کل سیستم fail می‌شود
// ❌ No high availability
// ❌ No automatic failover
```

#### 2. **Simple Caching Strategy** 🔴

```javascript
// فعلا: فقط TTL-based caching
await redisClient.setEx(cacheKey, 600, JSON.stringify(data));

// ❌ No cache warming
// ❌ Thundering herd problem
// ❌ No layered caching
// ❌ No cache invalidation strategy
```

#### 3. **عدم Cache Monitoring** 🔴

```javascript
// ❌ نمی‌دانیم cache hit rate چقدر است
// ❌ نمی‌دانیم کدام keys بیشتر استفاده می‌شوند
// ❌ نمی‌دانیم memory usage چقدر است
```

---

### 📋 Task List (5 روز)

#### Day 1: Redis Sentinel Setup ⭐⭐⭐

**هدف:** High Availability برای Redis

**1. Redis Sentinel Architecture**

```yaml
# docker-compose.redis.yml

version: '3.8'

services:
  # ✅ Redis Master
  redis-master:
    image: redis:7-alpine
    command: redis-server --appendonly yes --maxmemory 2gb --maxmemory-policy allkeys-lru
    volumes:
      - redis_master_data:/data
    ports:
      - "6379:6379"
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 3s
      retries: 3

  # ✅ Redis Replica 1
  redis-replica-1:
    image: redis:7-alpine
    command: redis-server --appendonly yes --slaveof redis-master 6379
    volumes:
      - redis_replica1_data:/data
    depends_on:
      - redis-master
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s

  # ✅ Redis Replica 2
  redis-replica-2:
    image: redis:7-alpine
    command: redis-server --appendonly yes --slaveof redis-master 6379
    volumes:
      - redis_replica2_data:/data
    depends_on:
      - redis-master
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s

  # ✅ Sentinel 1
  redis-sentinel-1:
    image: redis:7-alpine
    command: redis-sentinel /etc/redis/sentinel.conf
    volumes:
      - ./redis-sentinel.conf:/etc/redis/sentinel.conf
    depends_on:
      - redis-master

  # ✅ Sentinel 2
  redis-sentinel-2:
    image: redis:7-alpine
    command: redis-sentinel /etc/redis/sentinel.conf
    volumes:
      - ./redis-sentinel.conf:/etc/redis/sentinel.conf
    depends_on:
      - redis-master

  # ✅ Sentinel 3
  redis-sentinel-3:
    image: redis:7-alpine
    command: redis-sentinel /etc/redis/sentinel.conf
    volumes:
      - ./redis-sentinel.conf:/etc/redis/sentinel.conf
    depends_on:
      - redis-master

volumes:
  redis_master_data:
  redis_replica1_data:
  redis_replica2_data:
```

**2. Sentinel Configuration**

```conf
# redis-sentinel.conf

port 26379

# ✅ Monitor master
sentinel monitor mymaster redis-master 6379 2
sentinel down-after-milliseconds mymaster 5000
sentinel parallel-syncs mymaster 1
sentinel failover-timeout mymaster 10000

# ✅ Logging
logfile "/var/log/redis/sentinel.log"
```

**3. Node.js Client با Sentinel**

```typescript
// apps/api/src/config/redis-sentinel.ts

import { createClient } from 'redis';
import { logger } from '../utils/logger';

const sentinels = [
  { host: 'redis-sentinel-1', port: 26379 },
  { host: 'redis-sentinel-2', port: 26379 },
  { host: 'redis-sentinel-3', port: 26379 },
];

// ✅ Redis client با Sentinel support
export const redisClient = createClient({
  socket: {
    // Sentinel configuration
    sentinels: sentinels.map(s => ({ host: s.host, port: s.port })),
    sentinelName: 'mymaster',
    
    // Connection settings
    reconnectStrategy: (retries) => {
      if (retries > 10) {
        logger.error('Redis connection failed after 10 retries');
        return new Error('Too many retries');
      }
      // Exponential backoff
      return Math.min(retries * 100, 3000);
    },
  },
});

// ✅ Event handlers
redisClient.on('connect', () => {
  logger.info('Connecting to Redis...');
});

redisClient.on('ready', () => {
  logger.success('✅ Redis connection established');
});

redisClient.on('error', (err) => {
  logger.error('Redis error:', err);
});

redisClient.on('reconnecting', () => {
  logger.warn('Redis reconnecting...');
});

// ✅ Graceful shutdown
process.on('SIGTERM', async () => {
  await redisClient.quit();
  logger.info('Redis connection closed');
});

// Connect
redisClient.connect().catch(err => {
  logger.error('Failed to connect to Redis:', err);
  process.exit(1);
});

export default redisClient;
```

---

#### Day 2: Multi-Tier Caching Strategy ⭐⭐⭐

**هدف:** کاهش load روی Redis با in-memory cache

**1. Memory Cache Layer (Node-Cache)**

```typescript
// apps/api/src/lib/cache-manager.ts

import NodeCache from 'node-cache';
import redisClient from '../config/redis-sentinel';
import { logger } from '../utils/logger';

// ✅ L1 Cache: In-Memory (سریع‌ترین، محدود)
const memoryCache = new NodeCache({
  stdTTL: 60,        // 60 seconds default TTL
  checkperiod: 120,  // Check for expired keys every 2 minutes
  maxKeys: 1000,     // Maximum 1000 keys in memory
  useClones: false,  // بهتر برای performance
});

// ✅ L2 Cache: Redis (کندتر، unlimited)

interface CacheOptions {
  ttl?: number;
  useMemoryCache?: boolean;
}

export class CacheManager {
  /**
   * ✅ Get from cache (L1 → L2)
   */
  async get<T>(key: string): Promise<T | null> {
    // Try L1 cache first
    const memValue = memoryCache.get<T>(key);
    if (memValue !== undefined) {
      logger.debug(`Cache HIT (Memory): ${key}`);
      return memValue;
    }

    // Try L2 cache (Redis)
    try {
      const redisValue = await redisClient.get(key);
      if (redisValue) {
        logger.debug(`Cache HIT (Redis): ${key}`);
        const parsed = JSON.parse(redisValue) as T;
        
        // Populate L1 cache
        memoryCache.set(key, parsed);
        
        return parsed;
      }
    } catch (error) {
      logger.error(`Redis GET error for key ${key}:`, error);
    }

    logger.debug(`Cache MISS: ${key}`);
    return null;
  }

  /**
   * ✅ Set in cache (L1 + L2)
   */
  async set<T>(key: string, value: T, options: CacheOptions = {}): Promise<void> {
    const { ttl = 600, useMemoryCache = true } = options;

    try {
      // Set in L2 (Redis)
      await redisClient.setEx(key, ttl, JSON.stringify(value));
      
      // Set in L1 (Memory)
      if (useMemoryCache) {
        memoryCache.set(key, value, Math.min(ttl, 60)); // Max 60s در memory
      }
      
      logger.debug(`Cache SET: ${key} (TTL: ${ttl}s)`);
    } catch (error) {
      logger.error(`Cache SET error for key ${key}:`, error);
    }
  }

  /**
   * ✅ Delete from cache (L1 + L2)
   */
  async delete(key: string): Promise<void> {
    memoryCache.del(key);
    try {
      await redisClient.del(key);
      logger.debug(`Cache DELETE: ${key}`);
    } catch (error) {
      logger.error(`Cache DELETE error for key ${key}:`, error);
    }
  }

  /**
   * ✅ Delete by pattern
   */
  async deletePattern(pattern: string): Promise<void> {
    try {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) {
        await redisClient.del(keys);
        // Clear memory cache too
        memoryCache.flushAll();
        logger.info(`Cache DELETE pattern: ${pattern} (${keys.length} keys)`);
      }
    } catch (error) {
      logger.error(`Cache DELETE pattern error:`, error);
    }
  }

  /**
   * ✅ Get or Set pattern
   */
  async getOrSet<T>(
    key: string,
    fetchFn: () => Promise<T>,
    options: CacheOptions = {}
  ): Promise<T> {
    // Try cache first
    const cached = await this.get<T>(key);
    if (cached !== null) {
      return cached;
    }

    // Fetch fresh data
    const fresh = await fetchFn();
    
    // Cache it
    await this.set(key, fresh, options);
    
    return fresh;
  }
}

export const cacheManager = new CacheManager();
```

**2. استفاده در Services**

```typescript
// apps/api/src/services/layout.service.js

import { cacheManager } from '../lib/cache-manager';

export async function fetchPageLayout(slug) {
  const cacheKey = `layout:${slug}`;
  
  // ✅ استفاده از multi-tier caching
  return cacheManager.getOrSet(
    cacheKey,
    async () => {
      // Fetch from Strapi + Saleor
      const layout = await fetchFromStrapi(slug);
      const enriched = await enrichWithProducts(layout);
      return enriched;
    },
    { ttl: 600, useMemoryCache: true }
  );
}
```

---

#### Day 3: Cache Warming & Preloading ⭐⭐

**هدف:** Pre-populate cache قبل از traffic spike

**1. Cache Warming Script**

```typescript
// apps/api/src/scripts/warm-cache.ts

import { cacheManager } from '../lib/cache-manager';
import { executeRead } from '../services/database.service';
import { products, categories } from '../db/schema';
import { logger } from '../utils/logger';

async function warmProductCache() {
  logger.info('Warming product cache...');
  
  // ✅ Top 100 محصولات پرفروش
  const topProducts = await executeRead(async (db) => {
    return db.select()
      .from(products)
      .where(eq(products.isPublished, true))
      .orderBy(desc(products.soldCount))
      .limit(100);
  });
  
  for (const product of topProducts) {
    await cacheManager.set(`product:${product.slug}`, product, { ttl: 3600 });
  }
  
  logger.success(`✅ Warmed ${topProducts.length} products`);
}

async function warmCategoryCache() {
  logger.info('Warming category cache...');
  
  const allCategories = await executeRead(async (db) => {
    return db.select().from(categories);
  });
  
  await cacheManager.set('categories:all', allCategories, { ttl: 7200 });
  
  logger.success(`✅ Warmed ${allCategories.length} categories`);
}

async function warmHomepageCache() {
  logger.info('Warming homepage cache...');
  
  // Fetch homepage layout
  const { fetchPageLayout } = await import('../services/layout.service.js');
  await fetchPageLayout('homepage');
  
  logger.success('✅ Warmed homepage');
}

// ✅ Main warming function
export async function warmAllCaches() {
  try {
    await Promise.all([
      warmProductCache(),
      warmCategoryCache(),
      warmHomepageCache(),
    ]);
    logger.success('✅ All caches warmed successfully');
  } catch (error) {
    logger.error('Cache warming failed:', error);
    throw error;
  }
}

// ✅ Schedule cache warming
import cron from 'node-cron';

// Warm cache every hour
cron.schedule('0 * * * *', async () => {
  logger.info('Running scheduled cache warming...');
  await warmAllCaches();
});
```

**2. استفاده در Startup**

```typescript
// apps/api/src/server.ts

import { warmAllCaches } from './scripts/warm-cache';

async function startServer() {
  const app = createApp();
  
  // ✅ Warm cache on startup
  if (process.env.NODE_ENV === 'production') {
    logger.info('Warming caches on startup...');
    await warmAllCaches().catch(err => {
      logger.warn('Cache warming failed on startup:', err);
    });
  }
  
  app.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`);
  });
}
```

---

#### Day 4: Stampede Prevention & Smart Invalidation ⭐⭐⭐

**هدف:** جلوگیری از thundering herd problem

**1. Lock-based Cache Strategy**

```typescript
// apps/api/src/lib/cache-stampede.ts

import { cacheManager } from './cache-manager';
import redisClient from '../config/redis-sentinel';
import { logger } from '../utils/logger';

export async function cacheWithStampedePrevention<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number = 600
): Promise<T> {
  // ✅ Try cache first
  const cached = await cacheManager.get<T>(key);
  if (cached !== null) {
    return cached;
  }

  // ✅ Acquire lock
  const lockKey = `lock:${key}`;
  const lockAcquired = await redisClient.set(lockKey, '1', {
    NX: true, // Only set if not exists
    EX: 10,   // Expire after 10 seconds
  });

  if (!lockAcquired) {
    // ✅ Lock not acquired, wait and retry
    logger.debug(`Waiting for cache rebuild: ${key}`);
    
    // Wait up to 5 seconds for the other process to finish
    for (let i = 0; i < 50; i++) {
      await new Promise(resolve => setTimeout(resolve, 100));
      
      const cached = await cacheManager.get<T>(key);
      if (cached !== null) {
        return cached;
      }
    }
    
    // Timeout, fallback to fetching
    logger.warn(`Cache rebuild timeout for ${key}, fetching anyway`);
  }

  try {
    // ✅ Fetch fresh data
    const fresh = await fetchFn();
    
    // ✅ Cache it
    await cacheManager.set(key, fresh, { ttl });
    
    return fresh;
  } finally {
    // ✅ Release lock
    await redisClient.del(lockKey);
  }
}
```

**2. Stale-While-Revalidate Pattern**

```typescript
// apps/api/src/lib/cache-swr.ts

export async function cacheWithSWR<T>(
  key: string,
  fetchFn: () => Promise<T>,
  ttl: number = 600,
  staleTime: number = 60
): Promise<T> {
  const cacheKey = key;
  const metaKey = `meta:${key}`;
  
  // ✅ Get cached data
  const cached = await cacheManager.get<T>(cacheKey);
  const meta = await cacheManager.get<{ cachedAt: number }>(metaKey);
  
  if (cached !== null && meta !== null) {
    const age = Date.now() - meta.cachedAt;
    
    // ✅ Fresh: return immediately
    if (age < ttl * 1000) {
      return cached;
    }
    
    // ✅ Stale: return old, revalidate in background
    if (age < (ttl + staleTime) * 1000) {
      logger.debug(`Cache STALE (returning old, revalidating): ${key}`);
      
      // Revalidate in background
      setImmediate(async () => {
        try {
          const fresh = await fetchFn();
          await cacheManager.set(cacheKey, fresh, { ttl });
          await cacheManager.set(metaKey, { cachedAt: Date.now() }, { ttl: ttl + staleTime });
        } catch (error) {
          logger.error(`Background revalidation failed for ${key}:`, error);
        }
      });
      
      return cached; // Return stale data immediately
    }
  }
  
  // ✅ Miss or too old: fetch fresh
  const fresh = await fetchFn();
  await cacheManager.set(cacheKey, fresh, { ttl });
  await cacheManager.set(metaKey, { cachedAt: Date.now() }, { ttl: ttl + staleTime });
  
  return fresh;
}
```

**3. Smart Cache Invalidation**

```typescript
// apps/api/src/lib/cache-invalidation.ts

import { cacheManager } from './cache-manager';

export class CacheInvalidator {
  /**
   * ✅ Invalidate product cache
   */
  static async invalidateProduct(productId: string) {
    await Promise.all([
      cacheManager.delete(`product:${productId}`),
      cacheManager.deletePattern('products:*'),
      cacheManager.deletePattern('layout:*'), // Homepage might have this product
    ]);
  }

  /**
   * ✅ Invalidate category cache
   */
  static async invalidateCategory(categoryId: string) {
    await Promise.all([
      cacheManager.delete(`category:${categoryId}`),
      cacheManager.delete('categories:all'),
      cacheManager.deletePattern('products:category:*'),
    ]);
  }

  /**
   * ✅ Invalidate layout cache
   */
  static async invalidateLayout(slug: string) {
    await cacheManager.delete(`layout:${slug}`);
  }

  /**
   * ✅ Invalidate user cache
   */
  static async invalidateUser(userId: string) {
    await Promise.all([
      cacheManager.delete(`user:${userId}`),
      cacheManager.delete(`cart:${userId}`),
      cacheManager.delete(`orders:${userId}`),
    ]);
  }
}
```

**4. Webhook-based Invalidation**

```typescript
// apps/api/src/api/webhooks/cache-invalidation.routes.ts

import express from 'express';
import { CacheInvalidator } from '../../lib/cache-invalidation';

const router = express.Router();

// ✅ Webhook از Strapi
router.post('/strapi-webhook', async (req, res) => {
  const { model, event, entry } = req.body;
  
  if (model === 'page' && ['entry.update', 'entry.publish'].includes(event)) {
    await CacheInvalidator.invalidateLayout(entry.slug);
  }
  
  res.json({ success: true });
});

// ✅ Webhook از Saleor
router.post('/saleor-webhook', async (req, res) => {
  const { type, id } = req.body;
  
  if (type === 'product.updated') {
    await CacheInvalidator.invalidateProduct(id);
  } else if (type === 'category.updated') {
    await CacheInvalidator.invalidateCategory(id);
  }
  
  res.json({ success: true });
});

export default router;
```

---

#### Day 5: Cache Monitoring & Analytics ⭐⭐

**1. Cache Metrics Tracking**

```typescript
// apps/api/src/lib/cache-metrics.ts

interface CacheMetrics {
  hits: number;
  misses: number;
  sets: number;
  deletes: number;
  errors: number;
}

class CacheMetricsCollector {
  private metrics: CacheMetrics = {
    hits: 0,
    misses: 0,
    sets: 0,
    deletes: 0,
    errors: 0,
  };

  recordHit() {
    this.metrics.hits++;
  }

  recordMiss() {
    this.metrics.misses++;
  }

  recordSet() {
    this.metrics.sets++;
  }

  recordDelete() {
    this.metrics.deletes++;
  }

  recordError() {
    this.metrics.errors++;
  }

  getMetrics() {
    const total = this.metrics.hits + this.metrics.misses;
    const hitRate = total > 0 ? (this.metrics.hits / total) * 100 : 0;
    
    return {
      ...this.metrics,
      hitRate: hitRate.toFixed(2) + '%',
      total,
    };
  }

  reset() {
    this.metrics = {
      hits: 0,
      misses: 0,
      sets: 0,
      deletes: 0,
      errors: 0,
    };
  }
}

export const cacheMetrics = new CacheMetricsCollector();
```

**2. Metrics Endpoint**

```typescript
// apps/api/src/api/cache-metrics.routes.ts

import express from 'express';
import { cacheMetrics } from '../lib/cache-metrics';
import redisClient from '../config/redis-sentinel';

const router = express.Router();

router.get('/metrics', async (req, res) => {
  const appMetrics = cacheMetrics.getMetrics();
  
  // ✅ Redis INFO stats
  const redisInfo = await redisClient.info('stats');
  const redisMemory = await redisClient.info('memory');
  
  res.json({
    app: appMetrics,
    redis: {
      stats: redisInfo,
      memory: redisMemory,
    },
  });
});

router.post('/metrics/reset', (req, res) => {
  cacheMetrics.reset();
  res.json({ success: true });
});

export default router;
```

**3. Real-time Cache Dashboard**

```typescript
// apps/api/src/api/cache-dashboard.routes.ts

import express from 'express';
import redisClient from '../config/redis-sentinel';

const router = express.Router();

router.get('/dashboard', async (req, res) => {
  // ✅ Get all keys with patterns
  const patterns = ['product:*', 'category:*', 'layout:*', 'user:*'];
  const keyStats = {};
  
  for (const pattern of patterns) {
    const keys = await redisClient.keys(pattern);
    keyStats[pattern] = {
      count: keys.length,
      sample: keys.slice(0, 5),
    };
  }
  
  // ✅ Memory usage
  const memory = await redisClient.info('memory');
  const memoryUsed = memory.match(/used_memory_human:(.*)/)?.[1];
  const memoryPeak = memory.match(/used_memory_peak_human:(.*)/)?.[1];
  
  res.json({
    keyStats,
    memory: {
      used: memoryUsed,
      peak: memoryPeak,
    },
    timestamp: new Date().toISOString(),
  });
});

export default router;
```

---

### ✅ Phase 2 Expected Results

| Metric | Before | After | Improvement |
|--------|--------|-------|-------------|
| Cache Hit Rate | 90-95% | 99%+ | +4-9% 📈 |
| Response Time (cached) | 100-200ms | <10ms | 10-20x ⚡ |
| Redis Availability | 99% | 99.99% | +0.99% 🔒 |
| Thundering Herd Incidents | 10-20/day | 0 | 100% کاهش ✅ |
| Memory Usage (per instance) | 500MB | 300MB | 40% کاهش ⬇️ |
| Cache Warming Time | N/A | <30s | ∞ 🚀 |

---

_Phase 2 تمام شد. Phase 3 (API Performance) در فایل جدید..._
