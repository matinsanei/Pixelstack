# Artemis ↔ Storefront Integration — Memory Notes

> Single source of truth for the AI-Composer / feed-plugin workstream.
> Written 2026-10-21 after landing **Level 1** (real AI plugin generation from the feed).
> Owner: matin — ghaem-plastic (Ghaem Plast) / فیناکو platform, domain `artemify.cloud`.

---

## 1. The Vision (Product)

**Original problem.** Artemis studio (`/ai-generator` in artemis-electron) is a *power-user* tool:
plan → code sandbox with real TSX → review files → deploy → plugin goes live. Great for the
site team, useless for a regular storefront user.

**Product goal.** A **storefront user types ONE idea in the feed** ("countdown to a sale", "a
spin-to-win game") and the AI builds a **real, working, published plugin** (a live component
running through the Artemis engine) — the user **never sees code**, only progress states, then
a prop editor + live preview, and publishes it as a **feed post** whose plugin-stack slot
renders the real plugin.

**Phasing (agreed):**
- **Level 1 (shipped this round):** feed frontend only. AI generates plugin code through the
  *same* Artemis pipeline the studio uses. Everything else stays existing infra.
- **Level 2 (next):** the "super-AI runtime agent / DSL" — AI never talks to the DB directly.
  AI emits a **constrained DSL / operations plan** → a runtime supervisor (possibly the existing
  MCP server) executes it with full access. Rationale: database credentials must never reach
  an AI provider; the DSL is the quarantine layer.

### Key ideas worth remembering
- Artemis input is **not one function** — it is a **package**: `plugin.json` + `package.json` +
  `Component.tsx` (self-contained, any number of internal hooks/components; `export default`
  is the entry; TS allowed; Tailwind gets inlined; React/hooks are globals, never imported).
- Matin used **mock-ai servers** (express apps on :4000 emitting SSE
  `status/file_start/file_delta/file_end/complete`) to *feed pre-authored files* through the
  exact same chat pipeline. That validated the contract long before live keys worked.
- "**A plugin is a package, not a function**" is now baked into the canonical system prompt.
- Long-term trust model: generation is untrusted, *publishing* is the gate (guard scan +
  schema validation + sandbox at render time).

---

## 2. What Lives Where (architecture map)

```
Storefront feed user
   │  modal: AiComposerSheet (features/social/ai-composer)
   ▼
web BFF proxies (/api/artemis/*, owner-asserted via x-assert-owner HMAC)
   ▼
artemis-api (:3100)  ── AI gateway (keys server-side, BYOK vault + env fallback)
   │        ▲
   │        └── Challenger bundler · plugin-guard · component vault · feed_plugins (PG)
   ▼
feed route (BFF, social.routes.js) → post.pluginStack[].plugin_slug
   ▼
Feed.tsx → ExpandablePluginStack → StackSlot:
   resolvePluginMeta (slug → component_id via /api/artemis/feed/plugins)
   → /api/artemis/component/:id (vault, delivery router) → ArtemisComponentHost (sandbox)
   → fallback: MockPluginFull (pre-AI-era toys; SHOULD now be rare)
```

Services table (names as used in this repo):

