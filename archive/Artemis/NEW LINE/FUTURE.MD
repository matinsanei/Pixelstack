# Artemis Styling & Dependency Architecture: From Chaos to Enterprise Plugin Runtime

**Author:** Matin Sanei  
**Project:** PixelStack – Artemis Plugin Runtime  
**Date:** May 2026  
**Version:** 1.0

---

## 1. Abstract

Artemis is a browser-side plugin runtime that executes React components bundled into JavaScript strings via `new Function`. This document details the evolution of our approach to styling and third‑party dependency management—from repeated failures with traditional CSS injection and Tailwind extraction, through to a breakthrough with inline styles, and finally to a comprehensive architectural blueprint that will make Artemis the first truly universal plugin platform.

We chronicle every major attempt, explain why each fell short, and present the final hybrid architecture that combines **inline Tailwind compilation**, **external dependency extraction**, **CDN‑based shared library loading**, and **React 19 resource hoisting** to achieve zero style conflicts, instant plugin delivery, and support for any npm package.

---

## 2. The Challenge

Artemis plugins are written in JSX with Tailwind CSS and may import third‑party libraries (e.g., Swiper, Three.js). The host is a Next.js 16 application with its own global styles, dark mode, and Tailwind configuration. The runtime must:

1. **Isolate plugin styles** – no leakage to/from the host.
2. **Support dynamic theme** – plugins adapt to host dark/light mode without explicit `dark:` classes.
3. **Avoid rebuilding the host** – plugins are installed post‑deployment.
4. **Load heavy npm packages** – Swiper, Three.js, etc. – without duplication or host contamination.
5. **Prevent FOUC and CLS** – styles must be ready before the plugin renders.

---

## 3. The Journey of Styling Solutions

### 3.1 Raw `<style>` Injection (First Attempt)

**Method:** Inject CSS via `useEffect` by creating a `<style>` tag with `document.head.appendChild`.

**Outcome:**
- Works for simple demos.
- Severe **Cumulative Layout Shift** (CLS) because the style tag is added after first paint.
- In React 19 Server Components, caused **duplicate serialisation** of `<style>` tags and memory bloat.
- No caching possible – every page load re‑parses the same CSS.

**Why it failed:** CSS is not available during initial render; browser paints before styles are applied.

---

### 3.2 Scoped CSS with Double Class Specificity

**Method:** Wrap plugin in `<div class="artemis-root artemis-root">`, prefix all generated CSS selectors with `.artemis-root.artemis-root`.

**Outcome:**
- Increased specificity to `(0,2,x)`, preventing many host overrides.
- Gradient classes like `from-slate-900` still broke because host’s global resets (unlayered `*` rules) re‑set CSS variables like `--tw-gradient-from` to `transparent`.

**Why it failed:** Even with high specificity, **unlayered** host styles have higher priority than any layered (or scoped) rules according to the cascade. The host’s `*, :before, :after` declarations reset gradient variables globally.

---

### 3.3 Cascade Layers (`@layer artemis`)

**Method:** Wrap generated CSS in `@layer artemis` to give it lower priority than unlayered host styles.

**Outcome:**
- Immediately reversed expected behavior: unlayered host styles won even more easily.

**Why it failed:** The CSS Cascade Layers specification states that **unlayered styles always beat layered ones**. Since the host’s global resets are unlayered, they overrode even the high‑specificity scoped rules. This approach was quickly abandoned.

---

### 3.4 Color Tokenization & Runtime Inversion

**Method:** Replace Tailwind’s hardcoded hex colors with CSS custom properties (e.g., `#0f172a` → `var(--art-slate-900)`) at build time. At runtime, a `MutationObserver` on the `<html>` class toggles the values of these properties to achieve automatic dark mode.

**Outcome:**
- Demonstrated that **conceptually** automatic inversion works.
- For colours that were tokenised, the inversion was perfect.
- However, only a limited colour palette was tokenised (slate, gray, purple, blue, white/black). Any colour not in the map (e.g., `indigo-900`, `rose-500`) remained static.

**Why it was not enough:**
- The tokenizer had to handle **hex 3‑digit**, **rgb()**, **rgba()**, **hsl()** — each new format required manual regex additions.
- Generated CSS often contained a trailing `)` after the variable (e.g., `var(--art-black))`), which broke the rule entirely.
- Inline `style` attributes (e.g., `style={{ color: '...' }}`) were never touched.

---

### 3.5 UnoCSS Integration

