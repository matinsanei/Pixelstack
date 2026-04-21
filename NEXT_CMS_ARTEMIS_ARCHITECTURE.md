
# Artemis Architecture – Dynamic Component Delivery for CMS-Driven Next.js

> **Purpose:** This document describes the runtime component federation system (codenamed “Artemis”) that enables CMS-managed pages to load and execute React components delivered from an external component vault – without rebuilding the Next.js application.

---

## 1. High‑Level Concept

Artemis decouples **component code** and **component data** from the CMS. The CMS only stores pointers (`componentId` + optional `referenceId`), while the actual component source code and its dynamic props are fetched on‑the‑fly from the **Artemis Component Vault** (a separate service).

**Result:** Marketing teams can compose pages in the CMS, and developers can deploy new or updated components independently – zero redeploys of the frontend.

---

## 2. Core Components

| Component | Location | Responsibility |
|-----------|----------|----------------|
| **CMS** | Headless CMS (Strapi v5) | Provides page layout as a JSON array of blocks. Artemis blocks contain only `componentId` and `props` (or a `referenceId`). |
| **Artemis Vault** | External service (mock: `localhost:3100`) | Stores component source code (plain JavaScript using `React.createElement`) and optionally fetches dynamic props based on `referenceId`. |
| **BFF / Layout Enricher** | `src/modules/artemis/orchestration/layout-enricher.ts` | Server‑side function that finds all Artemis blocks, fetches code (and props) in parallel using `Promise.allSettled`, and injects an `initialCode` field into each block. |
| **ArtemisComponentHost** | `src/modules/artemis/components/ArtemisComponentHost.tsx` | Client‑side component that receives `initialCode` and `props`, executes the code via `new Function('React', ...)`, and renders the resolved component. |
| **DynamicPageClient** | `src/modules/cms/renderer/DynamicPageClient.tsx` | Client‑side page renderer that maps CMS blocks to React components using `COMPONENT_MAP`. For Artemis blocks it renders `<ArtemisComponentHost>`. |

---

## 3. Complete Data Flow (Step‑by‑Step)

```
User request → Next.js (SSR) → getPageLayout(slug) → CMS returns layout JSON
                                 │
                                 ▼
                     enrichLayoutWithArtemisCode(layout)
                                 │
                ┌────────────────┼────────────────┐
                ▼                ▼                ▼
          find Artemis     fetch code from    (optional) fetch
          blocks           Artemis Vault      dynamic props
                │                │                │
                └────────────────┼────────────────┘
                                 ▼
                     inject initialCode & props into layout
                                 │
                                 ▼
                     DynamicPageClient (client component)
                                 │
                                 ▼
                     ArtemisComponentHost receives initialCode
                                 │
                                 ▼
            new Function('React', code) + React argument
                                 │
                                 ▼
                     Component rendered in browser
```

### 3.1 Server‑Side (SSR)

- `enrichLayoutWithArtemisCode` scans `layout` for objects where `type === 'blocks.artemis-block'` or `__component === 'blocks.artemis-block'`.
- For each, it calls `getArtemisComponentCode(componentId)` (and optionally a data endpoint).
- All promises are awaited with `Promise.allSettled` – a single failing component does **not** break the whole page.
- The fetched code string is stored as `data.initialCode` inside the block.
- The enriched layout is passed to `DynamicPageClient` as a prop.

### 3.2 Client‑Side (Hydration & Runtime)

- `DynamicPageClient` maps `blocks.artemis-block` to `ArtemisComponentHost`.
- `ArtemisComponentHost` uses `useEffect` to:
  - Decode base64 if needed.
  - Create a function: `new Function('React', 'let defaultExport = null; ' + code + ' return defaultExport;')`.
  - Execute with `React` as argument (provides `React.createElement` etc.).
  - Store the resulting component in state.
- While loading, a `LoadingSpinner` (or skeleton) is shown.
- Once resolved, the real component is rendered with the given props.

---

## 4. Important Constraints (‼️ Read for AI)

Because the component code is executed inside `new Function`, the following **restrictions** apply:

| ❌ Not allowed | ✅ Required alternative |
|----------------|-------------------------|
| JSX syntax (`<div>`) | `React.createElement('div', ...)` |
| `import` statements | Use global `React` object (passed as argument) |
| `export default` | The code must assign the component to `defaultExport` (the host looks for it) |
| `require()` | Not available – use ES modules style only if transpiled |
| `'use client'` directive (optional) | Can be present, but has no effect inside `new Function` |

**Example of a valid component code stored in the Artemis Vault:**

```javascript
function PromoBanner({ title, message, type = 'info' }) {
  return React.createElement('div', { className: 'banner' },
    React.createElement('h2', null, title),
    React.createElement('p', null, message)
  );
}
defaultExport = PromoBanner;
```

