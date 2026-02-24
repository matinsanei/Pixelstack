# Project IgniteStack: Artemis Plugin Protocol (APP)

**Document Version:** 2.0
**Last Updated:** 23 Feb 2026

---

## 1. Vision

Artemis is not a CMS. It is a **Plugin Runtime** — a platform that executes self-describing, self-contained, and independently deployable UI+Logic units called **Plugins**.

The critical design principle:

> **Artemis knows nothing about what's inside a plugin. A plugin knows everything about how it should be configured, previewed, and themed.**

---

## 2. What is a Plugin?

A Plugin is a **self-describing unit** that bundles three things together:

| Layer | What it is | Who runs it |
| :--- | :--- | :--- |
| **Manifest** | TypeScript config: identity, theme controls, config schema | Artemis Panel (reads it) |
| **Preview** | React component rendered in a sandboxed iframe | Artemis Panel (displays it) |
| **Backend** | Optional Hono app — a real HTTP server | Artemis Runtime (mounts it) |

A plugin is distributed as a **standard npm package**. No zip files, no JSON blobs, no WordPress-style hooks.

---

## 3. The Artemis Plugin Protocol (APP)

### 3.1. Plugin Package Structure

```
@acme/my-banner-plugin/
├── package.json            ← standard npm, with "artemis" field
├── artemis.config.ts       ← THE contract. TypeScript, not JSON.
├── preview/
│   └── Preview.tsx         ← React component: renders in Artemis panel sandbox
├── server/
│   └── index.ts            ← Optional: Hono app for backend logic
└── index.ts                ← Client export: the actual component/hook
```

### 3.2. The Manifest: `artemis.config.ts`

This is the **single source of truth**. Written in TypeScript, with full type safety.
Artemis reads this file to understand everything about the plugin.

```typescript
import { definePlugin } from '@artemis/sdk';

export default definePlugin({
  id: 'acme-banner',
  version: '1.2.0',
  displayName: 'ACME Smart Banner',
  author: 'ACME Corp',
  type: 'ui-component', // 'ui-component' | 'data-provider' | 'auth' | 'analytics'

  // ─── Preview ──────────────────────────────────────────────────────────────
  // The component rendered in Artemis panel to preview the plugin.
  // Artemis sandboxes this in an iframe. Zero trust.
  preview: './preview/Preview.tsx',

  // ─── Theme Schema ─────────────────────────────────────────────────────────
  // The plugin defines its OWN configurable controls.
  // Artemis reads this and renders the matching UI controls in the panel.
  // Artemis does NOT know what these controls mean — it just renders and saves.
  theme: {
    controls: [
      {
        key: 'primaryColor',
        type: 'color-picker',
        label: 'Primary Color',
        default: '#6366F1',
      },
      {
        key: 'mode',
        type: 'select',
        label: 'Display Mode',
        options: ['minimal', 'rich', 'full-width'],
        default: 'rich',
      },
      {
        key: 'showCTA',
        type: 'toggle',
        label: 'Show Call to Action',
        default: true,
      },
      {
        key: 'ctaText',
        type: 'text',
        label: 'CTA Button Text',
        default: 'Shop Now',
        // Only shown in panel when showCTA is true
        dependsOn: { key: 'showCTA', value: true },
      },
    ],
  },

  // ─── Backend ──────────────────────────────────────────────────────────────
  // Optional. If the plugin needs its own backend logic.
  // Artemis mounts this as a sidecar and proxies requests.
  backend: {
    enabled: true,
    entrypoint: './server/index.ts',
    // Artemis exposes this plugin's backend at:
    // /api/plugins/acme-banner/...
    // The plugin's Hono app handles routes from '/' onwards.
    runtime: 'node', // 'node' | 'edge' | 'container'
  },

  // ─── Config Schema ────────────────────────────────────────────────────────
  // Environment-level config (set once per installation, not per A/B variant).
  // These appear in Artemis as "Plugin Settings", not "Theme".
  config: {
    schema: [
      {
        key: 'apiKey',
        type: 'string',
        label: 'ACME API Key',
        secret: true,
        required: true,
      },
    ],
  },
});
```

### 3.3. The Preview Component