**Method:** Replace PostCSS/Tailwind JIT with UnoCSS (`@unocss/core` + `presetWind`) for faster, on‑demand CSS generation. Use its built‑in `important: '.artemis-root.artemis-root'` option to achieve scoping without manual prefixing.

**Outcome:**
- CSS generation became **10× faster** and much cleaner (using `:is()`).
- Scoping worked out‑of‑the‑box.
- All colours were automatically mapped to `var(--art-*)` via a comprehensive theme configuration.
- However, the same runtime inversion issue remained: the host `globals.css` did not define all required custom properties (e.g., `indigo`, `rose`, `purple`), so those colours still did not invert.

---

### 3.6 External Stylesheet & CDN Delivery

**Method:** Instead of injecting a `<style>` tag, serve plugin CSS via an API endpoint (`/api/artemis/css/[pluginId]?v=hash`) with immutable caching headers. The host uses a `<link rel="stylesheet" precedence="high">` (React 19 hoisting) to load it.

**Outcome:**
- **FOUC eliminated** – React 19 suspends rendering until the stylesheet loads.
- **CDN cacheable** – versioned URLs allow `max-age=31536000, immutable`.
- **CSS successfully delivered** – the pipeline from Vault to browser worked.
- However, the CSS **still did not render correctly** because of the underlying cascade and missing custom properties. The stylesheet was loaded, but the rules inside were overridden or incomplete.

**Why the CSS extraction ultimately failed in production:**
- The host’s global resets continued to override gradient variables.
- Not all required colour variables were defined in `globals.css`.
- Third‑party library CSS (e.g., Swiper) was never handled.
- Dynamic classes (added by libraries at runtime) could never be captured by a build‑time extractor.

---

### 3.7 Inline Styles – The Breakthrough (Demo Success)

**Method:** Instruct the AI to use **inline styles** exclusively (`style={{ ... }}`). No Tailwind classes, no external CSS. The plugin becomes a self‑contained JavaScript function.

**Outcome:**
- **Perfect isolation** – inline styles are immune to any host CSS.
- **Zero FOUC/CLS** – styles are part of the HTML.
- **Dark mode** could be achieved manually or via future `useMediaQuery` hooks.
- **Demo was flawless** – the beautiful “Hello Artemis” enterprise hero rendered instantly with no style issues.

This proved the core concept: **if a plugin can be authored with inline styles, Artemis can execute it flawlessly.**

---

## 4. What Worked & What Didn’t

| Approach | Isolation | Dynamic Theme | 3rd‑Party Support | FOUC/CLS | Scalability |
|----------|-----------|---------------|-------------------|----------|-------------|
| Raw `<style>` injection | ❌ | ❌ | ❌ | ❌ | ❌ |
| Scoped CSS (Double Class) | 🟡 | 🟡 | ❌ | ❌ | ✅ |
| `@layer` | ❌ | ❌ | ❌ | ❌ | ❌ |
| Tokenization + Inversion | 🟡 | ✅ (limited) | ❌ | 🟡 | 🟡 |
| UnoCSS + CDN `<link>` | ✅ | 🟡 (missing vars) | ❌ | ✅ | ✅ |
| **Inline Styles (Demo)** | ✅ | 🟡 (manual) | ❌ | ✅ | ✅ |

**Key Insight:** Inline styles solved isolation perfectly, but they cannot scale to complex plugins that need hover states, responsive breakpoints, or third‑party libraries. We need a hybrid system.

---

## 5. Current Production Architecture

Artemis now uses a **dual‑path CSS delivery** system:

### 5.1 Backend Pipeline

```
Plugin Source (JSX + Tailwind)
    │
    ▼
Challenger Bundler (9 passes)
    │
    ├── JavaScript bundle string
    │
    ▼
CssExtractorService (UnoCSS)
    │
    ├── Generate scoped, tokenized CSS
    │
    ▼
Component Vault (stores .js and .css)
    │
    ▼
API Routes:
  /api/artemis/css/:pluginId   → serves CSS with immutable cache
  /api/artemis/manifest/:pluginId → returns metadata + externals list
```

### 5.2 Frontend Delivery

- `ArtemisComponentHost` renders a `<link rel="stylesheet" precedence="high">` to the CSS endpoint.
- React 19 hoists this link to `<head>` and suspends the component until the CSS loads.
- The wrapper uses `class="artemis-root artemis-root"` for scoping.
- Dark mode is driven by CSS custom properties defined in the host’s `globals.css`.

This pipeline **successfully delivers CSS to the browser** and works for simple plugins. However, the **production‑grade Tailwind CSS extraction still suffers from cascade conflicts and incomplete token coverage**.

