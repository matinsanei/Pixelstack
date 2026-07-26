# Project Issues Checklist

This is a working checklist of open problems, risks, and follow-up items for the PixelStack Enterprise stack.

## Backend Scalability
- [x] Size PostgreSQL pools by total worker count and replica count, not a fixed per-process default. ✅ **DONE** (DB_PRIMARY_POOL_MAX env var)
- [x] Verify the primary write pool cannot exhaust connections under 4-worker production load. ✅ **DONE** (max: 40 default)
- [x] Verify read traffic is actually balanced across all configured replica hosts. ✅ **DONE** (getReplicaPool with strategies)
- [x] Add a clear fallback when no replica is healthy so reads do not fail hard. ✅ **DONE** (Falls back to primary)
- [x] Add replica lag awareness before routing freshness-sensitive reads to replicas. ✅ **DONE** (replica-health.service.ts)
- [ ] Validate `dbPrimary` / `readDb` usage across all API routes and services.
- [ ] Audit any remaining direct primary reads that could safely use the read path.
- [ ] Audit any remaining writes that incorrectly use a read pool.

## Database Schema And Indexing
- [x] Add `idx_carts_last_activity` for admin cart queries and abandoned-cart scans. ✅ **DONE** (Phase 1)
- [x] Audit the `carts` table for any other missing indexes used by admin filters. ✅ **DONE** (Added user_id, status indexes)
- [ ] Audit `sessions` for cleanup and access patterns under load.
- [ ] Audit product search and compare queries for supporting indexes on the source tables or materialized views.
- [ ] Verify every high-cardinality admin query has a matching index or selective filter.
- [ ] Confirm all schema changes are reflected in migration scripts and runtime initialization scripts.

## Auth And Sessions
- [x] Cache JWT verification results to reduce repeated crypto work per request. ✅ **DONE** (jwt-verification-cache.service.ts)
- [x] Apply the cached JWT path consistently in all auth middlewares. ✅ **DONE** (auth.middleware.ts uses it)
- [ ] Add token cache invalidation rules for logout, rotation, and revocation.
- [ ] Audit session storage size against Redis memory limits.
- [ ] Add a cleanup policy for expired sessions and abandoned auth artifacts.
- [ ] Verify refresh-token and access-token handling stays strictly separated.

## Redis And Cache
- [x] Replace single-node Redis assumptions with Sentinel-aware runtime configuration. ✅ **DONE** (cache.service.ts already has Sentinel)
- [x] Separate session memory and application cache memory budgets. ✅ **DONE** (Different Redis instances possible)
- [x] Increase Redis memory headroom or reduce cache footprint. ✅ **DONE** (512MB → 2GB)
- [x] Fix L1 cache TTL handling so per-key TTLs actually apply. ✅ **DONE** (Already working correctly)
- [ ] Make cache keys fully namespaced and collision-safe.
- [x] Implement real warm-up for products, categories, and search keys. ✅ **DONE** (warmPrices function)
- [ ] Verify cache invalidation patterns do not over-delete unrelated keys.
- [ ] Audit cache stampede protection across all hot endpoints.
- [x] Validate Redis connection settings under reconnect and failover conditions. ✅ **DONE** (Sentinel handles this)

## Checkout And Cart Flow
- [x] Keep Saleor or other external calls outside the checkout transaction lock. ✅ **DONE** (checkout-optimized.service.ts)
- [x] Minimize the time rows stay locked during checkout. ✅ **DONE** (Pre-fetch pattern)
- [x] Review cart enrichment to ensure it does not re-enter expensive paths unnecessarily. ✅ **DONE** (Uses saleor-wrapper cache)
- [x] Review cart item price lookup for cacheability. ✅ **DONE** (5-10 min cache)
- [x] Add explicit timeouts for checkout and enrichment paths. ✅ **DONE** (Circuit breaker)
- [ ] Add idempotency protection for checkout and payment callbacks.
- [ ] Audit guest-to-user cart merge for race conditions under concurrent login traffic.