| Piece | Location |
|---|---|
| Composer UI v2 | `platform/apps/web/src/features/social/ai-composer/AiComposerSheet.tsx` |
| Feed stack renderer | `platform/apps/web/src/features/social/ai-composer/plugin-stack.tsx` (StackSlot) |
| Sandbox host | `platform/apps/web/src/modules/artemis/components/ArtemisComponentHost.tsx` |
| Owner assertion | `platform/apps/web/src/modules/artemis/lib/artemis-auth.ts` (`x-assert-owner = email.HMAC(email, HUB_SSO_SECRET)`) |
| BFF AI chat proxy | `platform/apps/web/src/app/api/artemis/ai/chat/route.ts` (SSE pass-through) |
| New BFF proxies (this round) | `.../api/artemis/ai/chats{,/[id]}`, `.../ai/sessions{,/[id]/files,/[id]/publish-feed}` |
| AI gateway | `cms-middleware/apps/artemis-api/src/routes/ai.routes.ts` + `services/ai-provider-gateway.service.ts` |
| Deploy sessions | `routes/ai-sessions.routes.ts` + `services/ai-session-manager.service.ts` (disk `.artemis/ai-sessions/<id>` + PG mirror) |
| **publish-feed bridge** | `ai-sessions.routes.ts → POST /:id/publish-feed` (added this round) |
| Challenger bundler | `features/installation/challenger.service.ts` (`bundlePluginComponent`) |
| Component vault | `features/installation/component-vault.service.ts` (`store/retrieve`, served by delivery router `/api/publish/component/:id`) |
| Feed CMS | `routes/feed-cms.routes.ts` + `services/feed-cms.service.ts` (`feed_plugins`, immutable `feed_plugin_versions`, `publishPluginVersion` flips status→published) |
| Security guard | `services/plugin-guard.service.ts` (`scanPluginCode`, external guard service at GUARD_URL, `PLUGIN_GUARD_STRICT` fallback behavior) |
| Studio AI-generator (desktop) | `cms-middleware/apps/artemis-electron/src/pages/ai-generator/*` |
| Canonical system prompt (studio) | `artemis-electron/.../utils/prompts.js` (single source; re-exported by `model-selector/constants.js`) |
| Chat session store (artemis) | `services/chats.service.ts` (`artemis_chat_sessions`, owner-scoped) |
| Mock feed views (legacy) | `ai-composer/mock-catalog.ts`, `mock-plugin-views.tsx` (kept as fallback render path) |

---

## 3. Level 1 — What exactly shipped (commits)

Commits: artemis-api `c3cd91e`, web `b91d628`, superproject `17045429` (origin push failed that
night — SSH to git.iut.ac.ir dropped; `pixelstack` + `pixel-cicd` got the bump).

### 3.1 Backend: `POST /api/ai/sessions/:id/publish-feed` (the missing bridge)

Why it exists: **old deploy flow could never make a feed plugin visible.**
`deploySession` → `pluginLoader.loadFromLocal` only registers the *runtime* plugin (visual
builder path). The feed resolves from **two other stores** the deploy path never touched:
`componentVault` (delivery router) + `feed_plugins` rows. Result: AI-made plugins got 404'd
into the `MockPluginFull` fallback — the "مزخرف" toy the user saw.

What it does, in order (owner-scoped; 403 unless session owner or admin):
1. Read session metadata (`readSessionInfo`: disk `metadata.json`, PG fallback).
2. Resolve `plugin.json`; if missing, synth a manifest from entry file.
3. **Slug**: `slugify(manifest.id)` + `-` + first 8 hex of session id → unique per user,
   SLUG_RE-safe (reuse of a deploy session publishes *new versions*, same slug — nice UX).
4. **Guard scan on raw TSX** (`scanPluginCode`) — fail fast 422 with top violations.
5. **Challenger bundle** (`bundlePluginComponent(entry, sessionDir, slug)`) — TS stripped,
   JSX→createElement, Tailwind inline via `package.json → artemis.inlineStyles`.
   400 with readable error on failure.
6. `componentVaultService.store(slug, code, css, depManifest)` → immediately delivery-servable.
7. Best-effort `pluginLoader.loadFromLocal` (runtime registry / studio visibility).
8. **Schema derivation** from `manifest.props` →
   `{ properties: { snake_case: { type: 'text|number|boolean|enum|image', default? } } }`
   (`string`→`text`; snake_case names required by `validatePluginSchema`, invalid names skipped).
9. `upsertPlugin` + `publishPluginVersion(slug, sha256(code))` → `status='published'`, `live_version++`.
10. Returns **metadata only** (`slug, component_id, name, version, schema, defaults, hasStyle`)
    — no code leaves the server (user never sees it).

Also added `AiSessionManager.readSessionInfo()` for owner-aware lookups.

### 3.2 Web: BFF proxies (owner-asserted, x-api-key + `x-assert-owner`)

