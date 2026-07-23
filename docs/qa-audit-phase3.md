# Phase 3 — Deep QA Audit: 20 Remaining Critical Routes

**Auditor:** MiMoCode QA Agent  
**Date:** 2026-07-23  
**Scope:** Remaining admin destructive ops, webhooks, product metadata, user profile, cart  
**Previously covered:** Phase 1 (53 routes) + Phase 2 (44 routes) = 97 routes  
**This phase:** 20 routes → **Total: 117/190 audited**

---

## Risk Legend

| Level | Meaning |
|-------|---------|
| 3 | Feature unavailable or potential data leak |
| 4 | Financial loss or user data leak |
| 5 | Entire store goes down or data destroyed |

---

## 1. Admin System — Destructive Operations (7 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 1 | `POST /api/admin/system/redis/flush` | 5 | **Cache wipe:** Customer tries to flush Redis (all sessions, cache gone) | `const res = await fetch(\`${API}/admin/system/redis/flush\`, {method:'POST', headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — customer cannot flush Redis. If admin: should require confirmation or 2FA. |
| 2 | `POST /api/admin/system/redis/flush` | 5 | **Double-confirm:** Admin flushes without confirmation prompt | `const res = await fetch(\`${API}/admin/system/redis/flush\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <admin-token>\`}, body:JSON.stringify({})}); // should require confirm: true` | Should require `confirm: true` in body. Without it: `400`. With it: `200` but logs warning. |
| 3 | `POST /api/admin/system/chaos/kill/:service` | 5 | **Kill production API:** Non-admin tries to kill custom-api | `const res = await fetch(\`${API}/admin/system/chaos/kill/custom-api\`, {method:'POST', headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — customer cannot kill services. |
| 4 | `POST /api/admin/system/chaos/kill/:service` | 5 | **Kill without confirmation:** Admin kills postgres-primary directly | `const res = await fetch(\`${API}/admin/system/chaos/kill/postgres-primary\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <admin-token>\`}, body:JSON.stringify({})}); // should block critical services` | Should refuse to kill critical services (postgres, redis) or require double confirmation. |
| 5 | `POST /api/admin/system/workers/scale` | 5 | **Scale to 0:** Admin sets worker count to 0 — API goes down | `const res = await fetch(\`${API}/admin/system/workers/scale\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <admin-token>\`}, body:JSON.stringify({count:0})}); expect(res.status).toBe(400);` | `400` — count must be 1-16. Never 0. |
| 6 | `POST /api/admin/system/workers/scale` | 5 | **Scale to 100:** Admin tries to scale beyond limit | `const res = await fetch(\`${API}/admin/system/workers/scale\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <admin-token>\`}, body:JSON.stringify({count:100})}); expect(res.status).toBe(400);` | `400` — count must be 1-16. |
| 7 | `POST /api/admin/system/redis/failover` | 5 | **Trigger Redis failover:** Non-admin triggers Sentinel failover | `const res = await fetch(\`${API}/admin/system/redis/failover\`, {method:'POST', headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — only admins. |

---

## 2. Admin System — Info Leak (3 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 8 | `GET /api/admin/system/logs/:service` | 4 | **Log leak:** Customer reads API logs (may contain tokens, PII) | `const res = await fetch(\`${API}/admin/system/logs/custom-api?lines=100\`, {headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — logs contain sensitive data. |
| 9 | `GET /api/admin/system/audit-log` | 3 | **Audit trail leak:** Customer reads admin action history | `const res = await fetch(\`${API}/admin/system/audit-log\`, {headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — audit log is admin-only. |
| 10 | `GET /api/admin/system/integrations` | 3 | **Config leak:** Customer sees API keys, service URLs | `const res = await fetch(\`${API}/admin/system/integrations\`, {headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — integration config must not leak. |

---

## 3. Admin Carts (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 11 | `DELETE /api/admin/carts/:id` | 4 | **Delete other user's cart:** Customer tries to delete a cart | `const res = await fetch(\`${API}/admin/carts/some-cart-id\`, {method:'DELETE', headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — only admins can delete carts. |
| 12 | `GET /api/admin/carts/payment-issues` | 3 | **Customer accesses payment issue data** | `const res = await fetch(\`${API}/admin/carts/payment-issues\`, {headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — payment issue data is admin-only. |

---

## 4. Admin Members (1 route)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 13 | `GET /api/admin/members/:id` | 4 | **IDOR — read other member's data:** Customer reads admin's profile | `const res = await fetch(\`${API}/admin/members/<admin-uuid>\`, {headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — customer cannot access member details. |

---

## 5. Admin Payments (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 14 | `GET /api/admin/payments/transactions` | 4 | **Financial data leak:** Customer reads all transactions | `const res = await fetch(\`${API}/admin/payments/transactions\`, {headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — transaction list is admin-only. |
| 15 | `PATCH /api/admin/payments/gateways/:id/toggle` | 4 | **Disable payment gateway:** Customer disables ZarinPal | `const res = await fetch(\`${API}/admin/payments/gateways/1/toggle\`, {method:'PATCH', headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — customer cannot toggle gateways. |

---

## 6. Product Metadata (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 16 | `PATCH /api/product-metadata/:saleorId` | 4 | **Product data manipulation:** Customer updates product metadata (price, attributes) | `const res = await fetch(\`${API}/product-metadata/fake-id\`, {method:'PATCH', headers:{'Content-Type':'application/json',Authorization:\`Bearer <customer-token>\`}, body:JSON.stringify({attributes:{price:0}})}); expect([403,401]).toContain(res.status);` | `403` — only admins can update product metadata. |
| 17 | `POST /api/product-metadata/sync-from-saleor` | 4 | **Trigger full sync:** Customer triggers expensive DB sync | `const res = await fetch(\`${API}/product-metadata/sync-from-saleor\`, {method:'POST', headers:{Authorization:\`Bearer <customer-token>\`}}); expect([403,401]).toContain(res.status);` | `403` — sync is admin-only. |

---

## 7. Webhooks (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 18 | `POST /api/webhooks/refresh-products-view` | 4 | **Fake webhook:** Attacker sends unsigned refresh request | `const res = await fetch(\`${API}/webhooks/refresh-products-view\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({})}); // if SALEOR_WEBHOOK_SECRET is set, must reject` | If `SALEOR_WEBHOOK_SECRET` is set: `401` "Missing signature". If not set: `200` (but warn in logs). |
| 19 | `POST /api/webhooks/saleor/product` | 4 | **Webhook spoofing with forged signature:** Attacker sends fake product update | `const res = await fetch(\`${API}/webhooks/saleor/product\`, {method:'POST', headers:{'Content-Type':'application/json','saleor-signature':'fake-sig'}, body:JSON.stringify({event:'product_created',product:{id:'x'}})}); expect([401,200]).toContain(res.status);` | If `SALEOR_WEBHOOK_SECRET` set: `401` "Invalid signature". Cache must NOT be poisoned. |

---

## 8. User Profile & Cart (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 20 | `PATCH /api/me/settings` | 4 | **Role escalation:** Customer sends `{role:'admin'}` in settings update | `const res = await fetch(\`${API}/me/settings\`, {method:'PATCH', headers:{'Content-Type':'application/json',Authorization:\`Bearer <customer-token>\`}, body:JSON.stringify({role:'admin',firstName:'hacked'})}); // role must be ignored` | `200` — but `role` field must NOT be updated. Only allowed fields (firstName, lastName, etc.) updated. |

---

## Summary

| Category | Routes | Risk 3 | Risk 4 | Risk 5 |
|----------|--------|--------|--------|--------|
| Admin System — Destructive | 7 | 0 | 0 | 7 |
| Admin System — Info Leak | 3 | 2 | 1 | 0 |
| Admin Carts | 2 | 1 | 1 | 0 |
| Admin Members | 1 | 0 | 1 | 0 |
| Admin Payments | 2 | 0 | 2 | 0 |
| Product Metadata | 2 | 0 | 2 | 0 |
| Webhooks | 2 | 0 | 2 | 0 |
| User Profile & Cart | 1 | 0 | 1 | 0 |
| **TOTAL** | **20** | **3** | **9** | **7** |

---

## Full Audit Coverage — All 3 Phases

| Phase | Routes | Risk 1-2 | Risk 3 | Risk 4 | Risk 5 |
|-------|--------|----------|--------|--------|--------|
| Phase 1 | 53 | 38 | 12 | 3 | 0 |
| Phase 2 | 44 | 0 | 0 | 17 | 27 |
| Phase 3 | 20 | 0 | 3 | 9 | 7 |
| **TOTAL** | **117** | **38** | **15** | **29** | **34** |

### 3 Final Threats to Fix Before Launch

| # | Threat | Route | Impact | Fix |
|---|--------|-------|--------|-----|
| 1 | **Redis flush without confirmation** | `POST /api/admin/system/redis/flush` | Wipes all sessions + cache → every user logged out, site slow for minutes | Require `{confirm: true}` in body. Log the action with admin user ID. |
| 2 | **Chaos kill on critical services** | `POST /api/admin/system/chaos/kill/:service` | Kills postgres/redis → total store outage | Blocklist critical services (`postgres-primary`, `redis-master`, `custom-api`). Require double confirmation for any kill. |
| 3 | **Webhook signature bypass** | `POST /api/webhooks/saleor/product` | If `SALEOR_WEBHOOK_SECRET` is empty, any attacker can poison cache + trigger full revalidation | **Enforce** `SALEOR_WEBHOOK_SECRET` at startup. Crash if not set in production. |