> **Note:** The Artemis Vault can also pre‑transpile JSX (using Babel) before storing. In that case the delivered code will already be plain JavaScript without JSX.

---

## 5. Folder Structure (Relevant Paths)

```
src/modules/artemis/
├── components/
│   └── ArtemisComponentHost.tsx      # Client‑side executor
├── lib/
│   └── api.ts                         # Server‑only fetch function (getArtemisComponentCode)
├── orchestration/
│   └── layout-enricher.ts             # SSR enrichment logic
└── types/
    └── index.ts                       # TypeScript interfaces

src/modules/cms/
├── renderer/
│   └── DynamicPageClient.tsx          # Page renderer using COMPONENT_MAP
└── registry/
    └── ComponentMap.tsx               # Maps block types to React components
```

---

## 6. Environment Variables & API Endpoints

| Variable | Default | Description |
|----------|---------|-------------|
| `ARTEMIS_API_URL` | `http://localhost:3100` | Base URL of the Artemis Vault service. |
| `API_BASE_URL` (CMS) | `http://custom-api:3000` | URL of the CMS layout API (`/api/layout/:slug`). |

**Expected Artemis API endpoints:**

- `GET /api/publish/component/:componentId` → returns `{ code: string }`
- (optional) `GET /api/publish/component-data/:componentId/:referenceId` → returns `{ props: object }`

---

## 7. Caching & Performance Recommendations

- **Redis** can cache `code` responses to reduce latency (TTL 1 hour).
- **Varnish** or Next.js `cache: 'force-cache'` can cache entire pages.
- Always use **skeleton screens** with fixed dimensions to prevent CLS.
- For components above the fold, consider `priority` flag or **synchronous fetch** (avoid `useEffect`).

---

## 8. Common Pitfalls & Solutions

| Problem | Likely cause | Fix |
|---------|--------------|-----|
| `Unexpected token '<'` | JSX not transpiled | Convert JSX to `React.createElement` or add Babel step in Artemis Vault. |
| `require is not defined` | Code contains CommonJS (`require`) | Use ES modules or ensure target is browser (set `modules: false` in Babel). |
| `export declarations may only appear at top level` | `export default` used inside `new Function` | Replace with `defaultExport = ...` (the host expects this). |
| `params.slug` is undefined (Next.js 15+) | `params` is a Promise | Use `const { slug } = await params`. |
| Component not updating after props change | `useEffect` dependency array missing `props` | Add `props` to the `useEffect` deps or use `useMemo` for props. |

---

## 9. Extending the System

### 9.1 Adding a New Artemis Component

1. Write the component using `React.createElement` (or JSX that gets transpiled server‑side).
2. Store it in the Artemis Vault under a unique `componentId`.
3. In the CMS, create an Artemis block with that `componentId` and the required `props`.
4. Deploy – no frontend rebuild needed.

### 9.2 Adding Dynamic Props from Artemis

Modify `layout-enricher.ts` to also call an Artemis data endpoint using the `referenceId` stored in the CMS block. Merge the returned props with the existing ones before injection.

### 9.3 Security Hardening

- Use API keys or JWT tokens for Artemis endpoints.
- Set a strict Content Security Policy (CSP) that allows `'unsafe-eval'` only for trusted domains.
- Consider moving component execution to a Web Worker.

---

## 10. Relationship with Next.js App Router

- Pages are defined in `app/(main)/[...slug]/page.tsx` (catch‑all route) and `app/(main)/page.tsx` (homepage).
- Both use `enrichLayoutWithArtemisCode` to inject Artemis component code.
- `params` is a Promise – always `await params` before accessing properties.
- Streaming SSR (`loading.js` + `<Suspense>`) can be used to show skeletons while Artemis components load.

---

## 11. AI Assistant Guidelines

When you see code related to `ArtemisComponentHost`, `enrichLayoutWithArtemisCode`, or `blocks.artemis-block`, remember:

- This is **not** a standard React component import – it’s a runtime‑loaded component.
- The component code is delivered as a string and evaluated with `new Function`.
- Never suggest adding `import` statements inside the component code stored in Artemis.
- When modifying `layout-enricher.ts`, always use `Promise.allSettled` and never throw unhandled errors that would crash the whole page.
- For performance, recommend caching and skeleton screens.

---

## 12. Further Reading

- [Next.js Dynamic Routes](https://nextjs.org/docs/app/building-your-application/routing/dynamic-routes)
- [React without JSX](https://react.dev/learn/writing-markup-with-jsx#what-is-jsx)
- [`new Function` documentation](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function)
- [Promise.allSettled()](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/allSettled)

---

*Last updated: 2026-04-21 – compatible with Next.js 16.1.6 and PixelStack Enterprise infrastructure.*