A simple React component. Receives the **current theme config** as props.
Renders inside a **sandboxed iframe** in the Artemis panel.
No access to the host page. No shared state. Pure display.

```tsx
// preview/Preview.tsx
import type { ArtemiPreviewProps } from '@artemis/sdk';

export default function Preview({ theme }: ArtemiPreviewProps) {
  return (
    <div style={{ backgroundColor: theme.primaryColor, padding: '24px' }}>
      <h2 style={{ color: '#fff' }}>ACME Banner — {theme.mode}</h2>
      {theme.showCTA && (
        <button>{theme.ctaText}</button>
      )}
    </div>
  );
}
```

> **Key point:** This is the **first time the plugin author controls how their plugin appears in the admin panel**. Not Artemis. Not a generic card. The plugin author decides.

### 3.4. The Optional Backend (Hono Sidecar)

If the plugin needs backend logic (e.g., fetching data from a third-party API, processing webhooks, running scheduled jobs), it exports a **Hono app**.

```typescript
// server/index.ts
import { Hono } from 'hono';

const app = new Hono();

// This runs at /api/plugins/acme-banner/recommendations
app.get('/recommendations', async (c) => {
  const userId = c.req.query('userId');
  // ... fetch personalized recommendations from ACME API
  return c.json({ items: [...] });
});

// Webhook handler
app.post('/webhook', async (c) => {
  // ... process ACME platform events
});

export default app;
```

Artemis mounts this sidecar dynamically. The frontend can call
`/api/plugins/acme-banner/recommendations` and Artemis proxies it to this handler.

In production, each plugin backend can run as:
- **In-process** (same Node.js process, low overhead)
- **Edge function** (Vercel/Cloudflare Workers compatible)
- **Container** (full Docker sidecar via Kubernetes, for heavy workloads)

---

## 4. How Artemis Works with a Plugin

