# Artemify Social — Feature Inventory & Build Strategy

> Living document. Updated: 2026-10-13. Status: feed is live with real data
> (posts, nested comments, votes, Hot/New sort, dark/light, RTL).
> Artemis full integration is still pending.

## Guiding principle

One engagement loop at a time. Each phase ships **one loop-closing feature**,
has a **metric**, and has an **exit criterion** before the next phase starts.
No parallel feature tracks — the team is one person plus AI assistance.

---

## Part 1 — AS-IS (shipped, working in production)

### Identity & Auth
- Email + OTP login, Google OAuth, hub SSO (`hub.artemify.cloud`)
- Cross-subdomain session cookies (`.artemify.cloud`, `SameSite=lax`)
- Lazy platform-profile provisioning with handle sanitization
- English-first UI, Persian (RTL) support, dark/light themes

### Feed & Content
- Post creation (text), Hot/New sorting, live timestamps
- Nested comments with independent voting
- Upvote/downvote on posts and comments with live counts
- Empty states, loading skeletons, mobile bottom navigation

### Community
- Groups (member counts, join/leave)
- Channels (subscriber counts)
- Who-to-follow suggestions
- User profiles with post history

### Discovery
- Search (posts/users), Explore page
- Bookmarks

### Messaging (v1)
- Direct messages, conversation list
- (Needs hardening — see P0)

### Platform strengths (already paid for)
- 6-layer cache chain (NodeCache → Redis → Layout Redis → ISR → Varnish → browser)
- Dual Postgres pools (PgBouncer writes, replica reads), `FOR UPDATE` discipline
- Saleor GraphQL via BFF with circuit breaker + retry + 10s timeout
- ZarinPal payments + 5-min reconciliation cron (for future shops)
- Artemis probe slot in feed (`200 {code:null}` when no component — quiet by design)

---

## Part 2 — TO-BE (prioritized backlog)

### P0 — Close the engagement loop (do first, in this order)

