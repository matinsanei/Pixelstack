# Phase 1 — Deep QA Audit: 50 Low-Priority Routes

**Auditor:** MiMoCode QA Agent  
**Date:** 2026-07-23  
**Scope:** Health checks, public low-risk, internal monitoring, CRUD non-critical  
**Excluded:** Admin, Payment, Cart, Checkout, Auth, Order routes (Phase 2)

---

## Risk Legend

| Level | Meaning |
|-------|---------|
| 1 | If it breaks, nothing happens |
| 2 | If it breaks, minor UX issue or data inconsistency |
| 3 | If it breaks, feature unavailable or potential data leak |

---

## 1. Health Checks (5 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 1 | `GET /health` | 1 | No input to attack — but what if DB is down? | `curl http://localhost:3000/health` | `200 { status: "ok", ... }` even if DB is down (degraded mode) |
| 2 | `GET /health/detailed` | 2 | Information leak — exposes DB version, memory, uptime to anyone | `curl http://localhost:3000/health/detailed` | In production: should be **403** or return minimal info. In dev: full JSON with DB, Redis, memory stats. **Verify no credentials leak.** |
| 3 | `GET /health/ready` | 1 | Kubernetes probe — must not crash under load | `for i in $(seq 1 100); do curl -s -o /dev/null -w "%{http_code}" http://localhost:3000/health/ready & done; wait` | All 100 requests return `200` or `503` (never 500) |
| 4 | `GET /health/live` | 1 | Liveness probe — must always respond | `ab -n 500 -c 50 http://localhost:3000/health/live` | `200` for all 500 requests, no timeouts |
| 5 | `GET /metrics` | 2 | Prometheus endpoint — if exposed publicly, leaks internals | `curl http://localhost:3000/metrics` | Returns Prometheus text format. **Verify no auth token or PII in metrics labels.** |

---

## 2. Search & Suggestions (1 route)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 6 | `GET /api/search/suggestions?q=<script>alert(1)</script>` | 2 | XSS in search query — does the response reflect unsanitized input? | `curl 'http://localhost:3000/api/search/suggestions?q=<script>alert(1)</script>'` | `200` with empty or safe results. Response must NOT contain `<script>` tags. Verify `Content-Type: application/json`. |

---

## 3. Blog (3 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 7 | `GET /api/blog` | 1 | Empty DB — does it crash or return empty? | `curl http://localhost:3000/api/blog` | `200 { posts: [], total: 0 }` or `200 []` — never 500 |
| 8 | `GET /api/blog/nonexistent-slug` | 1 | Path traversal via slug: `../../etc/passwd` | `curl 'http://localhost:3000/api/blog/../../etc/passwd'` | `404` — no file contents leaked |
| 9 | `GET /api/blog/<script>alert(1)</script>` | 2 | XSS in slug parameter | `curl 'http://localhost:3000/api/blog/<script>alert(1)</script>'` | `404` with safe JSON error, no reflected HTML |

---

## 4. SEO (1 route)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 10 | `GET /api/seo/structured-data?type=<script>&id=1` | 2 | XSS + injection in query params | `curl 'http://localhost:3000/api/seo/structured-data?type=<script>alert(1)</script>&id=1'` | `400` validation error — `type` must be one of `product/article/category/organization` |
| 11 | `GET /api/seo/structured-data?type=product` | 1 | Missing required `id` param | `curl 'http://localhost:3000/api/seo/structured-data?type=product'` | `400` — id is required for non-organization types |

---

## 5. Filters (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 12 | `GET /api/filters/metadata` | 1 | Empty body / no params — graceful degradation | `curl http://localhost:3000/api/filters/metadata` | `200` with empty or default filters, never 500 |
| 13 | `POST /api/filters/metadata` | 2 | Massive JSON body (10MB) — memory exhaustion | `dd if=/dev/zero bs=1M count=10 \| curl -X POST -H 'Content-Type: application/json' -d @- http://localhost:3000/api/filters/metadata` | `413 Payload Too Large` or `400` — must NOT consume 10MB of server memory |

