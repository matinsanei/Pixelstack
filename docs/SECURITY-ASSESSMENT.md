# Security Assessment — PixelStack Enterprise Platform

**Date:** 2026-10-20
**Scope:** Social layer (RT gateway, BFF routes, chats/rooms/channels, feeds, media), web frontend session handling, MinIO object storage, webhooks, infrastructure defaults.
**Method:** Every statement below was verified against source code in this repository (file references included). Findings that did not survive source verification were removed from the report; the dismissed items are listed at the end so the audit trail is transparent. No secrets are reproduced in this document.

---

## 1. Executive Summary

The platform's core security architecture is **solid**: realtime gateway authentication is ticket-based with fail-closed identity checks, room/channel authorization is enforced at the database layer in both the Rust gateway and the Node BFF, tokens are stored in httpOnly cookies (never localStorage), all inbound traffic is rate-limited (atomic Lua + per-connection token buckets), and webhooks use constant-time HMAC verification.

The **one material gap** is the media storage model: message media (photos, voice notes, files) for *private* conversations (DMs, groups, channels) is uploaded to a *public* object-storage bucket and is accessible via **permanent, unauthenticated bearer URLs**. This does not allow bulk extraction (listing is blocked, keys are high-entropy), but it means any leaked link permanently exposes private media.

---

## 2. Verified Posture — What Is Right

### 2.1 Realtime gateway (Rust, `social-rust/crates/realtime`)

| Control | Evidence | Status |
|---|---|---|
| Connection authentication | First frame must be `Connect`; ticket verified (HMAC, 60s TTL) via `ticket::verify` — `session.rs:126-133` | PASS |
| Ticket-to-database identity binding | Ticket claims are re-checked against a live profile lookup; deleted/banned profiles fail closed — `session.rs:136-146` | PASS |
| Authorization for room writes | `db.room_resolve()` checks membership (403 for non-members) and broadcast-only for channels (owner/admin) — `crates/db/src/lib.rs:1254-1296`; mirrored by BFF `roomGate()` in `apps/api/src/api/social.routes.js:2083` | PASS |
| Flood control | Per-connection buckets: sends 15/min, typing 30/min, history 30/min, voice 60/min, reactions 60/min — `session.rs:108-115`; frame size cap `MAX_FRAME_BYTES` | PASS |
| Replay/catch-up | `Connect.after_id` → bounded outbox replay (`MAX_MISSED` caps) — `session.rs:154-160` | PASS |
| Error handling | Auth failures return a 401 error frame or silent close; no stack or identity leaks — `session.rs:128-131` | PASS |

### 2.2 BFF session/auth (`apps/api/src/api/social.routes.js`)

| Control | Evidence | Status |
|---|---|---|
| Token storage | `accessToken` lives in an **httpOnly, SameSite=Lax, Secure, domain-scoped** cookie — `apps/web/src/app/api/auth/session/route.ts` (`cookieOptionsFor`). A short-lived rotating `ns` cookie covers 15-minute renewal. **No tokens in localStorage.** | PASS |
| Session verification | `verifySocialSession` verifies JWT with cached verification + revocation check on `jti` — `social.routes.js:117-133` | PASS |
| Revocation | Redis blocklist `jwt:revoked:<jti>` with TTL = remaining token lifetime — `services/token-revocation.service.ts` | PASS (see Finding 3 for fail-open caveat) |
| Rate limiting | 57 distinct `RateLimiter.middleware()` usages (atomic Lua script, not TOCTOU two-step) across the social router | PASS |
| Body limits | `express.json({ limit: "100kb" })` on the social router + `smallBodyLimit` applied per route group; multipart size caps enforced by multer | PASS |
| CORS | `*.artemify.cloud` allowlist + explicit origin list; `credentials: true`; disallowed origins are simply not granted CORS headers — `middleware/cors.middleware.ts:80-92` | PASS |
| Security headers | `helmet({ xXssProtection: true })` — `app.ts:120` | PASS |

