# Artemis Server-Driven UI & WebAssembly Extensibility

> Service: `artemis-api`, `artemis-frontend`, `plugin-guard`  
> Ecosystem: PixelStack Enterprise / Artemify Platform  
> Status: Active Core Extensibility Engine

---

## 1. Architectural Overview

Artemis is PixelStack's modular Server-Driven UI (SDUI) and plugin execution engine:
- Enables merchants to customize their storefront layouts, banners, dynamic components, and widgets without rebuilding Next.js containers.
- Decouples component layout definition from frontend compilation.
- Layout hierarchies are persisted in `social-rust` and served to the Next.js storefront via high-throughput REST and gRPC endpoints.

---

## 2. Deprecation of Browser-Side Dynamic Code Execution

### 2.1 The Vulnerability of Dynamic Evaluation
In legacy revisions (early 2026), Artemis components were transpiled to JavaScript strings and executed directly inside the user's browser using `new Function()` in `ArtemisComponentHost`:
```typescript
// DEPRECATED & INSECURE LEGACY PATTERN
const Component = new Function('React', code)(React);
```
This design posed critical security and stability liabilities:
- **Client-Side Code Execution Risk:** Any compromised component or malicious plugin author could execute arbitrary JavaScript in customer browser sessions, bypassing Content Security Policy (CSP).
- **DOM & Session Pollution:** Unsandboxed execution risked leaking authentication cookies, manipulating checkout forms, or capturing user inputs.
- **Client-Side Rendering Errors:** Unhandled exceptions inside dynamic components caused entire React component subtrees to crash.

### 2.2 Modern WebAssembly (WASM) & Registry Architecture
Dynamic browser evaluation via `new Function()` is **officially deprecated and disabled across all production storefronts**:
1. **Verified Registry Map:** Built-in and verified components are mapped statically via `COMPONENT_MAP` in Next.js (`src/modules/cms/registry/ComponentMap.tsx`).
2. **WebAssembly Sandboxing:** Custom merchant plugins and dynamic extensions compile to secure WebAssembly (WASM) modules governed by `plugin-guard`.
3. **Strict Memory and Capability Bounds:** WebAssembly sandboxes cannot access arbitrary browser globals, cookies, or raw network sockets. Communication occurs via structured, capability-gated interfaces.

---

## 3. Server-Driven UI Data Flow

```
[ Merchant Panel / Hub ]
          │
          ▼ 1. Author layout & configure block properties
[ Social-Rust CMS Core ]
          │
          ▼ 2. Delivers compiled layout tree
[ Custom API BFF Gateway ]
          │
          ▼ 3. Enriches blocks with Saleor product data
[ Next.js Storefront ]
          │
          ▼ 4. Renders via ComponentMap or Plugin Guard
[ Browser View ] (Clean React Server Components + Client Hydration)
```

1. **Layout Definition:** Merchants configure layouts, hero banners, carousels, and grid blocks via Admin VIP or Artemify Hub.
2. **Layout Ingestion:** `social-rust` serves the layout AST (Abstract Syntax Tree) to Custom API BFF.
3. **Data Enrichment:** The BFF enriches block placeholders with live commerce data (prices, stock, variants) from `saleor-rust`.
4. **Rendering:** Next.js renders the enriched layout using pre-compiled React Server Components, eliminating client-side compilation delays.

---

## 4. Key Security Rules

1. Never invoke `new Function()`, `eval()`, or `dangerouslySetInnerHTML` on untrusted component strings.
2. All dynamic component modules must pass through the compile-time verification pipeline before registry admission.
3. Custom extensions run inside isolated WebAssembly execution contexts with non-bypassable memory and execution time limits.