---

## 6. Layout (3 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 14 | `GET /api/layout/nonexistent-page` | 1 | Non-existent slug — does it crash? | `curl http://localhost:3000/api/layout/this-page-does-not-exist-xyz` | `404` or `200` with empty layout — never 500 |
| 15 | `GET /api/layout/product/<script>alert(1)</script>` | 2 | XSS in product slug | `curl 'http://localhost:3000/api/layout/product/<script>alert(1)</script>'` | `404` or safe JSON — no reflected script |
| 16 | `GET /api/layout/animated-badge/<img/src/onerror=alert(1)>` | 2 | XSS in card slug | `curl 'http://localhost:3000/api/layout/animated-badge/<img/src/onerror=alert(1)>'` | `404` or safe JSON |

---

## 7. Recommendations (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 17 | `GET /api/recommendations/related/999999999` | 1 | Non-existent product ID — graceful fallback | `curl http://localhost:3000/api/recommendations/related/999999999` | `200` with empty array `[]` or `404` — never 500 |
| 18 | `GET /api/recommendations/suggestions` | 1 | No user context — anonymous suggestions | `curl http://localhost:3000/api/recommendations/suggestions` | `200` with generic suggestions or empty array |

---

## 8. Bento Categories (1 route)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 19 | `GET /api/bento-categories` | 1 | Empty DB — does it crash? | `curl http://localhost:3000/api/bento-categories` | `200` with empty array — never 500 |

---

## 9. Suggestions (1 route)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 20 | `GET /api/suggestions/for-me` | 2 | No auth token — should return 401, not crash | `curl http://localhost:3000/api/suggestions/for-me` | `401 Unauthorized` |
| 21 | `GET /api/suggestions/for-me` (with invalid token) | 2 | Malformed Bearer token | `curl -H 'Authorization: Bearer garbage-token' http://localhost:3000/api/suggestions/for-me` | `401 Unauthorized` |

---

## 10. Internal — Metrics (3 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 22 | `GET /internal/metrics/health` | 3 | No auth — should be admin-only | `curl http://localhost:3000/internal/metrics/health` | `401 Unauthorized` (no token) |
| 23 | `GET /internal/metrics/performance` | 3 | No auth — should be admin-only | `curl http://localhost:3000/internal/metrics/performance` | `401 Unauthorized` |
| 24 | `GET /internal/metrics/prometheus` | 3 | No auth — should be admin-only | `curl http://localhost:3000/internal/metrics/prometheus` | `401 Unauthorized` |

---

## 11. Internal — Database Monitoring (7 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 25 | `GET /api/db/health` | 3 | No auth — exposes DB internals | `curl http://localhost:3000/api/db/health` | `401 Unauthorized` |
| 26 | `GET /api/db/pool-stats` | 3 | No auth — exposes connection pool config | `curl http://localhost:3000/api/db/pool-stats` | `401 Unauthorized` |
| 27 | `GET /api/db/slow-queries` | 3 | No auth — exposes query logs | `curl http://localhost:3000/api/db/slow-queries` | `401 Unauthorized` |
| 28 | `GET /api/db/index-usage` | 3 | No auth — exposes schema info | `curl http://localhost:3000/api/db/index-usage` | `401 Unauthorized` |
| 29 | `GET /api/db/table-stats` | 3 | No auth — exposes row counts | `curl http://localhost:3000/api/db/table-stats` | `401 Unauthorized` |
| 30 | `GET /api/db/cache-stats` | 3 | No auth — exposes cache internals | `curl http://localhost:3000/api/db/cache-stats` | `401 Unauthorized` |
| 31 | `POST /api/db/explain` | 3 | SQL injection via query param — **CRITICAL even though internal** | `curl -X POST -H 'Content-Type: application/json' -d '{"query":"SELECT * FROM users; DROP TABLE users;--"}' http://localhost:3000/api/db/explain` | `401 Unauthorized` (must not reach the handler). If auth bypassed: should sanitize input, never execute destructive SQL. |
| 32 | `POST /api/db/refresh-views` | 3 | No auth — triggers DB operation | `curl -X POST http://localhost:3000/api/db/refresh-views` | `401 Unauthorized` |