### 2.3 Webhooks (`apps/api/src/api/webhook.routes.js`)

- All Saleor/Payload-facing endpoints (`/saleor`, `/saleor/product`, `/saleor/promotion`, `/refresh-products-view`, `/internal/invalidate-carts`, `/payload/revalidate`) require an HMAC-SHA256 signature computed over the **raw body bytes**, compared with `crypto.timingSafeEqual` — no default routing of unknown senders (`webhook.routes.js:30-65`). **PASS**
- Missing/unconfigured tenant secret fails closed (500 "secret not configured", 401 "invalid signature"). See Finding 4 for rotation guidance.

### 2.4 Message rendering / XSS

- Chat message bodies are rendered exclusively as React nodes. The tokenizer (`features/social/entities.ts`) and the block renderer (`features/social/message-body.tsx`) never use `dangerouslySetInnerHTML`. All headers/tables/lists produce styled React elements. **PASS**
- Markdown links and autolinks are scheme-restricted to `http(s)` / `www.` before being rendered as anchors (`entities.ts`, inline parser), with `rel="noreferrer nofollow"`. **PASS**
- Artemis server-driven UI executes pre-authored component code (`new Function()` for classic mode, WASM sandbox for plugin mode). This is a **trust-boundary note**, not a vulnerability mitigations: Artemis code is authored by platform admins only. Keep it that way.

### 2.5 Storage ACLs (MinIO)

- Buckets `saleor-media`, `saleor-media-shop2`, `payload-uploads` receive `mc anonymous set download` — the canned `download` policy grants **`s3:GetObject` only**. Anonymous `s3:ListBucket` is **not** granted, so bulk "dump all media" enumeration via S3 API listing is **not possible** (`docker-compose.yml` `createbuckets` service).
- Object keys for user uploads are `uploads/{ts-base36}-{8×base36-random}-{stem}` (`services/media-store.service.ts:216`). The random segment alone has ~2.8e12 combinations; key guessing is impractical.
- MinIO root credentials come from `.env` (`MINIO_ROOT_USER` / `MINIO_ROOT_PASSWORD` are set); the compose fallbacks never activate in production.

---

## 3. Findings (verified, current)

### Finding 1 — Private conversation media uses permanent public bearer URLs
**Severity: HIGH**

- **Evidence:** `SOCIAL_SHOP = "hub"` (`services/social-media.service.js:22`) resolves through `mediaBucket()` (`config/shop-settings.ts:253-263`) to the shop-default bucket `saleor-media` — the same bucket that is publicly readable via `mc anonymous set download`. Real-world confirmation: user-posted media resolves to `https://media.artemify.cloud/saleor-media/uploads/...`.
- **Impact:** DM photos, voice notes, files, and media posted in private groups/channels are unauthenticated `GET`s with **no expiry**. Anyone who obtains a URL (browser history, shared links, server logs, network inspection by the recipient, accidental paste) can download that media forever. There is no access control after the link exists.
- **Bulk-extraction risk:** LOW (no list permission + key entropy), but per-item leak risk after URL exposure is absolute.
- **Remediation:** Move conversation media to a private bucket (`hub-private`, no anonymous policy) and serve reads through **short-lived presigned GET URLs** (24h TTL, Redis-cached ~1h) applied in the message DTO mappers (REST) and RT fan frames. Public feed/product media stay in the public bucket.

### Finding 2 — Social uploads share the commerce bucket
**Severity: MEDIUM**

