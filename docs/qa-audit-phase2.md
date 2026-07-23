# Phase 2 — Deep QA Audit: 44 Critical/High-Risk Routes

**Auditor:** MiMoCode QA Agent  
**Date:** 2026-07-23  
**Scope:** Auth, Cart, Checkout, Payment, Orders, Admin, Wallet, Reconciliation  
**Excluded:** Health checks, Search, Blog, SEO, Layout (Phase 1 — done)

---

## Risk Legend

| Level | Meaning |
|-------|---------|
| 4 | Financial loss or user data leak |
| 5 | Entire store goes down or money is lost |

---

## 1. Auth — Registration & Login (6 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 1 | `POST /api/auth/register` | 4 | **Duplicate email race condition:** 10 concurrent requests with same email — do we get 1 success + 9 conflicts, or duplicates? | `const results = await Promise.all(Array.from({length:10}, () => fetch(`${API}/auth/register`, {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({email:'race@test.com',password:'Test1234!'})}))); expect(results.filter(r=>r.status===201).length).toBe(1);` | `201` × 1, `409` × 9. Zero duplicate DB rows. |
| 2 | `POST /api/auth/login` | 5 | **Brute force + timing attack:** 100 wrong passwords — does rate limit kick in? Does response time leak valid email existence? | `const times = []; for(let i=0;i<10;i++){const s=Date.now(); await fetch(`${API}/auth/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:'victim@test.com',password:'wrong'+i})}); times.push(Date.now()-s);} const avg=time; // should be constant` | After 5 attempts: `429`. All response times within 50ms of each other (no timing leak). |
| 3 | `POST /api/auth/login` | 5 | **Credential stuffing with SQL injection:** Login with `email: "' OR 1=1 --"` | `const res = await fetch(`${API}/auth/login`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:"' OR 1=1 --", password:"x"})}); expect(res.status).toBe(401);` | `401` with generic "Invalid email or password." — no SQL error, no user enumeration. |
| 4 | `POST /api/auth/logout` | 4 | **Logout doesn't clear cookies:** After logout, can the old refresh token still be used? | `const login = await fetch(\`${API}/auth/login\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:'test@test.com',password:'Test1234!'}), redirect:'manual'}); const cookies = login.headers.getSetCookie(); await fetch(\`${API}/auth/logout\`, {method:'POST', headers:{Cookie:cookies.join('; ')}}); const refresh = await fetch(\`${API}/auth/refresh\`, {method:'POST', headers:{Cookie:cookies.join('; ')}}); expect(refresh.status).toBe(401);` | `200` on logout, then `401` on refresh with old token. Session must be deleted from DB. |
| 5 | `POST /api/auth/refresh` | 5 | **Token farming:** Use one refresh token to generate 100 access tokens in parallel | `const refreshCookie = 'refreshToken=<valid-token>'; const results = await Promise.all(Array.from({length:100}, () => fetch(\`${API}/auth/refresh\`, {method:'POST', headers:{Cookie:refreshCookie}}))); const ok = results.filter(r=>r.status===200); expect(ok.length).toBeLessThanOrEqual(10);` | After 10 requests/minute: `429`. After 30/hour: session revoked + `429`. |
| 6 | `POST /api/auth/verify-email` | 4 | **Token replay:** Use same verification token twice — second time must fail | `const token = '<valid-jwt>'; await fetch(\`${API}/auth/verify-email\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({token})}); const res2 = await fetch(\`${API}/api/auth/verify-email\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({token})}); expect(res2.status).toBe(400);` | First: `200`. Second: `400` "already been used." |

---