| Proxy | Forwards to |
|---|---|
| `POST /api/artemis/ai/sessions` | session create |
| `POST /api/artemis/ai/sessions/:id/files` | one file write |
| `POST /api/artemis/ai/sessions/:id/publish-feed` | the bridge (120s timeout: cold bundling) |
| `GET/POST /api/artemis/ai/chats`, `GET/PUT/DELETE /api/artemis/ai/chats/:id` | server chat sessions (truth; localStorage-free apart from last-open conveniences) |

### 3.3 Web: `AiComposerSheet` v2.1 (post-deploy-adjustment, NOT yet committed)

User feedback reshaped the flow — v2 auto-deployed right after generation; v2.1 makes deploy
a **user action** with a success beat:

- **Steps**: `chat → review → building → build`.
  - *chat*: streaming prose + a **live activity feed** ("Writing your plugin") that parses
    file paths out of the machine block as they stream — the user sees chips appearing
    (Component.tsx ✓ …) instead of nothing.
  - *review*: generation done, NOTHING deployed yet. Summary + file chips + big
    **"Deploy plugin"** button + "Not quite — ask for changes instead" escape hatch.
  - *building*: staged statuses (Preparing workspace → Writing N files → Compiling &
    securing) — the bridge runs only NOW, on click.
  - *build*: success banner ("Deployed as v1 — preview live below") + toast, schema props,
    live preview, "Publish to feed". Header has a back-arrow to keep iterating in chat
    (new turns → same slug, version bump, because the manifest id is stable).
- **Streaming**: SSE from `/api/artemis/ai/chat`; machine block hidden while streaming; early
  stop when the fenced block completes; final parse with closing-fence regex (tolerates
  leading junk before `{`). `setActivity` updates from stream chunks (file paths regex).
- **Deploy** = user action via `deployPending()`: ensure session → write files → publish-feed.
- **Publish** → `createPost` with `pluginStack: [{ plugin_slug, version, props, hero: true }]`.
- **Session management**: `ensureChat()` on first send; debounced (1.5s) write-through of
  messages/title/last-published-slug to server chats; **"My builds" strip** (`History` icon)
  lists/deletes chats; reopening restores messages and, if the chat recorded a published slug,
  the *current feed_plugins metadata* → straight into the build step.

### 3.3.1 Plugin id is NOT freely sendable (server-side ownership)

A browser could previously attach ANY published slug to a post (social createPost accepted
`pluginStack` shape-only). Fixed at two layers:

- **artemis-api** (`feed-cms.routes.ts`): new internal probe
  `GET /api/feed/plugins/ownership?slug=<slug>` (behind the session/x-api-key gate) →
  `{slug, owner, status, live_version, name}` — metadata only, no code.
- **custom-api** (`social.routes.js` createPost): `validatePluginStackOwnership()` runs BEFORE
  the insert. Resolves the author email (`SELECT email FROM users WHERE id = req.user.userId`,
  social JWT payload has no email), then probes artemis per unique slug:
  - not configured (`ARTEMIS_API_URL`/`ARTEMIS_API_KEY` missing) → **503 fail-closed**
  - probe fail / not published / owner mismatch → **403** with a readable error
  - success → the server **rewrites `version` from the CMS truth** (`live_version`), ignoring
    whatever the client claimed.
- **Deployment note**: custom-api compose service must get `ARTEMIS_API_URL=http://artemis-api:3100`
  and the shared `ARTEMIS_API_KEY`, else AI-plugin posts 503 (by design).

### 3.4 Studio (earlier same-day, commit `bbef687`) — context

The studio chat had its own prompt bug: the good contract existed in
`constants.js` but **never reached the wire** (live streaming path sent no system prompt at all;
`loadSystemPrompt()` fell back to empty string). Fixes: canonical prompt in `utils/prompts.js`,
re-export everywhere, `loadSystemPrompt()` no-op-fallback to contract, `streamChatCompletion`
prepends the system message every request. Dead `utils/prompt.js` (wrong "single function"
contract) deleted.

---

## 4. Invariants & Gotchas (do not break these)

1. **Feed rendering is a two-store join**: `feed_plugins` (status='published', slug→component_id,
   schema) AND vault (`deliveryRouter` mounted BEFORE `publisherRouter` on `/api/publish`).
   Deploy alone touches *neither* — always go through `publish-feed`.
