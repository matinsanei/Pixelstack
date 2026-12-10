// File: src/modules/artemis/components/ArtemisComponentHost.tsx
"use client";

import React, { useState, useEffect, useMemo, FC, ComponentType, useRef, createContext } from "react";
import { getPluginSandbox, vnodeToReact, synthEventPayload, type VNode } from "../sandbox/plugin-sandbox";

export const ArtemisContext = createContext<{
  rootRef: React.RefObject<HTMLDivElement> | null;
  theme: 'light' | 'dark';
  pluginId: string;
}>({ rootRef: null, theme: 'light', pluginId: '' });

interface ArtemisComponentHostProps {
  initialCode: string;
  initialCss?: string;
  props: Record<string, any>;
  componentId: string;
  manifest?: Record<string, any>;
  onAddToCart?: (productId: string, quantity?: number) => void;
  /**
   * Opt-in: run the plugin in the WASM sandbox FIRST and render the returned
   * static vnode. Components/stateful code automatically fall back to the
   * legacy new-Function extraction path. Feed plugins (FeedPluginSlot) opt in;
   * regular CMS blocks must not (cold wasm boot would delay every block).
   */
  sandbox?: boolean;
}

// Global registry to prevent duplicate module loads
if (typeof window !== 'undefined') {
  (window as any).__artemis_registry__ = (window as any).__artemis_registry__ || new Map<string, Promise<any>>();
}

// CSS text cache (per component id / url) — dedupes fetches across every
// plugin instance mounted in a feed page.
const artemisCssCache = new Map<string, string>(); // componentId -> css text
const artemisExternalCssCache = new Map<string, string>(); // url -> css text

function sessionCssGet(key: string): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    return window.sessionStorage.getItem(`artemisCss:${key}`) ?? undefined;
  } catch {
    return undefined;
  }
}

function sessionCssSet(key: string, text: string): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(`artemisCss:${key}`, text);
  } catch {
    // quota/private mode — the in-memory map still covers this page
  }
}

function fetchCssText(key: string, url: string, cache: Map<string, string>, onDone: (text: string) => void): () => void {
  const cached = cache.get(key) ?? sessionCssGet(key);
  if (cached !== undefined) {
    cache.set(key, cached);
    onDone(cached);
    return () => {};
  }
  let cancelled = false;
  (async () => {
    try {
      const r = await fetch(url);
      const text = r.ok ? await r.text() : "";
      if (!cancelled) {
        cache.set(key, text);
        sessionCssSet(key, text);
        onDone(text);
      }
    } catch {
      if (!cancelled) onDone("");
    }
  })();
  return () => {
    cancelled = true;
  };
}

class ArtemisErrorBoundary extends React.Component<
  { children: React.ReactNode; componentId: string },
  { error: Error | null }
