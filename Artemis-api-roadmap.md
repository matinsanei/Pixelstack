# 🗺️ Artemis Enterprise Roadmap (Post‑Challenger Modularization)

**Last updated:** 2026‑05‑10  
**Status:** Plugin Runtime Core – Production‑Ready  
**Next target:** Public Beta with Plugin Marketplace & GreenBox Kernel Observability

---

## 1. Q2 2026 (current cycle) – **Foundation Hardening**

| Epic | Tasks |
|------|-------|
| **Bundler bulletproofing** | Atomic unit tests for every `TransformPass`; stress tests with >100 local modules; dynamic‑import pass (PoC) |
| **CSS & Theming** | Tailwind CSS extraction service (scan plugin code → generate minimal CSS alongside JS bundle); `dark:` class support without site rebuild |
| **Dev Experience** | Source map generation (inline `//# sourceMappingURL`); proper error messages with original file/line in Artemis Host |
| **Artemis Electron panel** | Plugin installer wizard (NPM/GitHub/Local with progress); A/B test editor (edit experiment, variant config); system‑wide dark/light theme polish |

---

## 2. Q3 2026 – **Security & Multi‑Tenancy**

| Epic | Tasks |
|------|-------|
| **Plugin sandboxing** | Web Worker execution mode (DOM‑isolated); iframe sandbox with `allow-scripts`; CSP fine‑tuning per plugin origin |
| **Authenticated registry** | Plugin signing & verification (Ed25519); private plugin scope per project; rate‑limiting per plugin backend |
| **Multi‑tenant isolation** | Per‑project Redis namespaces; per‑tenant plugin instance caps; resource quotas (CPU/memory) for sidecar backends |

---

## 3. Q4 2026 – **Plugin Ecosystem & Marketplace**

| Epic | Tasks |
|------|-------|
| **Artemis Cloud Registry** | Central plugin repository (Artemis CLI `artemis publish`); public/private visibility; version resolution with SemVer |
| **Plugin monetization** | License key validation; subscription‑based plugin billing; revenue sharing for marketplace publishers |
| **Starter plugins** | Official plugins: `artemis-analytics`, `artemis‑livechat`, `artemis‑seo‑auditor`, `artemis‑3d‑viewer` (Three.js) |
| **Third‑party SDKs** | `@artemis/sdk` v2 with typed `definePlugin`, `useArtemisProps`, `callSidecar`; CLI `create-artemis-plugin` |

---

## 4. Q1‑Q2 2027 – **GreenBox Integration (Kernel‑Level AIOps)**

| Epic | Tasks |
|------|-------|
| **GreenBox Core** | eBPF probe aggregator (Rust/Aya); L1‑cache ring‑buffer logger; Worpen rule engine integration |
| **Artemis <-> GreenBox bridge** | Health dashboards inside Artemis panel for each plugin; auto‑remediation rules triggered by plugin metrics |
| **AI‑driven RCA** | MCP server bridging LLM → Worpen; deterministic JSON rule execution; conversational query interface in UI |

---

## 5. H2 2027 – **Global Scale & Enterprise Readiness**

| Epic | Tasks |
|------|-------|
| **Edge delivery** | Component Vault served via CDN (Cloudflare/ArvanCloud); lazy‑load plugin bundles per page block |
| **Compliance** | SOC 2 / GDPR audit logging; data residency per tenant; RBAC with fine‑grained permissions |
| **Public launch** | Enterprise pricing tiers; SLA‑backed support; white‑label deployment for agencies |

---

> **Roadmap philosophy:**  
> The Challenger modularisation proved the architecture can handle massive complexity.  
> Every future feature – from 3D plugins to kernel‑level auto‑remediation – builds on this same pipeline.  
> Artemis is no longer a project. It is a **platform**.

---

# 🏆 Commit Message

```
feat(artemis): modularize Challenger transformer into enterprise-grade TransformPipeline

BREAKING CHANGE: The monolithic `challenger-transformer.ts` has been
replaced by a modular pipeline of independent transformation passes.
The old file is now a thin re-export for backward compatibility.

Architecture:
- Introduced `TransformPass` interface (name + Babel visitor)
- Created `TransformPipeline` class to compose and run passes sequentially
- Extracted 9 passes into `transform/passes/`:
  * `external-imports`    → replaces `import React from 'react'` with host variables
  * `local-imports`       → converts `./path` to `__artemis_require__(...)` (skips `import type`)
  * `strip-types`         → removes TypeScript annotations, interfaces, enums
  * `jsx-element`         → transforms JSX elements to `React.createElement`
  * `jsx-fragment`        → transforms `<>...</>` to `React.createElement(React.Fragment, ...)`
  * `export-default`      → converts `export default` to `module.exports = { default: ... }`
  * `named-exports`       → aggregates `export const/function/class` into `module.exports = { ... }`
  * `template-literals`   → converts template literals to string concatenation (`+`)
  * `default-export-shim` → shims old‑style `defaultExport = X` to `module.exports`
- Added `helpers/transform-children.ts` (shared between JSXElement and JSXFragment)
- Added `transform/types.ts` with shared type definitions
- Updated `transform-pipeline.ts` with default pipeline instance and `transformModule` export

Key bugfixes:
- Named exports now auto‑generate `module.exports` (previously empty)
- `import type` correctly removed instead of being converted to `require`
- `aria-*` attributes properly quoted when not valid JS identifiers
- Template literals safely converted (no backtick collision in host wrappers)
- `traverse is not a function` prevented with defensive ESM/CJS import
- Fragment children correctly captured even after prior transformation

Stress test:
- A 450‑line stress‑test plugin with 6 local modules, 200 repeated JSX elements,
  cross‑referencing imports, type‑only files, and mixed default/named exports
  passed bundling and runtime execution flawlessly.

Impact:
- Each pass is now independently testable, debuggable, and replaceable
- New transformation passes can be added without touching existing logic
- The bundler is fully anti‑fragile for production usage
- Backward compatibility maintained for all existing plugins

This concludes the Senior‑level architectural refactor of the Artemis
bundling engine – ready for the next frontier: dynamic imports,
CSS extraction, and source maps.
```