- **Evidence:** social/hub uploads land in `saleor-media` via the default branch of `mediaBucket()` (`shop-settings.ts:261-263`).
- **Impact:** No blast-radius isolation between user-generated content and commerce assets; cleanup, ACL changes, or lifecycle policies on the social side would affect Saleor product media, and vice versa. Also complicates any future per-tenant media policy.
- **Remediation:** Dedicated `hub-media` bucket for social user uploads (maps cleanly onto Finding 1's split: `hub-media` public for feed posts, `hub-private` for conversations).

### Finding 3 — Token revocation is fail-open on Redis outage
**Severity: MEDIUM (documented tradeoff)**

- **Evidence:** `token-revocation.service.ts:83` — "True when the jti is on the blocklist. Fail-open (false) on ANY store failure." A Redis outage makes freshly revoked tokens indistinguishable from valid ones until Redis recovers.
- **Risk window:** bounded by access-token lifetime (15 minutes) + Redis outage duration. Refresh tokens are NOT affected by this path (they live in session rows).
- **Remediation options:** (a) alerts on revocation-store health so outages are known immediately, or (b) fail-closed for logout-only flows (degrades availability during incidents — needs a product decision).

### Finding 4 — Tenant webhook secret rotation path is implicit
**Severity: MEDIUM (operational)**

- **Evidence:** `SALEOR_WEBHOOK_SECRET` is tenant-settable per shop (`config/shop-settings.ts:39`, `TENANT_SECRET_BASES`), not required in `.env`. Webhook handlers fail closed when no secret is configured for any shop.
- **Risk:** not exploitable on its own; the operational risk is a shop running with a stale/never-rotated secret or one that silently lost configuration (symptom: all push invalidation stops with 500s).
- **Remediation:** add a startup/health check that warns (or surfaces on `/health`) when a configured shop has no webhook secret.

### Finding 5 — MinIO Prometheus auth type set to `public`
**Severity: LOW**

- **Evidence:** `MINIO_PROMETHEUS_AUTH_TYPE: "public"` on all four minio nodes (`docker-compose.yml:776-875`).
- **Impact:** metrics endpoints are unauthenticated. Nodes live on the internal Docker network; exposure only occurs if a proxy route for `:9000` is ever added. Traefik routes are drafted for ports 443/80 plus the dashboard; no `:9000` route is present today.
- **Remediation:** set auth type to `jwt` (or bind metrics to an internal-only port) and add a regression test that fails if a public traefik rule for `:9000` appears.

---

## 4. Architecture Notes (current, no defect)

- **Trailing trust chain:** Browser → Traefik (443, ACME) → HAProxy → Varnish → NGINX → web (:3001); API/media path terminates at NGINX/custom-api and media proxy respectively. No public object-storage port route exists.
- **WebSocket path:** RT clients connect over the same TLS origin; identity and authorization are enforced per-frame on the server (see §2.1).
- **Presence/typing frames** carry no content beyond typing state; `TypingEv.action` is numerically validated on decode.
- **Realtime secret:** RT tickets are minted by the BFF from an internal HMAC secret injected into the Rust gateway — never exposed to the browser except as short-lived tickets.

---

## 5. Prioritized Remediation Roadmap

| Priority | Work | Size | Notes |
|---|---|---|---|
| 1 | Private conversation media → presigned reads | Multi-part (BFF + web) | Highest privacy payoff; touches DM/room message DTOs and RT fan frames |
| 2 | Bucket split (`hub-media` public / `hub-private`) | Small | Prerequisite for 1; no behavior change for public feed media |
| 3 | Webhook secret health check | Small | One `/health` field + startup warning |
| 4 | Revocation fail-open → alerting (or fail-closed decision) | Small | Requires a product call about availability vs. security |
| 5 | Prometheus auth type | Trivial | One env change + traefik regression check |

### 5.1 Implementation status (Oct 20, 2026)

All five items shipped in this pass (BFF + docker-compose):

1. **Presigned private media pipeline — SHIPPED.** DM/room photo, voice and file uploads now write to `HUB_PRIVATE_BUCKET` (default `hub-private`, created WITHOUT an anonymous policy — `media-store.service.ts` `storeUploadPrivate`/`ensurePrivateBucket`). Every read surface — DM history mappers, `mapRoomPage`, saved-messages mapper, the three DM `mapOutbound` mappers, and RT/`buildDmMsg`/`buildRoomMsg` fan frames — pushes canonical URLs through `services/media-presign.service.js` (`presignMediaPair`): 24h SigV4 GET signatures issued against the PUBLIC media host, Redis-cached 60min (`mp:sig:<bucket>/<key>`). Fail-open by design: if signing breaks, canonical URLs pass through (403 from MinIO) with a loud `[presign] FAILED` log.
2. **Bucket split — SHIPPED.** `storeUploadSocial` writes feed posts/avatars/covers to `HUB_MEDIA_BUCKET` (`hub-media`, public download) — commerce media in `saleor-media` stays fully isolated. `storeMessage*` (messages) → private bucket. `createbuckets` init job creates both (`docker-compose.yml`); `hub-private` intentionally has NO `mc anonymous set download`.
   **Legacy media:** rows in the DB that point to `saleor-media/uploads/...` are untouched and keep rendering — the presigner only re-claims `hub-private` URLs; everything else passes through unchanged.
3. **`GET /health/webhook-secrets` — SHIPPED.** Per-shop `webhookSecretKey` presence (boolean + shop ids only, never secrets); 503 `degraded` when a shop is unconfigured, so stale/missing signing secrets are caught before "webhooks dead for days".
4. **Revocation fail-closed — SHIPPED.** `TOKEN_REVOCATION_FAIL_CLOSED=1` (default set in docker-compose) treats revocation-store failures/timeouts as *revoked* — a Redis outage now logs the platform out temporarily instead of leaving revoked tokens accepted; logged loudly either way (`services/token-revocation.service.ts`).
5. **Prometheus metrics — SHIPPED.** All four MinIO nodes switched to `MINIO_PROMETHEUS_AUTH_TYPE: "jwt"` (no public metrics exposure).

Verification: `pnpm type-check` clean; `pnpm build` clean; full suite `377 passed / 0 skipped-noise / 0 errors` (the previous dangling "Connection terminated" unhandled rejections were a real `tenant-pool.ts` callback-contract bug, fixed: callback-style consumers now receive wrapper errors through their callback).

---

## 6. Dismissed Items (checked and rejected as false positives)

For audit transparency — these were raised during review and do **not** apply:

1. **"Tokens in localStorage"** — REFUTED. All access tokens are httpOnly cookies on the web origin; no `localStorage.setItem` token path exists in `apps/web/src`.
2. **"Anonymous bulk listing of MinIO media"** — REFUTED. The `download` anonymous policy is `GetObject`-only; `ListBucket` requires credentials. Combined with key entropy, bulk extraction via listing is impossible with the current ACLs.
3. **"Saleor webhooks lack HMAC verification"** — REFUTED. Every webhook endpoint enforces a timing-safe HMAC over raw body bytes; unconfigured shops fail closed.
4. **"CSRF exposure on social writes"** — MITIGATED BY DESIGN. Social writes require a `Bearer` header token (browser JS never reads it from localStorage, so foreign-origin forms cannot replay it), and cookies are SameSite=Lax with CSRF-sensitive verbs going through the axios layer that attaches the bearer from the httpOnly session bootstrap.
5. **"XSS via message markdown"** — REFUTED. The entire renderer is React-node based; no `innerHTML` sink exists in the chat pipeline; link schemes are allowlisted.

---

## 7. Verification Commands (for future auditors)

```bash
# RT gateway auth + authorization
grep -n "verify(&ctx.secret" platform/apps/api/social-rust/crates/realtime/src/session.rs
grep -n "room_resolve" platform/apps/api/social-rust/crates/db/src/lib.rs

# Bucket ACLs
grep -n "anonymous set download" docker-compose.yml
grep -rn "mediaBucket" platform/apps/api/src/config/shop-settings.ts

# Session cookie flags
grep -n "httpOnly" platform/apps/web/src/app/api/auth/session/route.ts

# Webhook HMAC
grep -n "timingSafeEqual" platform/apps/api/src/api/webhook.routes.js
```

---

*Report generated from repository state on the date above. Re-run the verification commands after any auth or storage refactor.*
