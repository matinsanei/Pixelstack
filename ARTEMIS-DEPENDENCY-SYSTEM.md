# Artemis Universal Dependency System (Enterprise v1.0)

## Overview
Artemis now supports a **Universal Dependency Architecture** that allows plugins to import any NPM package without bundling it into their source code. This eliminates duplicate code, reduces cold start times, and enables plugins to use heavy libraries (Three.js, Swiper, GSAP) seamlessly.

## Key Components

### 1. The Challenger Compiler Pass (`extract-external-deps`)
During plugin installation, the compiler intercepts "bare imports":
- `import * as THREE from 'three'` is rewritten to `const THREE = __artemis_deps__["three"];`.
- CSS imports like `import 'swiper/css'` are stripped from JS but recorded in the `manifest.json`.

### 2. Just-In-Time ESM Module Builder
When a plugin is bundled, the API looks up the required dependencies. If they haven't been built as ESM modules yet:
- Artemis fetches them from the internal registry.
- **esbuild** bundles them into a browser-native ESM module.
- `react` and `react-dom` are aliased to the **Artemis React Bridge**, ensuring third-party libraries use the host application's React state.

### 3. Smart Runtime Orchestration
The `ArtemisComponentHost` (Next.js) manages the plugin lifecycle:
1. **Manifest Fetching**: Retrieves `manifest.json` for the specific component version.
2. **Parallel Preloading**: Uses native browser `import()` to load all dependencies from `/api/modules/...` in parallel.
3. **Deduplication**: Uses a global `window.__artemis_registry__` to ensure a module is only loaded once per session across all plugins.
4. **Style Hoisting**: Inject external library CSS via React 19's hoisted `<link>` tags, preventing FOUC/CLS.
5. **Sync Execution**: After preloading, the plugin is executed via `new Function` with all dependencies injected as a synchronous object.

## Directory Structure
- `cms-middleware/apps/artemis-api/.artemis/modules/`: Cache for compiled ESM packages.
- `cms-middleware/apps/artemis-api/.artemis/components/`: Vault containing `.js`, `.css`, and `.manifest.json` for each component.

## Usage
Simply write standard React code:
```tsx
import React, { useEffect } from 'react';
import * as THREE from 'three';

export default function MyPlugin() {
  useEffect(() => {
     console.log('Three.js version:', THREE.REVISION);
  }, []);
  return <div>3D Plugin Loaded!</div>;
}
```

## Security & Caching
- Modules are served with `Cache-Control: immutable`, making them CDN-perfect.
- Every package version lives side-by-side (`three@0.160.0` and `three@0.170.0` can coexist).

---
*Artemis: The First True Universal Plugin Runtime.*