---

## 12. Internal — Reconciliation (1 route)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 33 | `GET /api/reconciliation` | 3 | No auth — exposes stuck orders + amounts | `curl http://localhost:3000/api/reconciliation` | `401 Unauthorized` |

---

## 13. Addresses (7 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 34 | `GET /api/addresses` | 2 | No auth — should not list other users' addresses | `curl http://localhost:3000/api/addresses` | `401 Unauthorized` |
| 35 | `POST /api/addresses` | 2 | Massive payload — memory exhaustion | `python3 -c "print('{\"street\":\"' + 'A'*5000000 + '\"}')" \| curl -X POST -H 'Content-Type: application/json' -d @- http://localhost:3000/api/addresses` | `413` or `400` — not 500, not OOM |
| 36 | `POST /api/addresses` | 2 | SQL injection in address fields | `curl -X POST -H 'Content-Type: application/json' -d '{"street":"\" OR 1=1 --","city":"test"}' http://localhost:3000/api/addresses` | `401` (no auth) or `400` validation error — never SQL error |
| 37 | `GET /api/addresses/nonexistent-uuid` | 2 | UUID enumeration — can user A access user B's address? | `curl -H 'Authorization: Bearer <user-a-token>' http://localhost:3000/api/addresses/<user-b-address-uuid>` | `404` or `403` — must NOT return user B's data |
| 38 | `PATCH /api/addresses/<uuid>` | 2 | Ownership bypass — update another user's address | `curl -X PATCH -H 'Authorization: Bearer <user-a-token>' -H 'Content-Type: application/json' -d '{"city":"hacked"}' http://localhost:3000/api/addresses/<user-b-address-uuid>` | `404` or `403` — address must not change |
| 39 | `DELETE /api/addresses/<uuid>` | 2 | Ownership bypass — delete another user's address | `curl -X DELETE -H 'Authorization: Bearer <user-a-token>' http://localhost:3000/api/addresses/<user-b-address-uuid>` | `404` or `403` — address must not be deleted |
| 40 | `PATCH /api/addresses/<uuid>/set-default` | 2 | Ownership bypass — set default for another user | `curl -X PATCH -H 'Authorization: Bearer <user-a-token>' http://localhost:3000/api/addresses/<user-b-address-uuid>/set-default` | `404` or `403` |

---

