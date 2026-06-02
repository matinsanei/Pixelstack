# Artemis Universal Compiler - Technical Execution Report

## Overview
The Artemis Universal Compiler implements a "Pre-bundled External Dependency" (PBED) architecture. This allows plugins to use heavy NPM libraries (like Swiper or Three.js) without inlining them into the plugin bundle. This drastically reduces plugin size, speeds up transfers, and enables browser-level deduplication.

---

## 1. Asset-Heavy Libraries (Swiper, Three.js)

### Swiper Handling
Swiper is notoriously difficult because it requires both JS and multiple CSS files (core, navigation, pagination).
- **JS**: Wrapped into a versioned ESM module (`/api/modules/swiper@11.0.0/index.mjs`) via `esbuild`.
- **CSS**: The `ExternalModuleBuilder` scans the `node_modules/swiper` folder and copies `dist/css`, `lib/css`, and style folders into the vault.
- **Manifest**: The `Challenger` identifies `import 'swiper/css/bundle'` and adds a versioned URL to the `manifest.stylesheets` array.
- **Loading**: React 19's hoisted `<link precedence="high">` in `ArtemisComponentHost` ensures these styles are loaded before component hydration, preventing FOUC.

### Three.js Handling
Three.js is massive (~1MB). 
- **Tree-shaking**: Even if a plugin imports `three`, `esbuild` tree-shakes it during the PBED building phase. If the plugin only uses `Vector3`, the resulting module in the vault will only contain what's needed for `Vector3`.
- **Global Registry**: If five components use `three@0.160.0`, the browser only downloads it once.

---

## 2. Dependency Deduplication Strategy

The system uses a **Versioned Vault** strategy to prevent redundant loads:

1. **Physical Deduplication**: 
   - Modules are stored in `.artemis/modules/packagename@version/`. 
   - If `plugin-A` and `plugin-B` both request `framer-motion@11.0.0`, the system detects the folder exists and skips the build process.

2. **Runtime Deduplication**:
   - `ArtemisComponentHost` maintains a `global.__artemis_registry__`.
   - Before loading a plugin, it checks the registry for the module URL. 
   - If another plugin is already loading or has loaded that specific version, it awaits the existing promise instead of triggering a new `import()`.

3. **React Consistency (The Bridge)**:
   - To prevent multiple instances of React (which breaks Hooks), all external modules are aliased during bundling to a "Bridge Module".
   - `react` and `react-dom` in external packages point to `/api/modules/core/react-bridge.mjs`.
   - This bridge simply re-exports the host's `window.__ARTEMIS_REACT__`.

---

## 3. Compilation & Volume Reduction (Tree-shaking)

The `ExternalModuleBuilderService` uses a specialized `esbuild` pipeline for volume reduction:

```typescript
await esbuild.build({
  entryPoints: [packageName],
  bundle: true,
  format: 'esm',
  minify: true,
  platform: 'browser',
  target: 'es2022',
  alias: {
    'react': '/api/modules/core/react-bridge.mjs'
  }
});
```

- **Aggressive Tree-shaking**: Because `bundle: true` is set, `esbuild` crawls the dependency graph and only includes code reachable from the entry point.
- **Minification**: All modules are minified, removing comments and whitespace.
- **Modern Target**: By targeting `es2022`, we avoid heavy polyfills that would increase file size, relying on the modern browser environment of the PixelStack enterprise platform.

---

## 4. Manifest-driven Delivery

The `DependencyManifest` is the "glue" that allows the frontend to be "dumb" and fast:

```json
{
  "pluginId": "marketing-hero",
  "dependencies": {
    "framer-motion": "11.0.3",
    "swiper": "11.0.0"
  },
  "stylesheets": [
    "/api/modules/swiper@11.0.0/css/bundle.css"
  ]
}
```

The host reads this manifest, starts preloading everything in parallel, and only executes the plugin code once the environment is fully hydrated with its dependencies.