> {
  constructor(props: { children: React.ReactNode; componentId: string }) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[Artemis] Component '${this.props.componentId}' crashed:`, error, info);
  }
  render() {
    if (this.state.error) {
      return (
        <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded text-red-700 my-2">
          <strong className="font-bold text-sm">Artemis Component Error:</strong>
          <p className="text-xs mt-1 font-mono">{this.state.error.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

// ===== FNV-1a hash for cache-busting =====
function generateContentHash(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

async function loadDependencies(
  dependencies: Record<string, any>
): Promise<Record<string, any>> {
  const registry = (window as any).__artemis_registry__;
  const deps: Record<string, any> = {};

  const promises = Object.entries(dependencies).map(async ([importName, version]) => {
    try {
      const safeName = (importName as string).replace(/\//g, '__');
      const moduleUrl = `/api/modules/${safeName}@${version}/index.mjs`;

      if (!registry.has(moduleUrl)) {
        const loadModule = new Function('url', 'return import(url)');
        registry.set(moduleUrl, loadModule(moduleUrl));
      }
      
      const mod = await registry.get(moduleUrl);
      deps[importName] = mod.default && Object.keys(mod).length === 1 ? mod.default : mod;
    } catch (depError: any) {
      console.error(`[Artemis Host] Failed to load dependency '${importName}':`, depError);
    }
  });

  await Promise.all(promises);
  return deps;
}

// ===== Component extraction =====
function extractComponentFromCode(code: string, React: any, deps: Record<string, any> = {}): any {
  console.group(`[Artemis Extraction] Starting extraction...`);

  // Enterprise Path for Challenger output with external deps
  if (code.indexOf('__artemis_deps__') !== -1 || code.indexOf('__modules__') !== -1) {
    try {
      const wrapper = new Function('React', '__artemis_deps__', `
        var module = { exports: {} };
        var exports = {};
        var defaultExport;
        ${code}
        return defaultExport || (module.exports && module.exports.default) || module.exports;
      `);
      const component = wrapper(React, deps);
      if (typeof component === 'function') {
        console.log('✅ Success: Challenger/Enterprise path');
        console.groupEnd();
        return component;
      }
    } catch (e) {
      console.warn('[Artemis Host] Challenger path failed:', e);
    }
  }

  // Method 1: find function declaration
  const functionMatch = code.match(/function\s+(\w+)/);
  if (functionMatch) {
    const functionName = functionMatch[1];
    try {
      const wrapper = new Function('React', `${code}; return ${functionName};`);
      const component = wrapper(React);
      if (typeof component === 'function') {
        console.log(`✅ Success: Named function (${functionName})`);
        console.groupEnd();
        return component;
      }
    } catch (e) {
      console.warn('Method 1 failed:', e);
    }
  }

  // Method 2: sandbox
  const sandbox = {
    React,
    exports: {} as any,
    module: { exports: {} as any },
    defaultExport: null as any,
  };

  const wrappedCode = `
    (function(React, exports, module, defaultExport) {
      ${code}
      if (typeof defaultExport !== 'undefined' && defaultExport) return defaultExport;
      if (module.exports && typeof module.exports === 'function') return module.exports;
      if (module.exports && module.exports.default && typeof module.exports.default === 'function') return module.exports.default;
      if (exports && typeof exports === 'function') return exports;
      if (exports && exports.default && typeof exports.default === 'function') return exports.default;
      
      var functions = [];
      for (var key in this) {
        if (typeof this[key] === 'function' && key !== 'React' && key !== 'exports' && key !== 'module') {
          functions.push(this[key]);
        }
      }
      if (functions.length === 1) return functions[0];
      return null;
    }).call({}, React, sandbox.exports, sandbox.module, sandbox.defaultExport);
  `;

  try {
    const result = new Function(wrappedCode)();
    if (typeof result === 'function') {
      console.log('✅ Success: Sandbox method');
      console.groupEnd();
      return result;
    }
  } catch (e) {
    console.warn('Method 2 failed:', e);
  }

  // Method 3: Proxy createElement
  const tempFunctions: any[] = [];
  const originalCreateElement = React.createElement;

  try {
    (React as any).createElement = function (...args: any[]) {
      if (typeof args[0] === 'function') {
        tempFunctions.push(args[0]);
      }
      return originalCreateElement.apply(React, args);
    };

    const testWrapper = new Function('React', `
      ${code}
      try {
        if (typeof ConfigurableAlert === 'function') return ConfigurableAlert;
        if (typeof defaultExport === 'function') return defaultExport;
      } catch(e) {}
      return null;
    `);

    const result = testWrapper(React);
    if (typeof result === 'function') {
      console.log('✅ Success: Proxy method');
      console.groupEnd();
      return result;
    }
    if (tempFunctions.length > 0) {
      console.log('✅ Success: Proxy captured function');
      console.groupEnd();
      return tempFunctions[0];
    }
  } catch (e) {
    console.warn('Method 3 failed:', e);
  } finally {
    (React as any).createElement = originalCreateElement;
  }

  console.warn('⚠️ All extraction methods failed');
  console.groupEnd();
  return null;
}

// ===== Main Host Component =====
const ArtemisComponentHost: FC<ArtemisComponentHostProps> = ({
  initialCode,
  initialCss,
  props,
  componentId,
  manifest: serverManifest,
  sandbox: sandboxEnabled = false,
  ...restProps
}) => {
  const [DynamicComponent, setDynamicComponent] = useState<ComponentType<any> | null>(null);
  const [staticVNode, setStaticVNode] = useState<VNode | null>(null);
  const [isInteractive, setIsInteractive] = useState(false);
  // One stable sandbox instance id per host mount — re-mounts (tab switches,
  // feed virtualisation re-entry) reuse the live runtime: hooks state and
  // compiled code survive, zero re-parse cost (context reuse directive).
  const sandboxInstanceRef = useRef<string>(`pid-${componentId}`);
  const onActionRef = useRef<((actionKey: string, payload: Record<string, unknown>) => void) | null>(null);
  const [extractionError, setExtractionError] = useState<string | null>(() => {
    if (!initialCode || !initialCode.trim()) return 'No component code provided';
    return null;
  });
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const rootRef = useRef<HTMLDivElement>(null!);

  // ── Provide React to window for the Bridges ─────
  useMemo(() => {
    if (typeof window !== 'undefined') {
      (window as any).__ARTEMIS_REACT__ = React;
    }
  }, []);

  // ── Theme Sync ─────────────────────────────────
  useEffect(() => {
    const checkTheme = () => {
      const isDark = document.documentElement.classList.contains('dark');
      setTheme(isDark ? 'dark' : 'light');
    };
    const observer = new MutationObserver(checkTheme);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    checkTheme();
    return () => observer.disconnect();
  }, []);

  // ── Component Loading (in useEffect, NOT useMemo) ─────
  // Extraction MUST run after render via useEffect because extractComponentFromCode
  // temporarily patches React.createElement (Method 3 proxy), which would break
  // inline styles of ALL components if it ran during render in useMemo.
  useEffect(() => {
    if (extractionError) return;
    let cancelled = false;

    const applyVNode = (vn: VNode | null) => {
      setStaticVNode(vn);
      setExtractionError(null);
    };

    (async () => {
      try {
        let js = initialCode;
        if (initialCode.startsWith('ZXhw')) js = atob(initialCode);

        if (sandboxEnabled) {
          // ── UNTRUSTED plugin path — sandbox ONLY, no escape hatch ──
          // Stateful components run here too: useState actions come back
          // through dispatch_event and yield the re-rendered vnode.
          const sandbox = getPluginSandbox();
          const instance = sandboxInstanceRef.current;
          const result = await sandbox.run(instance, js, {
            ...props,
            ...restProps,
          });
          if (cancelled) return;

          if (result.blocked) {
            setExtractionError(
              `Plugin blocked by security scanner (score ${result.execMs ?? ''}, ${result.error ?? 'policy violation'})`,
            );
            return;
          }

          // Interactive plugin: wire the action bridge (state updates ride
          // the same sandboxed roundtrip — never the main thread).
          if (result.isComponent) {
            setIsInteractive(true);
            onActionRef.current = async (actionKey, payload) => {
              const r = await sandbox.dispatch(instance, actionKey, payload);
              if (r.ok && r.vnode) applyVNode(r.vnode);
            };
          }

          if (result.ok && result.vnode) {
            applyVNode(result.vnode);
            return;
          }

          // Sandbox exists but the plugin misbehaved: show the error, do
          // NOT fall back to the un-sandboxed legacy evaluation.
          setExtractionError(
            result.error
              ? `Sandboxed plugin failed: ${result.error}`
              : 'Sandboxed plugin produced no renderable output',
          );
          return;
        }

        // First-party CMS components (platform-authored code) keep the
        // legacy extraction path — full interactivity, full React features.
        const component = extractComponentFromCode(js, React, {});
        if (cancelled) return;

        if (component) {
          setDynamicComponent(() => component);
        } else {
          setExtractionError('Failed to extract component from source code');
        }
      } catch {
        if (!cancelled) {
          setExtractionError('Failed to extract component from source code');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (sandboxEnabled) {
        // Viewport virtualisation: unmounted feed slots free their live
        // context immediately (eager GC directive).
        getPluginSandbox()
          .dispose(sandboxInstanceRef.current)
          .catch(() => {});
      }
    };
  }, [initialCode, extractionError, sandboxEnabled]);

  // ── CSS Delivery ──────────────────────────────
  // NEVER mount `<link rel="stylesheet" precedence>` for client-side rendered
  // plugins: React 19 treats precedence-tagged stylesheets as blocking
  // resources and suspends the enclosing boundary until they load — each
  // plugin mounting one blanked the whole page (user-confirmed flicker storm,
  // one blackout per plugin). Instead the CSS text is fetched WITHOUT
  // blocking rendering and injected as a plain <style> (global scope
  // identical to the served css file). per-id cache + in-flight dedupe.
  const cssHash = useMemo(() => generateContentHash(initialCode), [initialCode]);
  const hasServerCss = Boolean(initialCss);

  const [fetchedCss, setFetchedCss] = useState<string | null>(null);
  useEffect(() => {
    if (hasServerCss || !componentId || typeof window === "undefined") return;
    return fetchCssText(
      componentId,
      `/api/artemis/css/${encodeURIComponent(componentId)}?v=${cssHash}`,
      artemisCssCache,
      (text) => setFetchedCss(text),
    );
  }, [componentId, cssHash, hasServerCss]);

  // Manifest-declared external stylesheets: fetch their text too (same
  // blocking-suspension concern); failures fall back to a <link> without
  // precedence (never blocks, at worst unstyled plugin).
  const externalStylesheetUrls = useMemo(
    () => (serverManifest?.stylesheets ?? []) as string[],
    [serverManifest],
  );

  const [externalCssList, setExternalCssList] = useState<Array<{ url: string; text: string }>>([]);
  useEffect(() => {
    if (externalStylesheetUrls.length === 0) return;
    const cancels = externalStylesheetUrls.map((url) =>
      fetchCssText(url, url, artemisExternalCssCache, (text) =>
        setExternalCssList((prev) => [...prev.filter((x) => x.url !== url), { url, text }]),
      ),
    );
    return () => cancels.forEach((c) => c());
  }, [externalStylesheetUrls.map((u) => u).join("|")]);

  const unifiedExternalFetched = externalCssList.map((x) => x.url);
  const unifiedExternalCss = externalCssList.map((x) => x.text).join("\n");

  const contextValue = useMemo(() => ({ rootRef, theme, pluginId: componentId }), [theme, componentId]);
  const componentProps = useMemo(() => ({ ...props, ...restProps }), [props, restProps]);

  // Iron Vault outermost ring: even if a plugin's injected CSS targets
  // `.artemis-root` itself (width / margins / transforms), these !important
  // directives keep the host strictly the size of its parent slot.
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    el.style.setProperty("max-width", "100%", "important");
    el.style.setProperty("min-width", "0", "important");
    el.style.setProperty("overflow-x", "clip", "important");
    el.style.setProperty("overflow-y", "clip", "important");
    el.style.setProperty("clip-path", "inset(0 round 12px)", "important");
    el.style.setProperty("overflow-clip-margin", "0px", "important");
  }, []);

  const wrapperClass = `artemis-root artemis-root artemis-scoped-${componentId} relative w-full`;

  const safeHostId = String(componentId || "artemis").replace(/[^a-zA-Z0-9_-]/g, "_");
  const sanitizeCss = (css: string) => {
    const cleaned = css
      .replace(/<\/style/gi, "\\3c /style")
      .replace(/@import\b[^;]*;?/gi, "")
      .replace(/expression\s*\(/gi, "/* blocked */(")
      .replace(/javascript\s*:/gi, "/* blocked */:");
    return `@scope ([data-artemis-host="${safeHostId}"]) {\n${cleaned}\n}`;
  };

  const serverCss = hasServerCss ? sanitizeCss(initialCss!) : null;

  return (
    <ArtemisContext.Provider value={contextValue}>
      {/* CSS: plain <style> only — never a suspense-blocking <link>.
          Inline everything we already have; fetch the rest non-blockingly. */}
      {serverCss ? (
        <style
          dangerouslySetInnerHTML={{ __html: serverCss }}
          data-artemis-css={componentId}
        />
      ) : null}
      {fetchedCss !== null && fetchedCss !== "" ? (
        <style
          dangerouslySetInnerHTML={{ __html: sanitizeCss(fetchedCss) }}
          data-artemis-css={componentId}
        />
      ) : null}
      {unifiedExternalCss !== "" ? (
        <style
          dangerouslySetInnerHTML={{ __html: sanitizeCss(unifiedExternalCss) }}
          data-artemis-css={componentId}
        />
      ) : null}
      {/* While the CSS text is still in flight (first mount), fall back to a
          NON-precedence <link> so typography lands fast without ever
          suspending the tree. */}
      {!serverCss && fetchedCss === null && (
        <link
          rel="stylesheet"
          href={`/api/artemis/css/${encodeURIComponent(componentId)}?v=${cssHash}`}
        />
      )}
      {externalStylesheetUrls.map((url) =>
        unifiedExternalFetched.includes(url) ? null : (
          <link key={url} rel="stylesheet" href={url} />
        ),
      )}

      <div
        ref={rootRef}
        className={wrapperClass}
        data-artemis-host={safeHostId}
        data-artemis-theme={theme}
        style={{ isolation: 'isolate' } as React.CSSProperties}
      >
        {error ? (
          <div className="m-6 p-6 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl text-red-700 dark:text-red-400">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <strong className="font-bold text-sm">Artemis Engine Failure</strong>
            </div>
            <p className="text-xs font-mono leading-relaxed">{error}</p>
          </div>
        ) : extractionError ? (
          <div className="m-6 p-6 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800/40 rounded-xl text-red-700 dark:text-red-400">
            <div className="flex items-center gap-2 mb-2">
              <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <strong className="font-bold text-sm">Artemis Component Error</strong>
            </div>
            <p className="text-xs font-mono leading-relaxed">{extractionError}</p>
          </div>
        ) : staticVNode ? (
          // Sandbox path: the WASM runtime produced the initial vnode tree.
          // `__handler_<n>` sentinels bind through the Action Bridge — user
          // events dispatch back into the plugin's isolated context and the
          // re-rendered vnode replaces the tree (stateful, still sandboxed).
          <ArtemisErrorBoundary componentId={componentId}>
            {vnodeToReact(React, staticVNode, (actionKey) => (payload) => {
              onActionRef.current?.(actionKey, payload);
            })}
          </ArtemisErrorBoundary>
        ) : !DynamicComponent ? (
          <div className="w-full min-h-[200px] animate-pulse bg-gray-100 dark:bg-white/5 rounded-lg" />
        ) : (
          <ArtemisErrorBoundary componentId={componentId}>
            <DynamicComponent {...componentProps} />
          </ArtemisErrorBoundary>
        )}
      </div>
    </ArtemisContext.Provider>
  );
};

export default ArtemisComponentHost;
