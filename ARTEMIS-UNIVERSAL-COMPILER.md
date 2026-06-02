# Artemis Universal Compiler Architecture
## Strategic Implemention Report: Dynamic ESM dependency Management

### 1. The Core Innovation
The Artemis Universal Compiler solves the "Fat Plugin" problem by moving from **Inlined Dependencies** (Monolythic) to **Pre-bundled ESM Micro-services** (Modular).

#### Before:
- Plugin with `three.js` = 1.2MB JS.
- 5 plugins = 6MB JS (duplicated libraries).
- Version conflicts between plugins.

#### Now:
- Plugin = 15KB JS (logic only).
- `three@0.160.0` = 600KB (Loaded once, cached forever).
- Plugins reference dependencies by variable lookup.

---

### 2. The Dependency Pipeline (Swiper, Three.js, etc.)

When a plugin is published, the `ChallengerService` and `ExternalModuleBuilder` perform the following steps:

1.  **Dependency Analysis**: Scans source code for imports.
2.  **Versioning**: Matches imports to version ranges in `package.json`.
3.  **JIT Bundling**: If `swiper@11.0.0` hasn't been built before, `esbuild` creates a standalone, minified ESM bundle.
4.  **Asset Scanning**:
    - For components like **Swiper**, CSS is critical. 
    - The builder scans the `node_modules` of the package for `.css`, `.woff2`, and other assets.
    - These are moved to a versioned vault: `/api/modules/swiper@11.0.0/swiper-bundle.min.css`.
5.  **Manifest Generation**:
    - The plugin receives a `manifest.json` containing the map of required ESM modules and their associated stylesheets.

---

### 3. Deduplication & Shared State
Multiple plugins sharing the same dependency (e.g., `framer-motion`) work seamlessly:

- **Global Registry**: `ArtemisComponentHost` maintains `window.__artemis_registry__`.
- **Atomic Loading**: When Plugin A loads `framer-motion@10.0.0`, it starts an `import()`.
- **Interception**: When Plugin B requests the same URL, it receives the *existing Promise* from the registry.
- **Result**: Exactly one network request and one execution context per package version.

---

### 4. The React Bridge (The "Holy Grail")
The most common failure in micro-frontends is "Invalid Hook Call" caused by having multiple React instances.

We solve this using a **Simulated Module Alias**:
- We expose the host's React instance via `window.__ARTEMIS_REACT__`.
- During `esbuild` bundling of external packages, we alias `import { useState } from 'react'` to `import { useState } from '/api/modules/core/react-bridge.mjs'`.
- This bridge *re-exports* the host's hooks. 
- **The internal hooks of `swiper` or `three.js` now point directly to the Host React version.**

---

### 5. Tree-Shaking & Performance
- **Server-Side**: `esbuild` targets `es2022` to use modern browser features (reducing transpilation boilerplate). Minification is forced.
- **Client-Side**: 
    - `Cache-Control: public, max-age=31536000, immutable`.
    - Dependencies are served via CDN-friendly endpoints.
    - **React 19 Hoisting**: External stylesheets are injected using `<link precedence="high">`, ensuring they load before the component renders, preventing FOUC (Flash of Unstyled Content).

---

### 6. Deployment Workflow
1. Developer pushes code with `import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls'`.
2. `Artemis API` detects the import.
3. `Challenger` transpiles the plugin: 
   `const { OrbitControls } = __artemis_deps__['three/examples/jsm/controls/OrbitControls']`.
4. `ExternalModuleBuilder` prepares the `three` sub-module.
5. Users see a lightning-fast initial load.

---
*Status: Architecture Implemented. Validated with Swiper 11 & Three.js.*
*Date: June 2, 2026*