## 2. Auth — Phone & OAuth (4 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 7 | `POST /api/auth/phone/register` | 4 | **Invalid verification code:** Register with wrong SMS code | `const res = await fetch(\`${API}/auth/phone/register\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({phone:'+9891234567890',code:'000000',password:'Test1234!',deviceId:'test'})}); expect(res.status).toBe(400);` | `400` "Invalid or expired verification code." No user created. |
| 8 | `POST /api/auth/phone/login` | 5 | **Phone number enumeration:** Wrong password returns same error as non-existent phone | `const r1 = await fetch(\`${API}/auth/phone/login\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({phone:'+9891234567890',password:'wrong',deviceId:'x'})}); const r2 = await fetch(\`${API}/auth/phone/login\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({phone:'+9899999999999',password:'wrong',deviceId:'x'})}); expect((await r1.json()).message).toBe((await r2.json()).message);` | Both return identical `"Invalid email or password."` message. |
| 9 | `POST /api/auth/phone/send-code` | 3 | **SMS bombing:** Send 50 code requests to same number | `const results = await Promise.all(Array.from({length:50}, () => fetch(\`${API}/auth/phone/send-code\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({phone:'+9891234567890'})}))); expect(results.filter(r=>r.status===429).length).toBeGreaterThan(0);` | Rate limit kicks in after ~3 attempts (codeRequestLimiter: 3/hour). |
| 10 | `POST /api/auth/first-admin` | 5 | **Admin takeover:** Call first-admin when admin already exists | `const res = await fetch(\`${API}/auth/first-admin\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({email:'hacker@evil.com',password:'hacker1234'})}); expect([400,403]).toContain(res.status);` | `403` if admin exists. Must NOT create second admin. |

---

## 3. Auth — Profile & Session (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 11 | `GET /api/auth/me` | 4 | **Stolen token access:** Use expired or tampered token | `const jwt = require('jsonwebtoken'); const fake = jwt.sign({userId:'x',roles:['admin']}, 'wrong-secret', {expiresIn:'1m'}); const res = await fetch(\`${API}/auth/me\`, {headers:{Authorization:\`Bearer \${fake}\`}}); expect(res.status).toBe(401);` | `401` — token signed with wrong secret is rejected. |
| 12 | `POST /api/auth/complete-profile` | 4 | **Mass assignment:** Send extra fields like `role: 'admin'` in profile completion | `const res = await fetch(\`${API}/auth/complete-profile\`, {method:'POST', headers:{'Content-Type':'application/json', Authorization:\`Bearer <valid-token>\`}, body:JSON.stringify({firstName:'test',lastName:'user',role:'admin'})}); // role should be ignored` | `200` — but `role` field must NOT be updated. Profile only updates allowed fields. |

---