---

## 6. The Inline Styles Advantage

The demo plugin with inline styles demonstrated that Artemis can run **any** React component instantly, with zero style conflicts, zero FOUC, and zero external dependencies. This is our **baseline for guaranteed isolation**.

For many use‑cases (simple hero sections, banners, custom cards), inline styles are sufficient and will be the recommended authoring approach for AI‑generated plugins.

---

## 7. The Unsolved: Full Tailwind CSS Extraction in Production

Despite building a complete CSS extraction and delivery pipeline, we were unable to make **Tailwind‑based plugins render correctly in production** due to:

1. **Global cascade overrides:** The host’s unlayered resets continue to override gradient variables.
2. **Missing custom properties:** Not every Tailwind color shade was defined in `globals.css`.
3. **Inline styles in source:** AI sometimes uses inline styles mixed with Tailwind classes; the extractor cannot handle the inline ones.
4. **Third‑party libraries:** Their CSS is completely unmanaged and would leak into the host.

We have not yet run a plugin that imports an npm package (e.g., Swiper). The current CSS extraction pipeline is not designed to handle external CSS – it only processes Tailwind classes found in the plugin’s own code.

---

## 8. Future Vision: The Universal Plugin Runtime

The final architecture will combine **three pillars**:

1. **Tailwind‑to‑Inline Compiler** – a new Challenger pass that converts all Tailwind classes to inline styles at build time. This eliminates the need for any CSS extraction, scoping, or CDN delivery for Tailwind‑based plugins. The plugin bundle becomes self‑contained.

2. **External Dependency Extraction & Shared Loading** – a new Challenger pass that identifies imports of declared external packages (from `plugin.json`), extracts their source files (JS & CSS), stores them in the Vault/CDN, and replaces the import with a runtime loader call. A `ResourceLoader` on the frontend ensures these libraries are loaded once and shared across plugins.

3. **Orchestration Layer** – the `ArtemisComponentHost` coordinates the loading of external resources and the execution of the plugin. It uses React 19’s native resource hoisting for optimal performance.

### 8.1 `plugin.json` Extension

```json
{
  "externals": {
    "swiper": {
      "version": "11.2.0",
      "js": "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.js",
      "css": "https://cdn.jsdelivr.net/npm/swiper@11/swiper-bundle.min.css",
      "global": "Swiper"
    }
  }
}
```

### 8.2 New Challenger Passes

- **`tailwind-to-inline`** – resolves Tailwind classes to inline `style` objects using the UnoCSS engine.
- **`extract-external-deps`** – collects files from declared external packages, stores them in the Vault, and rewrites imports to use the `__artemis_external_require__` runtime.

### 8.3 Resource Loader

```typescript
class ResourceLoader {
  loadJS(url: string, global?: string): Promise<void>;
  loadCSS(url: string): Promise<void>;
  loadAll(resources: ExternalResource[]): Promise<void>;
}
```

- Deduplicates requests.
- Injects `<script>` and `<link>` tags as needed.
- Ensures all external resources are ready before the plugin renders.

### 8.4 Full Flow

1. Plugin with Tailwind + `import Swiper from 'swiper'` is written.
2. Challenger:
   - Converts Tailwind classes → inline styles.
   - Detects `import Swiper from 'swiper'` → extracts Swiper’s JS/CSS → stores in Vault → replaces import with `__artemis_external_require__`.
3. Manifest is generated with externals list and content hash.
4. At runtime, `ArtemisComponentHost`:
   - Fetches manifest.
   - `ResourceLoader` loads Swiper JS and CSS (if not already loaded).
   - Renders the component only after everything is ready.

**Result:** Zero style conflicts, no duplication, no rebuilds, and support for **any npm package**.

---

## 9. Conclusion

The Artemis styling journey has been one of relentless experimentation, from raw style injection to the discovery that inline styles are the ultimate isolation mechanism. We built a sophisticated CSS extraction and CDN delivery pipeline that taught us the limits of runtime‑only solutions.

Now, with a clear vision for a **Tailwind‑to‑inline compiler** and an **external dependency extraction and sharing system**, Artemis is poised to become the first universal plugin runtime for the web—capable of hosting any React component, with any npm package, without ever rebuilding the host application.

**What we have today:**
- A working runtime that executes plugins instantly.
- A successful demo with inline styles.
- A complete CSS delivery infrastructure.

**What we are building next:**
- The Tailwind‑to‑inline pass.
- The External Dependency Pass.
- The Resource Loader.

This is the foundation of a platform that will redefine how web applications are extended and scaled.