2. **PG mirror of deploy sessions** stores `deployTokenHash` (sha256) while disk keeps the raw
   token. `readSessionInfo` PG fallback reads the raw owner email from the mirror row (email id,
   not secret) — never treat the hash as resolvable.
3. **Asserted-owner identity is plain 'user'** on artemis (timing-safe HMAC compare in
   `ai.routes.ts`) — feed users must never hit `requireRoleAdmin` surfaces. `publish-feed`
   accepts owner or admin (admin exists so platform staff can repair sessions).
4. **Writers on `readDb` are forbidden** in the main platform; artemis uses its own PG
   (`q()` helper). Keep the two stores conceptually separate; feed_plugins is artemis-owned.
5. **Sandbox at render time is the last line of defense** — the guard scan happens at publish
   (server-side), but `ArtemisComponentHost sandbox` re-checks on the client. Any new runtime
   capability MUST be added to the sandbox contract before the prompt encourages it.
6. **English-only UI text in generated plugins and prompts** (project contract) —
   user free text stays whatever language they typed.
7. `ExpandablePluginStack` caches `/api/artemis/feed/plugins` per browser session
   (`_pluginsCache`) — a newly published plugin appears after reload or cache miss on a fresh
   tab; acceptable at Level 1, revisit for instant visibility later.
8. Slug hygiene: `slugify` + session-8-hex keeps AI-chosen ids unique across users. Never trust
   `manifest.id` alone for uniqueness (two users can both ask for "hero-banner").

---

## 5. Next Steps (roadmap)

**Level 2 — Super-AI Runtime / DSL (agreed direction, not built):**
- AI never gets DB access. It emits a **declarative operations plan (DSL)** — e.g. component
  tree + typed props + *declared data needs* ("needs: products.saleorIds=[…]"). 
- The runtime supervisor (candidate: extend `mcp.service.ts` — token-scoped tools already exist)
  validates the plan against per-plugin capabilities, executes internally with real creds,
  and returns generic-shaped data for hydration (saleorHydrator already exists for CMS blocks —
  likely reusable for feed plugins).
- Props schema stays the user-visible contract; the DSL/plan is invisible to end users.
- Consider moving `publish-feed` bridge into that supervisor once data-backends appear.

**Suggested near-term hardening (no new feature):**
- Pub/sub invalidation: push a `plugin` bus event after `publish-feed` so hot clients refresh
  stack cache without reload.
- Preview re-render debounce while editing props (currently instant host re-mounts).
- Rate-limit publish-feed per owner (currently a byte-buster: LLM + bundle + scan per call).
- E2E playwright: stub provider (BYOK with a tiny Ollama/echo model) → generate → assert
  `feed_plugins` row + feed post visible.
- Delete `mock-catalog.ts` / `mock-plugin-views.tsx` once real renderer coverage is proven in prod.
- WATCH: `streamOnce` early-break regex runs per chunk — fine, but if providers mis-escape
  fence content we'd break mid-stream; keep the final `parseFilesBlock` authoritative (it is).

---

## 6. How to re-run the whole thing manually

```bash
# artemis-api (can run via tsx; no compile step at runtime)
cd cms-middleware/apps/artemis-api && ./node_modules/.bin/tsc --noEmit -p tsconfig.json

# web
cd platform/apps/web && pnpm tsc --noEmit && pnpm build
```

Cheapest live validation path (dev): open store → login → feed → build with AI → type
"make a spinning discount wheel" → watch Building → build step preview → publish post →
feed shows the card (not a mock). In artemis DB check:
`SELECT slug, status, live_version FROM feed_plugins WHERE owner='<user-email>' ORDER BY updated_at DESC;`

---

## 7. Big-picture one-liner (for future-me)

> Untrusted AI writes a *package*; a server-side bridge (guard → Challenger → vault →
> feed_plugins) turns it into a *published product*; the feed renders it sandboxed.
> Level 1 done. Level 2 = the AI speaks to a DSL runtime, never to the database.