| # | Feature | Why this order | Exit criterion |
|---|---------|----------------|----------------|
| 0 | ✅ **Quiet idle services + verify migrator** (code done 2026-10-13, deploy pending) | Multi-tenancy reconcilers and other idle pollers spam logs at info level — tonight's debugging was slowed by exactly this noise. Drop idle loops to `debug` or gate behind env flags (don't disable, just quiet + document). Migrator mystery SOLVED (code-level): `migrate.ts` path math is correct (`dist/db` → `/app/drizzle`), entrypoint waits for PG + falls back to `init.js` (which also migrates) — so the 0043 skip was almost certainly a **stale image** (container ran a build whose journal lacked 0043; exit 0, nothing to do). Hardening in this push: post-flight report (`applied=`/`max_id=`) after every migrate run — never silent again. Server verification on deploy: compare image `CREATED` vs 0043 commit date; `SELECT max(id) FROM drizzle.__drizzle_migrations` (expect ≥43 after first boot; 0043 re-run is lock-safe/idempotent over the manual ALTER). | Log volume from idle services <5% of total; migrator prints applied/max_id every boot |
| 0b | ✅ code / ⏳ server **Single-shop cutover → `artemifyshop` + hub freeze** (server runbook, with next push) | Every shop costs a Saleor worker + dedicated DB + cron fan-out — 5 idle shops ≈ 5× everything for zero traffic. Code (this push): `SHOP_PROVISIONING_ENABLED` kill-switch in `persistShopRegistration` (new registrations refuse fail-closed; boot-load of existing shops untouched) + `ORDER_FINALIZER_ENABLED` + debug-level cycle logs. Server steps on deploy: `SHOP_PROVISIONING_ENABLED=false`, `ORDER_FINALIZER_ENABLED=false`, `SHOPS_JSON=[{"id":"artemifyshop"}]`, provision its Saleor node, delete old `shop_registry` rows (order data stays), stop old Saleor workers (don't drop DBs yet), restart custom-api, verify `allShopIds()==['artemifyshop']`. | One shop in registry; hub provision attempts fail with clear `lastError`; logs quiet |
| 1 | ✅ code / ⏳ deploy **Feed interactions: reply/share/save** (done 2026-10-13) | These are not just UI — they are the *training signal* the ranking engine will consume. Every share/save is a labeled event. Reply already shipped (nested comments). Share was a dead button → now `navigator.share` + clipboard fallback with locale-aware post URL. Save was local-only `useState` → now persisted: `social_saves` table (migration 0044) + `POST /posts/:id/save` toggle + `GET /saved/ids`, viewer-private merge client-side (gRPC feed contract untouched), optimistic UI with rollback. | Share/save events flowing into the event log (P0-2) |
| 2 | ✅ code / ⏳ deploy **Event instrumentation + push notifications** (done 2026-10-13) | Two sides of one coin, one pipeline. Events: `social_events` table (migration 0045, append-only, indexed by profile/post/type) — interaction events captured SERVER-side inside write routes (vote/unvote, save/unsave, comment, comment-vote, follow/unfollow, dm, post) with authoritative timestamps; clients may only beacon impression/dwell/share (allowlist enforced + tested, `social-events.test.ts`). Frontend: IntersectionObserver beacons (1s → impression, ≥3s → dwell with ms) batched every 15s + `sendBeacon` on pagehide, zero console noise. Push: `push_subscriptions` table + VAPID (`push.service.js`, graceful no-op without keys, lazy 410 prune) + `public/sw.js` + bell toggle in feed + SW kept across CacheBuster purges. Triggers: comment-reply, DM, follow (self-actions excluded, fire-and-forget). Server `.env` on deploy: `VAPID_PUBLIC_KEY=<generated>` + `VAPID_PRIVATE_KEY=<generated>` + `VAPID_SUBJECT=mailto:admin@artemify.cloud`. | D7 return measurable; per-user event stream queryable |
| 3 | ✅ code / ⏳ deploy **Image uploads** (done 2026-10-13) | 90% of real student media is photos (notes, food, announcements), not GIFs. Originals ride the shared media store under `hub` scope (quota + bucket auto-create + public policy reused); thumbnails derived AT WRITE TIME (640px webp, animated GIFs → first frame, failures fall back to original). Staged-upload design: `social_post_media` (migration 0046, `post_id` NULL until attached) + `POST /media` (multipart, 4×8MB, SVG rejected) → post-create attaches ownership-checked in-transaction (spoofed/foreign ids silently dropped). Feed + single-post enriched server-side with one indexed IN query (gRPC contract untouched). Composer: picker with previews, client pre-checks mirroring server, upload-then-post flow. | >30% of new posts contain an image |
| 4 | ✅ code / ⏳ deploy **DM hardening** (done 2026-10-13) | Messaging exists but feels dead without presence signals. Researched Telegram Web A (`telegram-tt`) and ported the techniques, not the framework: slice-window lists, viewport-only cache thinking, float-temp-id optimistic send, per-row selectors, IO-driven read marks, margin media prefetch. Shipped: idempotent send (`client_id` + partial unique index, migration 0047, dedupe-or-create with 23505 race catch), cursor pagination (`?before&limit`, `hasMore`, "Load earlier"), conditional mark-read (no write tx on empty polls), Redis typing presence (SETEX 5s, piggybacks the 10s poll — no sockets), optimistic send with pending/failed/retry (same clientId reuses → server dedupes), Seen ticks, typing indicator, near-bottom-only autoscroll (polls never yank readers). Entity parser: URLs/@mentions/#hashtags (Unicode incl. Persian)/**bold**/__italic__/~~strike~~/`code`/```pre```/||spoiler||, XSS-safe (React elements only), execution-verified. Spoiler uses Telegram's real veil assets (`public/spoiler/spoiler-dots-{black,white}.png`, theme-aware) with instant toggle; image attachments support spoiler flag (migration 0048, Composer eye-toggle, tap-to-reveal) — zero animation by policy. Telegram-grade input: autogrow, Enter/Shift+Enter, Ctrl+B/I/Shift+S, per-thread drafts. Chat wallpapers (dots/grid/diagonal, dual-mode-safe) — zero animations anywhere by policy. | Two-device conversation test passes with zero lost messages |
| 5 | **Admin seeding + moderation basics**: seed tooling, report button, hide/remove, basic rate limits surfaced in UI | Needed before any real user wave; protects the launch campus from spam day one. | One operator can seed a campus and clear a report queue in <10 min/day |

> **Deliberate sequencing note:** Hot (votes/hour velocity, pure SQL) stays the ranker
> until DAU justifies a scorer. The Rust engine (P1-6) consumes the P0-2 event
> stream — it is Phase 2, not Phase 1. No scorer before signal.

### P1 — Expression + ranking (retention candy, in dependency order)

| # | Feature | Notes |
|---|---------|-------|
| 6 | **Rust attention-ranker (precompute + graceful fallback)** | Architecture, not magic: async scorer consumes the P0-2 event stream (impressions, dwell, votes/share/save with timestamps), writes per-user/per-global scores to Redis sorted sets on a cron/stream; feed serves cached ranking, falls back to chronological/Hot if scores are missing or stale — user never feels latency. Start rule-based (velocity + dwell normalization, gaming-resistant), promote to learned weights only with real volume. Rust makes it fast, the *data* makes it smart. Needs: event table, score store, updater job. |
| 7 | **Chat performance pass (Telegram's techniques, not its framework)** | Telegram Web's speed comes from virtualized lists, IndexedDB message cache, cursor pagination, optimistic sends — not from Angular. Port the techniques into Next.js (windowing, IDB cache, optimistic UI, lazy media). Full virtualization pays off at 10k-message histories; do the cheap 80% first. Explicitly NOT an Angular port. |
| 8 | **GIF picker for chats** | Proxy through BFF (keys never client-side), cache trending in Redis. Separate feature from collectible gifts (P3-14) — GIFs are media embeds, gifts are ownership. |
| 9 | **Sticker packs + extended reactions** | Campus-specific sticker pack = identity moat; students adopt what feels theirs. |
| 10 | **Polls** | Native to debate culture ("Where great debates happen") — fits the brand tagline. |
| 11 | **Mentions + hashtags** | Require notification infra (P0-2) first; hashtags feed Trending. |
| 12 | **Share links / embeds** | Every share is free acquisition; OG cards must render server-side for Telegram/WhatsApp previews. |

### P2 — Community depth

| # | Feature | Notes |
|---|---------|-------|
| 13 | **Group roles + moderation tools** (mods, pinned posts, rules, join approvals) | Unlocks student-association partnerships — the distribution channel. |
| 14 | **Collectible gifts catalog (manifest-driven, no catalog migration)** | Source repo `telegram-gifts`: 138 gifts / 852 models / 100 patterns as Lottie, `manifest.json`-indexed, published versioned to MinIO (`gifts/<v>/` + `gifts/latest/manifest.json`), frontend reads manifest only. Rules: assets live on media domain, NEVER in git or the Next.js bundle; ship trimmed first (originals + top patterns, ~40MB), lazy-load the rest — 538MB total must never touch the client. Catalog needs no migration; the *sending/ownership* feature later needs a `gift_transfers` table (that migration is unavoidable, just deferred). ⚠️ IP: artwork is Telegram's property (per the repo's own README — personal/academic reference, no impersonation). Ship with attribution, never under Telegram branding, and plan original art before scale. |
| 15 | **Trending / Explore algorithm** | Only meaningful with real volume; rule-based first (velocity = votes/hour), ML never. |
| 16 | **Verification badges** (campus orgs, shops) | Trust prerequisite for marketplace phase. |
| 17 | **Stories / ephemeral posts** | High cost, questionable return for a debate-first product — deprioritized deliberately. |

### P3 — Moat (differentiators, later)

| # | Feature | Notes |
|---|---------|-------|
| 18 | **Full Artemis integration** (server-driven UI blocks, feed promos, layout enrichment) | The architectural moat. Ships when there are users worth personalizing for. |
| 19 | **Campus shops / marketplace** (Saleor + ZarinPal already wired) | The business model. Needs verification (P2-16) + one concierge pilot first. |
| 20 | **Events** (campus events with RSVP) | Natural extension of groups; strong with association partners. |
| 21 | **Analytics dashboard** (retention, activation, content velocity) | Build when decisions need data — not before. |

### Deliberately NOT building
- Voice/video calls (infra cost ≠ campus need; Telegram already owns this)
- Algorithmic For-You feed with ML (rule-based ranking is enough at this scale)
- E2E encryption v1 (server-side DMs first; encryption is a migration, not a launch feature)
- Public API / third-party clients (surface area without benefit yet)

---

## Part 3 — Build strategy

### Phase 0 — Stabilize (this week, before any feature)
- [x] Resolve migrator silently skipping `0043` (code-level root cause: stale image; post-flight report added) — server `max(id)` check rides with next deploy
- [x] Quiet OrderFinalizer (debug logs + `ORDER_FINALIZER_ENABLED` kill-switch) + hub freeze (`SHOP_PROVISIONING_ENABLED`) — deploy pending
- [ ] Minimal monitoring: feed latency, 5xx rate, RAM headroom, Postgres replication lag
- [ ] k6 smoke test: 200 concurrent feed readers, zero 500s
- [ ] Backup/restore drill for `pixelstack_db`
- **Exit:** one full week with zero unexplained 500s on social routes.

### Phase 1 — The loop (P0-1 → P0-5, ~4–5 weeks)
1. Reply/share/save UI first — every interaction emits an event into the log from day one.
2. Push infra (service worker + subscription storage + send pipeline), then wire triggers one by one (reply → mention → DM → group). Instrumentation (impressions, dwell beacons) ships in the same pass — one pipeline, two consumers (notifications now, ranker later).
3. Image upload through existing MinIO path; thumbnails at write time, not read time.
4. DM presence signals on the existing gRPC channel — no new transport.
5. Seed the launch campus with the admin tooling, then invite.
- **Exit:** 100 real users, D7 return > 20%, median reply-to-notification < 5 min.

### Phase 2 — Expression (P1, ~3 weeks)
- GIF proxy, stickers, polls, mentions/hashtags, share cards.
- Each ships independently; order within phase is flexible.
- **Exit:** >40% of posts use at least one expressive element (image/GIF/poll).

### Phase 3 — Depth + moat (P2 → P3, ongoing)
- Group tooling unlocks association partnerships → campus 2 and 3.
- Artemis full integration only after 1,000 WAU (personalization needs data).
- First concierge shop only after verification + moderation exist.
- **Exit:** second campus launched by the association, not by us.

### Rules of the road
- Every feature: BFF-first (no direct third-party calls from clients), 10s timeouts, circuit breakers — the same discipline that saved launch night.
- Every migration: verify the migrator actually applied it (`select * from drizzle.__drizzle_migrations`) until Phase 0 is done.
- Every phase: one metric, one exit criterion, no scope creep. If a feature doesn't serve the phase metric, it waits.