```
┌─────────────────────── Artemis Panel (Admin) ──────────────────────────┐
│                                                                         │
│  1. Admin installs @acme/my-banner-plugin                               │
│  2. Artemis reads artemis.config.ts ──→ knows theme.controls            │
│  3. Artemis renders Preview.tsx in sandbox ──→ admin sees live preview  │
│  4. Artemis renders control panel FROM theme.controls (not hardcoded)   │
│  5. Admin tweaks controls ──→ Preview updates in real time              │
│  6. Admin saves ──→ creates PluginInstance { theme: {...config...} }    │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
                              ↓ PluginInstance saved to DB

┌───────────────────── Artemis Runtime (A/B) ────────────────────────────┐
│                                                                         │
│  GET /api/plugins/instances/:projectId?userId=abc123                    │
│  ↓                                                                      │
│  Hash(userId) → pick Variant A or B                                     │
│  ↓                                                                      │
│  Return: [ { type: 'acme-banner', theme: {...}, variant: 'A' } ]        │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
                              ↓ Frontend renders

┌─────────────────── Frontend (DynamicPageClient) ───────────────────────┐
│                                                                         │
│  receives plugin instance ──→ imports @acme/my-banner-plugin           │
│  passes theme as props ──→ plugin renders itself                       │
│  if needs data ──→ calls /api/plugins/acme-banner/... (sidecar)        │
│                                                                         │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## 5. The MVP Roadmap (Updated)

### Phase 1 — Artemis SDK Package (`@artemis/sdk`) ✅ COMPLETE

- [x] **`definePlugin()`** typed helper — `packages/artemis-sdk/src/define-plugin.ts`
- [x] **`InferThemeConfig<T>`** — type inference کامل از controls
- [x] **Zod validator** — `validateManifest()` برای استفاده توسط Artemis API
- [x] **React hooks** — `useArtemisPlugins`, `callPluginBackend`
- [x] **Example plugin** — `examples/acme-hero-banner/` با config + preview + Hono sidecar
- [x] **15/15 tests passing**

### Phase 2 — Artemis API: SDK Integration & Sidecar Mounting ✅ COMPLETE

- [x] اضافه کردن `@artemis/sdk` به `artemis-api` dependencies
- [x] `sidecar.service.ts` — mount/unmount/proxy کردن backend های plugin
- [x] آپدیت `plugins.controller.ts` — `validateManifest` هنگام نصب plugin
- [x] آپدیت `app.ts` — mount کردن sidecar routes

### Phase 3 — A/B Testing: Hash-based Variant Selection ✅ COMPLETE

- [x] آپدیت `GET /instances/:projectId` — hash کردن `userId` → variant A یا B
- [x] پیاده‌سازی `murmur3` یا `fnv1a` hash برای consistent bucketing

### Phase 4 — Core Backend Enhancement (`layout.service`) ✅ COMPLETE

- [x] شناسایی `ArtemisBlock` در layout استراپی و جداسازی کش پایه
- [x] فراخوانی داینامیک Artemis API همراه با پارامتر `visitorId`
- [x] Inject کردن plugin instances به final JSON payload

### Phase 5 — Strapi Content Modeling ✅ COMPLETE

- [x] ساخت `ArtemisBlock` component در پنل Strapi
- [x] اضافه کردن field `project_id`
- [x] اضافه به Dynamic Zone

### Phase 6 — Frontend: DynamicPageClient ✅ COMPLETE

- [x] Plugin registry map در Next.js
- [x] Render کردن plugins با theme config به عنوان props

---

## 6. Current Status

| Component | Progress | Notes |
| :--- | :---: | :--- |
| **`@artemis/sdk`** | ✅ 100% | 15/15 tests passing |
| **A/B Test Logic** | ✅ 100% | FNV-1a hash bucketing implemented |
| **Transformer Service** | ✅ 100% | 31 tests passing |
| **Artemis API: SDK Integration** | ✅ 100% | sidecar.service & validators fully integrated |
| **Backend Sidecar Mounting** | ✅ 100% | Dynamics route mapped via Hono |
| **layout.service Integration** | ✅ 100% | Isolated Strapi cache & dynamic A/B injection |
| **Strapi Content Modeling** | ✅ 100% | Completed |
| **Frontend DynamicPageClient** | ✅ 100% | Completed |
| **Panel Plugin Installer** | ✅ 100% | NPM, GitHub, Local file upload with manifest preview |
| **Overall MVP** | **~100%** | |


---

## 7. Phase 26 Complete - Plugin Installer ✅

**Date:** February 24, 2026  
**Status:** MVP 100% Complete

### What Was Delivered

The final piece of the Artemis Plugin Protocol MVP: a comprehensive Plugin Installer interface.

#### Features Implemented

1. **Multi-Source Installation**
   - NPM package installation with version control
   - GitHub repository installation with branch/tag/commit support
   - Local file upload with automatic component parsing

2. **User Experience**
   - Clean, intuitive interface with source selection
   - Real-time installation progress
   - Manifest preview after successful installation
   - Detailed error messages
   - Success confirmation with navigation options

3. **Technical Integration**
   - Integrated with existing Artemis API endpoints
   - Automatic manifest validation via @artemis/sdk
   - Hot-watcher integration for real-time registry updates
   - Comprehensive test suite with Vitest

4. **Documentation**
   - Usage guide and technical documentation
   - Test coverage for all major flows
   - Phase completion documentation

### Files Created

- `cms-middleware/apps/artemis-electron/src/pages/plugin-installer/index.tsx`
- `cms-middleware/apps/artemis-electron/src/pages/plugin-installer/README.md`
- `cms-middleware/apps/artemis-electron/src/pages/plugin-installer/__tests__/PluginInstaller.test.tsx`
- `cms-middleware/apps/artemis-electron/src/Routes.jsx`
- `cms-middleware/apps/artemis-electron/PHASE-26-COMPLETE.md`

### Files Modified

- `cms-middleware/apps/artemis-electron/src/Routes.pixelstack.jsx` - Added route
- `cms-middleware/apps/artemis-electron/src/pages/plugin-dashboard/index.jsx` - Added button

### MVP Status: COMPLETE 🎉

All components of the Artemis Plugin Protocol MVP are now implemented and tested:
- ✅ SDK with type-safe manifest definitions
- ✅ A/B testing with hash-based variant selection
- ✅ Backend API with sidecar mounting
- ✅ Frontend plugin rendering
- ✅ Strapi content modeling
- ✅ Panel plugin installer

The system is ready for production use and user testing.