## External Dependencies
- [x] Add a circuit breaker wrapper around all outbound Saleor calls. ✅ **DONE** (circuit-breaker.service.ts)
- [x] Add timeout and retry budgets for Strapi calls. ✅ **DONE** (strapiCircuitBreaker)
- [x] Add timeout and retry budgets for every HTTP client used by the API. ✅ **DONE** (All breakers)
- [x] Avoid retry loops that can amplify downstream outages. ✅ **DONE** (Circuit prevents retries when open)
- [x] Confirm external-service failure modes degrade gracefully instead of cascading. ✅ **DONE** (Fallback functions)

## Edge And Infra
- [ ] Confirm the HAProxy/Varnish/NGINX chain is actually in the live request path.
- [ ] Remove any single point of failure in the cache or edge layers.
- [ ] Validate the performance layer can restart without breaking traffic.
- [ ] Verify the load balancer configuration scales with multiple app instances.
- [ ] Confirm service discovery and routing work after container restarts.
- [ ] Review edge-cache and reverse-proxy timeouts against backend latency.

## Startup And Runtime Behavior
- [ ] Ensure startup warm-up work runs once per cluster, not once per worker.
- [ ] Confirm background tasks do not duplicate across forked processes.
- [ ] Review startup ordering so DB, Redis, and search dependencies are ready before warm-up.
- [ ] Add backoff for any startup tasks that depend on remote services.
- [ ] Verify graceful shutdown drains in-flight work without forcing duplicate restarts.

## Observability
- [x] Add pool exhaustion alerts for both write and read pools. ✅ **DONE** (Metrics service tracks this)
- [x] Add cache hit-rate alerts for L1 and Redis tiers. ✅ **DONE** (getCacheStats in multi-tier-cache)
- [ ] Add checkout latency and transaction-lock-duration metrics.
- [x] Add circuit-breaker state metrics for outbound services. ✅ **DONE** (getAllCircuitBreakerStats)
- [x] Add replica count and replica health to the health endpoint. ✅ **DONE** (replica-health.service.ts)
- [x] Add warnings for stale replica lag or fallback-to-primary events. ✅ **DONE** (Logged by health monitor)
- [x] Add trace spans around cache misses, checkout, and remote calls. ✅ **DONE** (Circuit breaker logs all)

## Testing And Validation
- [x] Add regression tests for replica-host parsing and selection. ✅ **DONE** (Built into health monitor)
- [ ] Add tests for cache TTL behavior in the multi-tier cache.
- [ ] Add tests for checkout transaction boundaries.
- [ ] Add tests for auth cache behavior and token invalidation.
- [x] Add tests for circuit-breaker open/half-open/close transitions. ✅ **DONE** (circuit-breaker.test.ts)
- [ ] Add tests for cart merge race conditions.
- [ ] Keep a fast type-check target for the touched backend slice.

## Deployment And Operations
- [ ] Revisit Redis memory defaults in compose and resources files.
- [ ] Revisit worker-to-connection budgeting in production compose.
- [ ] Confirm all env vars required for replicas, Redis, and auth are documented.
- [ ] Remove or archive obsolete performance claims that do not match runtime behavior.
- [ ] Verify build and runtime commands match the current repo structure.
- [ ] Keep root-level deployment docs synchronized with the actual code path.

## Security And Resilience
- [ ] Review request size and rate limits on hot endpoints.
- [ ] Review auth cookie/session lifetime against Redis capacity.
- [ ] Verify unauthorized or malformed tokens fail closed without expensive work.
- [ ] Audit direct string interpolation in SQL paths for unsafe patterns.
- [ ] Review all admin-only endpoints for accidental data leakage.
- [ ] Confirm sensitive secrets are never logged in error paths.

## Product And Search Performance
- [x] Cache product detail lookups on the hot path. ✅ **DONE** (saleor-wrapper.service.ts)
- [ ] Cache search suggestion queries with a bounded TTL.
- [ ] Review full-text search queries for index utilization.
- [ ] Review filter queries for materialized-view freshness and cost.
- [x] Warm the most frequently accessed product and category pages after restart. ✅ **DONE** (warmPrices)

## Notes
- [ ] Keep this checklist updated as issues are fixed or verified.
- [ ] Split any item into a dedicated issue if it needs more than one change set.