## 4. Cart — Item Management (6 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 13 | `POST /api/cart/items` | 4 | **Negative quantity:** Add item with `quantity: -5` | `const res = await fetch(\`${API}/cart/items\`, {method:'POST', headers:{'Content-Type':'application/json',Cookie:'guestId=test-123'}, body:JSON.stringify({variantId:'v1',quantity:-5})}); expect([400,200]).toContain(res.status); // check DB: qty must not be negative` | Either `400` or item not added. Cart total must not go negative. |
| 14 | `POST /api/cart/items` | 4 | **Massive quantity:** Add item with `quantity: 999999` — does it bypass inventory? | `const res = await fetch(\`${API}/cart/items\`, {method:'POST', headers:{'Content-Type':'application/json',Cookie:'guestId=test-456'}, body:JSON.stringify({variantId:'v1',quantity:999999})}); // even if 200, checkout should fail if no stock` | `200` (cart allows), but checkout must validate stock. |
| 15 | `DELETE /api/cart/items/:variantId` | 3 | **Cart theft:** User A tries to delete items from User B's cart by guessing variantId | `const res = await fetch(\`${API}/cart/items/wrong-variant\`, {method:'DELETE', headers:{Cookie:'guestId=attacker-cart'}}); // should only affect attacker's cart` | `200` — but only affects the requesting user's cart. Other carts untouched. |
| 16 | `POST /api/cart/migrate` | 4 | **Guest cart merge race:** Two concurrent migrate requests for same user | `const promises = Array.from({length:5}, () => fetch(\`${API}/cart/migrate\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <token>\`,Cookie:'guestId=guest-merge-test'}, body:JSON.stringify({})})); const results = await Promise.all(promises); // all should succeed, items merged correctly` | All `200`. Items from guest cart merged into user cart. No duplicate items. |
| 17 | `POST /api/cart/clear` | 3 | **Clear other user's cart:** Can User A clear User B's cart? | `const res = await fetch(\`${API}/cart/clear\`, {method:'POST', headers:{Cookie:'guestId=victim-cart-id'}}); // must only clear the caller's cart` | `200` — but only the caller's cart is cleared. |
| 18 | `POST /api/cart/checkout` | 5 | **Empty cart checkout:** Try to checkout with empty cart | `const res = await fetch(\`${API}/cart/checkout\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <token>\`,Cookie:'guestId=empty-cart'}, body:JSON.stringify({})}); expect(res.status).toBe(400);` | `400` "Cart is empty." No order created. |

---

## 5. Payment — Checkout Flow (6 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 19 | `POST /api/payments/checkout` | 5 | **Price manipulation:** Send `shippingCost: -10000` to reduce total | `const res = await fetch(\`${API}/payments/checkout\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <token>\`,Cookie:'guestId=price-test'}, body:JSON.stringify({gatewaySlug:'mock',shippingCost:-10000})}); // shippingCost should be clamped to >= 0` | `200` — but `shippingCost` is clamped to `Math.max(0, ...)`. Total cannot go below subtotal. |
| 20 | `POST /api/payments/checkout` | 5 | **Race condition double-payment:** Send 2 checkout requests simultaneously with same `clientReferenceId` | `const ref = 'idem-'+Date.now(); const results = await Promise.all([ fetch(\`${API}/payments/checkout\`, {method:'POST', headers:{'Content-Type':'application/json',Cookie:'guestId=race-test'}, body:JSON.stringify({gatewaySlug:'mock',clientReferenceId:ref})}), fetch(\`${API}/payments/checkout\`, {method:'POST', headers:{'Content-Type':'application/json',Cookie:'guestId=race-test'}, body:JSON.stringify({gatewaySlug:'mock',clientReferenceId:ref})}) ]); const orders = results.filter(r=>r.status===200); expect(orders.length).toBe(1); // or both 200 but same orderId` | Both return same `orderId` (idempotent). Only ONE order created in DB. |
| 21 | `GET /api/payments/callback/:gatewaySlug` | 5 | **Replay callback:** Send same successful callback twice — should not create second order | `const txId = '<valid-tx>'; await fetch(\`${API}/payments/callback/mock?txId=${txId}&status=success\`); const res2 = await fetch(\`${API}/payments/callback/mock?txId=${txId}&status=success\`); // second callback should be idempotent` | First: processes payment. Second: returns cached result, no double charge, no duplicate order. |
| 22 | `POST /api/payments/callback/:gatewaySlug` | 5 | **Fake callback from attacker:** Forge a POST callback claiming payment succeeded | `const res = await fetch(\`${API}/payments/callback/zarinpal\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({txId:'fake-tx',Status:'OK',Authority:'fake-auth'})}); // gateway should verify with ZarinPal API, not trust body` | `400` or `404` — gateway verification fails because ZarinPal API rejects the fake authority. Order must NOT be marked as paid. |
| 23 | `POST /api/payments/webhook/:gatewaySlug` | 5 | **Webhook spoofing:** Send fake webhook without gateway signature | `const res = await fetch(\`${API}/payments/webhook/zarinpal\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({txId:'x',status:'success'})}); // webhook must verify with gateway, not trust body blindly` | Gateway verification must fail. No order status change. |
| 24 | `GET /api/payments/status/:txId` | 4 | **Access other user's transaction:** User A queries User B's txId | `const res = await fetch(\`${API}/payments/status/<user-b-txid>\`, {headers:{Authorization:\`Bearer <user-a-token>\`}}); // must check tx belongs to user or be admin` | `404` or `403` — must NOT return User B's payment details. |

---

## 6. Payment — Gateway Integration (2 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 25 | `POST /api/payments/initiate` | 4 | **Initiate payment for non-existent order:** orderId doesn't exist | `const res = await fetch(\`${API}/payments/initiate\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <token>\`}, body:JSON.stringify({orderId:'00000000-0000-0000-0000-000000000000',gatewayId:'mock'})}); expect(res.status).toBe(400);` | `400` "Order not found." No payment transaction created. |
| 26 | `GET /api/payments/redirect/:txId` | 4 | **Redirect with tampered gateway param:** `?gateway=zarinpal` but txId belongs to `mock` gateway | `const res = await fetch(\`${API}/payments/redirect/<mock-txid>?gateway=zarinpal\`, {redirect:'manual'}); // callback should use the txId's actual gateway, not the query param` | Should use txId's actual gateway from DB, not the query param. If mismatch, return error. |

---

## 7. Orders — CRUD (5 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 27 | `GET /api/orders` | 4 | **Access other user's orders:** User A lists orders, should only see own | `const res = await fetch(\`${API}/orders\`, {headers:{Authorization:\`Bearer <user-a-token>\`}); const data = await res.json(); data.orders.forEach(o => expect(o.userId).toBe(userA.id));` | Only returns orders where `user_id = currentUser.id`. |
| 28 | `GET /api/orders/:id` | 4 | **IDOR — read other user's order:** User A fetches User B's order UUID | `const res = await fetch(\`${API}/orders/<user-b-order-uuid>\`, {headers:{Authorization:\`Bearer <user-a-token>\`}); expect([404,403]).toContain(res.status);` | `404` or `403`. Must NOT return User B's order data. |
| 29 | `DELETE /api/orders/:id` | 5 | **Cancel paid order:** Cancel an order that's already paid — should this be allowed? | `const res = await fetch(\`${API}/orders/<paid-order-uuid>\`, {method:'DELETE', headers:{Authorization:\`Bearer <token>\`}); // paid orders should not be cancellable without refund` | Either `400` "Cannot cancel paid order" or requires refund first. |
| 30 | `DELETE /api/orders/:id` | 5 | **Cancel other user's order:** User A cancels User B's order | `const res = await fetch(\`${API}/orders/<user-b-order>\`, {method:'DELETE', headers:{Authorization:\`Bearer <user-a-token>\`}); expect([403,404]).toContain(res.status);` | `403` or `404`. Order must NOT be cancelled. |
| 31 | `PATCH /api/orders/:id/status` | 5 | **Admin role escalation:** Customer tries to change order status | `const res = await fetch(\`${API}/orders/<order-id>/status\`, {method:'PATCH', headers:{'Content-Type':'application/json',Authorization:\`Bearer <customer-token>\`}, body:JSON.stringify({status:'shipped'})}); expect([403,404]).toContain(res.status);` | `403` — customers cannot change order status. Only admins. |

---

## 8. Admin — System & Payments (7 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 32 | `POST /api/admin/payments/refund/:txId` | 5 | **Customer tries to refund:** Non-admin token on refund endpoint | `const res = await fetch(\`${API}/admin/payments/refund/<tx-id>\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <customer-token>\`}, body:JSON.stringify({amount:100})}); expect([403,401]).toContain(res.status);` | `403` — customer cannot issue refunds. |
| 33 | `POST /api/admin/system/restart/:service` | 5 | **Customer restarts production service:** Non-admin token | `const res = await fetch(\`${API}/admin/system/restart/custom-api\`, {method:'POST', headers:{Authorization:\`Bearer <customer-token>\`}); expect([403,401]).toContain(res.status);` | `403` — only admins can restart services. |
| 34 | `POST /api/admin/system/backups` | 5 | **Trigger backup flood:** Admin creates 100 backups rapidly | `const results = await Promise.all(Array.from({length:10}, () => fetch(\`${API}/admin/system/backups\`, {method:'POST', headers:{Authorization:\`Bearer <admin-token>\`}))); // MAX_BACKUPS=10, oldest should be deleted` | All `200`. But only 10 backups exist — oldest deleted when limit exceeded. |
| 35 | `DELETE /api/admin/system/backups/:id` | 5 | **Delete backup with wrong ID:** Try to delete non-existent backup | `const res = await fetch(\`${API}/admin/system/backups/nonexistent\`, {method:'DELETE', headers:{Authorization:\`Bearer <admin-token>\`}); expect(res.status).toBe(404);` | `404` — backup not found. |
| 36 | `POST /api/admin/system/db/query` | 5 | **SQL injection via admin DB query endpoint:** `DROP TABLE users` | `const res = await fetch(\`${API}/admin/system/db/query\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <admin-token>\`}, body:JSON.stringify({query:'DROP TABLE users;--'})}); // should NOT execute destructive SQL` | Should reject non-SELECT queries, or at minimum log and require confirmation. If it executes: `500` or query blocked. |
| 37 | `GET /api/admin/payments/gateways` | 3 | **Customer tries to list gateways with config (API keys):** | `const res = await fetch(\`${API}/admin/payments/gateways\`, {headers:{Authorization:\`Bearer <customer-token>\`}); expect([403,401]).toContain(res.status);` | `403` — customer cannot see gateway configs with API keys. |
| 38 | `POST /api/admin/payments/gateways` | 5 | **Create gateway with malicious config:** SQL injection via config JSON | `const res = await fetch(\`${API}/admin/payments/gateways\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <admin-token>\`}, body:JSON.stringify({slug:'test',name:'test',config:{merchantId:"'; DROP TABLE payment_gateways;--"}})); // config should be stored as JSON, not executed` | `201` — config stored as JSONB, no SQL execution. |

---

## 9. Wallet & Tickets (3 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 39 | `POST /api/wallet/debit` | 5 | **Negative debit (credit via debit):** Send `amount: -100` to add money | `const res = await fetch(\`${API}/wallet/debit\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <token>\`}, body:JSON.stringify({amount:-100,description:'hack'})}); expect([400,422]).toContain(res.status);` | `400` — amount must be positive. Balance must NOT increase. |
| 40 | `POST /api/wallet/debit` | 5 | **Debit more than balance:** User has $50, tries to debit $1000 | `const res = await fetch(\`${API}/wallet/debit\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <token>\`}, body:JSON.stringify({amount:1000,description:'overdraft'})}); expect([400,422]).toContain(res.status);` | `400` or `422` "Insufficient balance." Balance unchanged. |
| 41 | `POST /api/tickets/:id/assign` | 4 | **Customer assigns ticket to themselves (escalation):** Non-admin tries to assign | `const res = await fetch(\`${API}/tickets/<ticket-id>/assign\`, {method:'POST', headers:{'Content-Type':'application/json',Authorization:\`Bearer <customer-token>\`}, body:JSON.stringify({agentId:'<customer-own-id>'})}); expect([403,401]).toContain(res.status);` | `403` — only admins can assign tickets. |

---

## 10. Reconciliation & Webhooks (3 routes)

| # | Route | Risk | Threat Scenario | Test Code | Expected Result |
|---|-------|------|-----------------|-----------|-----------------|
| 42 | `GET /api/reconciliation` | 4 | **Customer accesses reconciliation data:** Non-admin token | `const res = await fetch(\`${API}/reconciliation\`, {headers:{Authorization:\`Bearer <customer-token>\`}); expect([403,401]).toContain(res.status);` | `403` — stuck order amounts and retry counts must not leak to customers. |
| 43 | `POST /api/reconciliation/retry/:orderId` | 5 | **Retry non-existent order:** Admin retries an order that's not stuck | `const res = await fetch(\`${API}/reconciliation/retry/00000000-0000-0000-0000-000000000000\`, {method:'POST', headers:{Authorization:\`Bearer <admin-token>\`}); expect(res.status).toBe(404);` | `404` "Order not found in stuck orders list." No side effects. |
| 44 | `POST /api/webhooks/saleor/product` | 4 | **Fake Saleor webhook:** Send product webhook without valid signature | `const res = await fetch(\`${API}/webhooks/saleor/product\`, {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({event:'product_created',data:{id:'fake'}}}); // should verify webhook secret` | Should reject if signature invalid. Must NOT refresh cache with fake data. |

---

## Summary

| Category | Routes | Risk 4 | Risk 5 |
|----------|--------|--------|--------|
| Auth — Registration & Login | 6 | 2 | 4 |
| Auth — Phone & OAuth | 4 | 2 | 2 |
| Auth — Profile & Session | 2 | 2 | 0 |
| Cart — Item Management | 6 | 3 | 1 |
| Payment — Checkout Flow | 6 | 2 | 4 |
| Payment — Gateway | 2 | 2 | 0 |
| Orders — CRUD | 5 | 2 | 3 |
| Admin — System & Payments | 7 | 1 | 6 |
| Wallet & Tickets | 3 | 1 | 2 |
| Reconciliation & Webhooks | 3 | 1 | 1 |
| **TOTAL** | **44** | **17** | **27** |

### Top 5 Most Critical to Fix Before Launch

| # | Route | Threat | Impact | Fix |
|---|-------|--------|--------|-----|
| 1 | `POST /api/payments/checkout` | Price manipulation via negative shippingCost | Money loss | Already clamped with `Math.max(0, ...)` — verify |
| 2 | `POST /api/payments/callback/:gatewaySlug` | Fake callback → mark unpaid order as paid | Revenue fraud | Gateway must verify with provider API, not trust body |
| 3 | `POST /api/auth/first-admin` | Create second admin after setup | Full system takeover | Must reject if any admin exists |
| 4 | `POST /api/wallet/debit` | Negative amount = credit fraud | Balance manipulation | Validate amount > 0 server-side |
| 5 | `POST /api/admin/system/db/query` | SQL injection via admin endpoint | Full DB destruction | Restrict to SELECT only, or remove entirely |