## 14. Tickets (10 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 41 | `GET /api/tickets/health` | 1 | Basic check | `curl http://localhost:3000/api/tickets/health` | `200 { status: "ok" }` |
| 42 | `GET /api/tickets` | 2 | No auth — should not list tickets | `curl http://localhost:3000/api/tickets` | `401 Unauthorized` |
| 43 | `POST /api/tickets` | 2 | XSS in ticket title/body | `curl -X POST -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' -d '{"title":"<script>alert(1)</script>","body":"test"}' http://localhost:3000/api/tickets` | `201` — but verify stored value is sanitized (no `<script>` in DB) |
| 44 | `GET /api/tickets/<uuid>` | 2 | Ownership bypass — read another user's ticket | `curl -H 'Authorization: Bearer <user-a-token>' http://localhost:3000/api/tickets/<user-b-ticket-uuid>` | `404` or `403` |
| 45 | `PATCH /api/tickets/<uuid>` | 2 | Ownership bypass — update another user's ticket | `curl -X PATCH -H 'Authorization: Bearer <user-a-token>' -H 'Content-Type: application/json' -d '{"title":"hacked"}' http://localhost:3000/api/tickets/<user-b-ticket-uuid>` | `404` or `403` |
| 46 | `DELETE /api/tickets/<uuid>` | 2 | Ownership bypass — delete another user's ticket | `curl -X DELETE -H 'Authorization: Bearer <user-a-token>' http://localhost:3000/api/tickets/<user-b-ticket-uuid>` | `404` or `403` |
| 47 | `GET /api/tickets/<uuid>/comments` | 2 | Ownership bypass — read comments on another user's ticket | `curl -H 'Authorization: Bearer <user-a-token>' http://localhost:3000/api/tickets/<user-b-ticket-uuid>/comments` | `404` or `403` |
| 48 | `POST /api/tickets/<uuid>/comments` | 2 | Comment injection — massive comment body | `python3 -c "print('{\"content\":\"' + 'X'*1000000 + '\"}')" \| curl -X POST -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' -d @- http://localhost:3000/api/tickets/<uuid>/comments` | `413` or `400` — not 500 |
| 49 | `POST /api/tickets/<uuid>/attachments` | 2 | Malicious file upload — executable file | `echo '<?php system($_GET["cmd"]); ?>' > shell.php && curl -X POST -H 'Authorization: Bearer <token>' -F "file=@shell.php" http://localhost:3000/api/tickets/<uuid>/attachments` | Should reject `.php` files or store with random extension. Must NOT be executable. |
| 50 | `PATCH /api/tickets/<uuid>/status` | 2 | Status manipulation — set invalid status | `curl -X PATCH -H 'Authorization: Bearer <token>' -H 'Content-Type: application/json' -d '{"status":"hacked"}' http://localhost:3000/api/tickets/<uuid>/status` | `400` — invalid status rejected |

---

## 15. Wallet (3 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 51 | `GET /api/wallet/health` | 1 | Basic check | `curl http://localhost:3000/api/wallet/health` | `200 { status: "ok" }` |
| 52 | `GET /api/wallet` | 2 | No auth — should not expose balance | `curl http://localhost:3000/api/wallet` | `401 Unauthorized` |
| 53 | `GET /api/wallet/transactions` | 2 | No auth — should not expose transaction history | `curl http://localhost:3000/api/wallet/transactions` | `401 Unauthorized` |

---

## Summary

| Category | Routes | Risk 1 | Risk 2 | Risk 3 |
|----------|--------|--------|--------|--------|
| Health Checks | 5 | 4 | 1 | 0 |
| Search | 1 | 0 | 1 | 0 |
| Blog | 3 | 2 | 1 | 0 |
| SEO | 2 | 1 | 1 | 0 |
| Filters | 2 | 1 | 1 | 0 |
| Layout | 3 | 1 | 2 | 0 |
| Recommendations | 2 | 2 | 0 | 0 |
| Bento | 1 | 1 | 0 | 0 |
| Suggestions | 2 | 0 | 2 | 0 |
| Internal Metrics | 3 | 0 | 0 | 3 |
| Internal DB | 8 | 0 | 0 | 8 |
| Internal Reconciliation | 1 | 0 | 0 | 1 |
| Addresses | 7 | 0 | 7 | 0 |
| Tickets | 10 | 1 | 9 | 0 |
| Wallet | 3 | 1 | 2 | 0 |
| **TOTAL** | **53** | **12** | **26** | **12** |

### Top 5 Threats to Fix Before Launch

| Priority | Route | Threat | Why |
|----------|-------|--------|-----|
| 1 | `POST /api/db/explain` | SQL injection via query param | Even behind auth, if auth is bypassed, this executes arbitrary SQL |
| 2 | `POST /api/tickets/<uuid>/attachments` | Malicious file upload | `.php` or `.exe` files could be stored and served |
| 3 | `POST /api/filters/metadata` | 10MB payload memory exhaustion | Single request can OOM the server |
| 4 | `GET /api/addresses/<uuid>` | UUID enumeration / IDOR | User A can access User B's addresses by guessing UUIDs |
| 5 | `GET /health/detailed` | Information leak in production | Exposes DB version, memory, uptime to unauthenticated users |
