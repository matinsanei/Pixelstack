# Artemis Plugin Protocol & Runtime Architecture

**The Definitive Reference – Enterprise-Grade Dynamic Plugin System**  
*Version 2.1 · May 2026*

---

## Table of Contents

1. [Vision & Design Philosophy](#1-vision--design-philosophy)  
2. [High-Level Architecture](#2-high-level-architecture)  
3. [The Plugin Lifecycle](#3-the-plugin-lifecycle)  
4. [Plugin Structure & Manifest](#4-plugin-structure--manifest)  
5. [Transformation Pipeline & Component Vault](#5-transformation-pipeline--component-vault)  
6. [Delivery & Frontend Integration](#6-delivery--frontend-integration)  
7. [Sidecar Backend (Dynamic Serverless)](#7-sidecar-backend-dynamic-serverless)  
8. [Admin Panel Inside the Plugin](#8-admin-panel-inside-the-plugin)  
9. [A/B Testing & Variant Resolution](#9-ab-testing--variant-resolution)  
10. [Security & Isolation Model](#10-security--isolation-model)  
11. [API Reference (Complete Endpoints)](#11-api-reference-complete-endpoints)  
12. [Enterprise Capabilities & Future Horizons](#12-enterprise-capabilities--future-horizons)  

---

## 1. Vision & Design Philosophy

**Artemis is not a CMS.** It is a **Plugin Runtime** – a platform that executes self-describing, independently deployable units called *Plugins*. Each plugin is a black box that bundles:

- **UI Component** (executed in the browser via `new Function`)
- **Backend Logic** (a Hono server mounted as a sidecar)
- **Admin Panel** (a sandboxed web app served by the plugin’s own backend)
- **Manifest** (defines identity, configuration, and capabilities)

The core principle:

> **Artemis knows nothing about what’s inside a plugin.  
> The plugin knows everything about how it should be configured, previewed, themed, and managed.**

Marketers compose pages in a headless CMS (Strapi v5). Developers ship plugins as standard packages. The frontend (Next.js) never rebuilds – plugins are fetched and executed at runtime.

---

## 2. High-Level Architecture

```
Strapi CMS → (Page Layout) → Next.js BFF (layout-enricher)
                │                    │
                │  Pointers to       │  Fetches from
                │  componentId       │  Artemis API
                ▼                    ▼
         Artemis API Server (port 3100)
                │
     ┌──────────┼──────────┐
     │          │          │
   Registry  Vault    Sidecar Proxy
   (plugins) (code)   (backend handlers)
     │          │          │
     └──────────┴──────────┘
                │
        Next.js Frontend (ArtemisComponentHost)
                │
         Browser (renders plugin)
```

**Core Components:**

| Component | Location | Responsibility |
|-----------|----------|----------------|
| **CMS** | Strapi v5 | Stores page layouts as JSON arrays of blocks. Artemis blocks contain only `componentId` and optional `props` / `referenceId`. |
| **Artemis API** | `apps/artemis-api` (port 3100) | Plugin registry, vault, sidecar manager, A/B testing, delivery endpoint. |
| **Next.js BFF** | `src/modules/artemis/orchestration/layout-enricher.ts` | Server-side: fetches component code and injects it into layout. |
| **ArtemisComponentHost** | `src/modules/artemis/components/ArtemisComponentHost.tsx` | Client-side: executes the delivered bundle with `new Function` and renders the plugin. |
| **DynamicPageClient** | `src/modules/cms/renderer/DynamicPageClient.tsx` | Maps CMS block types to React components (including Artemis blocks). |

---

## 3. The Plugin Lifecycle

1. **Developer writes a plugin** using standard React (JSX/TSX) and optional Hono backend.  
2. **Plugin is loaded** from NPM, GitHub, local folder, or Strapi.  
3. **Transformation Pipeline** (esbuild) bundles the plugin into a single JavaScript file:  
   - All imports resolved (except shared runtime: `react`, `react-dom`).  
   - JSX converted to `React.createElement`.  
   - A `defaultExport` variable is assigned to the default component.  
4. **Bundled code is stored** in the Component Vault (`.artemis/components/<pluginId>.js`).  
5. **Registry** records the plugin manifest and metadata.  
6. **Sidecar Backend** (if present) is mounted in-process and proxied at `/api/plugins/<pluginId>/*`.  
7. **Frontend delivery**: `GET /api/publish/component/<pluginId>` returns the bundled code and optional dynamic props.  
8. **Browser execution**: `ArtemisComponentHost` creates the component with `new Function('React', code)(React)` and renders it.

---

## 4. Plugin Structure & Manifest

A plugin is a self-contained folder with the following layout (example):

```
my-plugin/
├── plugin.json                ← Manifest (required)
├── Component.tsx              ← Main UI component (required)
├── preview/
│   └── Preview.tsx            ← Preview for Artemis panel (optional)
├── server/
│   └── index.ts               ← Hono backend (optional)
└── admin/
    └── index.tsx              ← Admin panel source (optional)
```

**Manifest (`plugin.json`):**
```json
{
  "id": "my-plugin",
  "version": "1.0.0",
  "displayName": "My Plugin",
  "author": "ACME Corp",
  "type": "ui-component",
  "backend": {
    "enabled": true,
    "runtime": "node"
  },
  "dataEndpoint": "/data",
  "theme": {
    "controls": [
      { "key": "color", "type": "color-picker", "default": "#6366F1" }
    ]
  }
}
```

The backend can optionally be written in any language (Python, Go, etc.) and run as a child process; the contract is only HTTP.

---

## 5. Transformation Pipeline & Component Vault

When a plugin is installed, `transformation-pipeline.ts` processes the main component (and optionally the backend/admin panel) using **esbuild**.

**Key steps:**

- **External libraries:** `react` and `react-dom` are marked as external (provided by the main site at runtime).  
- **All other imports** (user code, third-party libraries like `lodash`, `swiper`, `d3`) are inlined.  
- **JSX/TSX** is transformed to plain JavaScript with `React.createElement`.  
- **Output format:** IIFE that sets a `defaultExport` variable to the default component.

The resulting string is stored in the **Component Vault** (file system at `.artemis/components/<pluginId>.js`), ready to be delivered.

**Why this isolation?**  
- Dependencies never conflict between plugins.  
- The main site stays lightweight; heavy libraries live inside the plugin bundle and are loaded only when needed (no impact on Lighthouse scores).  
- Plugins can be updated independently without redeploying the frontend.

---

## 6. Delivery & Frontend Integration

The endpoint `GET /api/publish/component/:componentId` returns the bundled code:

```json
{
  "code": "var defaultExport = null; function MyComponent(props) { ... }; defaultExport = MyComponent;",
  "props": {}
}
```

If a `referenceId` query parameter is provided, Artemis first fetches dynamic props from the plugin’s `dataEndpoint`.

**In Next.js:**

1. `layout-enricher.ts` (server-only) scans the CMS layout for `blocks.artemis-block`.  
2. For each, it calls `GET /api/publish/component/:componentId` (using `Promise.allSettled` for resilience).  
3. The returned `code` and `props` are injected into the block as `initialCode`.  
4. On the client, `ArtemisComponentHost` receives `initialCode`, executes it with `new Function('React', code)(React)`, obtains the component, and renders it.

The host includes multiple fallback extraction methods to handle different bundling styles, ensuring robustness.

---

## 7. Sidecar Backend (Dynamic Serverless)

A plugin can include a backend (`server/index.ts`). Artemis mounts it **without restarting the server**.

**How it works:**

- **Sidecar Manager** (`features/backend-sidecar/sidecar-manager.ts`):  
  - Bundles the backend code (using esbuild, format CJS).  
  - Creates an instance by evaluating `new Function('Hono', code)(Hono)`.  
  - Stores the Hono app in a `Map<pluginId, Hono>`.

- **Sidecar Proxy** (`features/backend-sidecar/sidecar-proxy.ts`):  
  An Express middleware that intercepts requests to `/api/plugins/:pluginId/*`, fetches the corresponding Hono app from the manager, and forwards the request (after adjusting the path).

- **Persistence:** On server startup, `restoreAllSidecars()` reads the registry and re‑mounts all previously installed backends.

**Any language support:** If the runtime is set to `container` or `process`, Artemis spawns a child process and proxies traffic to its port.

---

## 8. Admin Panel Inside the Plugin

**The admin panel for a plugin is part of the plugin itself.**  
Artemis provides only a sandboxed `<iframe>` that loads a URL like:

```
/api/plugins/my-plugin/admin?token=JWT
```

**Inside the plugin:**

- The backend exposes a route `/admin` (or a custom path defined in the manifest).  
- This route validates the JWT token (using a helper from `@artemis/sdk`) and serves the admin UI (a full SPA, built with React, Vue, or any framework).  
- The admin UI communicates exclusively with the plugin’s own backend to modify settings.

**Benefits:**
- The host knows nothing about the admin panel’s internals.  
- Zero coupling between the plugin and the Artemis admin shell.  
- Developers can build sophisticated admin interfaces with routing, state, and custom APIs.

---

## 9. A/B Testing & Variant Resolution

Plugins can support A/B testing out of the box. Variant selection is deterministic and consistent:

- **FNV‑1a 32‑bit hash** of `projectId:userId` → picks a variant (e.g., ‘A’ or ‘B’).  
- **Instance filtering:** `GET /api/plugins/instances/:projectId?visitorId=x` returns only instances matching the resolved variant (or instances with no variant, which serve as the default layer).  
- A plugin can define multiple instances with different `config` values for each variant.

**Endpoints:**
- `GET /api/plugins/:pluginId/ab-test/status` – tells the UI if A/B is supported and lists variant instances.  
- `GET /api/plugins/ab-test/resolve?userId=x&projectId=y` – returns the assigned variant for a given user.  
- `POST /api/plugins/instances` – creates a new instance with a specific variant.

---

## 10. Security & Isolation Model

**Plugin Execution:**
- Frontend: `new Function` creates a completely isolated scope. No access to closures or global variables of the host.  
- Backend: In‑process sidecars run in the same event loop but are evaluated in a limited context. For stricter isolation, plugins can be spawned as separate processes.

**Admin Panel:**
- Iframe `sandbox` attribute restricts access to the host DOM.  
- Short‑lived JWT tokens (scoped to a single plugin) authenticate the admin requests.

**Communication:**
- All plugin‑to‑plugin communication must go through explicit APIs or the future Event Mesh (not yet implemented). No direct memory access.

**Environment:**
- CSP allows `unsafe-eval` only for trusted origins.  
- Rate limiting is global; future versions will add per‑plugin quotas.

---

## 11. API Reference (Complete Endpoints)

*(Abridged – the full list is maintained in `api.reference.md`.)*

**Registry:**  
`GET /api/plugins`, `GET /api/plugins/:id`, `POST /api/plugins/register`, `DELETE /api/plugins/:id`

**Loading:**  
`POST /api/plugins/load/npm`, `POST /api/plugins/load/github`, `POST /api/plugins/load/local`, `POST /api/plugins/load/strapi`

**Installation & Instances:**  
`POST /api/plugins/install`, `DELETE /api/plugins/install/:instanceId`, `GET /api/plugins/instances/:projectId`, `PATCH /api/plugins/instances/:instanceId/toggle`, `PUT /api/plugins/instance/:instanceId/config`

**Component Delivery:**  
`GET /api/publish/component/:componentId?referenceId=...`

**Sidecar Backend:**  
`* /api/plugins/:pluginId/*` (dynamic proxy)

**A/B Testing:**  
`GET /api/plugins/:pluginId/ab-test/status`, `GET /api/plugins/ab-test/resolve`, `POST /api/plugins/instances`

**Monitoring:**  
`GET /api/plugins/instances/:instanceId/health`, `GET /api/plugins/instances/:instanceId/stats`, `GET /api/plugins/health`

All endpoints are documented in the API reference (`api.reference.md`).

---

## 12. Enterprise Capabilities & Future Horizons

**Current Enterprise Features:**
- **Zero‑downtime plugin deployment** – No frontend rebuild, no server restart.  
- **Deterministic A/B testing** – Built‑in, with variant‑aware instance delivery.  
- **Automatic recovery** – Sidecars and instances are restored on server startup.  
- **Full isolation** – Dependencies never clash, CSS never leaks, JavaScript scopes are protected.  
- **Multi‑language backends** – Any language that speaks HTTP can be a sidecar.  
- **Composable admin panels** – Each plugin brings its own UI, completely decoupled from the host.

**Roadmap:**
- **Internal Event Mesh** – Plugins will be able to communicate via a pub/sub bus.  
- **Artemis AI Studio** – Generate plugins from natural language prompts.  
- **Global CDN Delivery** – Component code served through edge networks.  
- **Code Splitting** – Large plugins can split into multiple bundles for lazy loading.  

---

**Document maintained by:** Artemis Core Team  
**Architect:** @artemis/architect  
**Status:** Production‑ready (Phase 0–4.5 complete), ready for UI integration.