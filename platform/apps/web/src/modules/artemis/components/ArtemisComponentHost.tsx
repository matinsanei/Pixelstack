// File: src/modules/artemis/components/ArtemisComponentHost.tsx
"use client";

import React, { useState, useEffect, useMemo, FC, ComponentType, useRef, createContext } from "react";

export const ArtemisContext = createContext<{
  rootRef: React.RefObject<HTMLDivElement> | null;
  theme: 'light' | 'dark';
  pluginId: string;
}>({ rootRef: null, theme: 'light', pluginId: '' });

interface ArtemisComponentHostProps {
  initialCode: string;
  props: Record<string, any>;
  componentId: string;
  manifest?: any; // 🔥 NEW: Support for external dependencies
  onAddToCart?: (productId: string, quantity?: number) => void;
}

// Global registry to prevent duplicate module loads
if (typeof window !== 'undefined') {
  (window as any).__artemis_registry__ = (window as any).__artemis_registry__ || new Map<string, Promise<any>>();
}

const LoadingSpinner: FC = () => (
  <div className="flex items-center justify-center p-8 bg-gray-50/50 rounded-lg backdrop-blur-sm">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
  </div>
);

const ErrorBoundary: FC<{ message: string }> = ({ message }) => (
  <div className="p-4 bg-red-50 border-l-4 border-red-500 rounded text-red-700 my-2">
    <strong className="font-bold text-sm">Artemis Engine Failure:</strong>
    <p className="text-xs mt-1 font-mono">{message}</p>
  </div>
);

// ===== FNV‑1a hash for cache‑busting =====
function generateContentHash(str: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36);
}

// ===== Component extraction (unchanged) =====
function extractComponentFromCode(code: string, React: any, deps: Record<string, any> = {}): any {
  console.group(`[Artemis Extraction] Starting extraction...`);

  // 🚀 Enterprise Path for Challenger output with external deps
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
  props,
  componentId,
  manifest: initialManifest,
  ...restProps
}) => {
  const [DynamicComponent, setDynamicComponent] = useState<ComponentType<any> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [manifest, setManifest] = useState<any>(initialManifest);
  const [isManifestLoading, setIsManifestLoading] = useState(!initialManifest);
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

  // ── Manifest Fetching ──────────────────────────
  useEffect(() => {
    if (initialManifest) {
      setManifest(initialManifest);
      setIsManifestLoading(false);
      return;
    }

    const fetchManifest = async () => {
      setIsManifestLoading(true);
      // Use the new Next.js API route as a proxy
      const url = `/api/artemis/manifest/${componentId}`;
      console.log(`[Artemis Host] Fetching manifest from proxy: ${url}`);

      try {
        const response = await fetch(url);
        
        if (response.status === 404) {
          console.log(`[Artemis Host] No manifest for '${componentId}' — continuing without external deps.`);
          setManifest(null);
          return;
        }

        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Failed to fetch manifest. Status: ${response.status}. URL: ${url}. Body: ${errorText}`);
        }

        const data = await response.json();
        console.log('[Artemis Host] ✅ Manifest received:', data);
        setManifest(data);
      } catch (error: any) {
        console.warn('[Artemis Host] Manifest fetch failed, continuing without external deps:', error.message);
      } finally {
        setIsManifestLoading(false);
      }
    };

    fetchManifest();
  }, [componentId, initialManifest]);

  // ── CSS Delivery ──────────────────────────────
  // Replace inline <style> injection with an external, cacheable, hoisted <link>
  const cssHash = useMemo(() => generateContentHash(initialCode), [initialCode]);
  const cssUrl = `/api/artemis/css/${componentId}?v=${cssHash}`;

  // ── Component Loading ─────────────────────────
  useEffect(() => {
    // CRITICAL: If manifest is still loading, do NOT proceed.
    // This avoids the race condition where we try to render the code 
    // before the dependencies are identified and preloaded.
    if (isManifestLoading) {
      console.log('[Artemis Host] Manifest is loading, skipping component extraction for now.');
      return;
    }

    setDynamicComponent(null);
    setError(null);

    (async () => {
      try {
        let js = initialCode;
        if (initialCode.startsWith('ZXhw')) js = atob(initialCode);

        // Preload external dependencies from manifest.
        // This is now resilient to a missing manifest.
        const deps: Record<string, any> = {};
        if (manifest?.dependencies) {
           console.log(`[Artemis Host] Preloading ${Object.keys(manifest.dependencies).length} dependencies...`);
           const registry = (window as any).__artemis_registry__;
           const promises = Object.entries(manifest.dependencies).map(async ([importName, version]) => {
              try {
                // Convert import name back to folder-friendly name (@scope/pkg -> @scope__pkg)
                const safeName = (importName as string).replace(/\//g, '__');
                const moduleUrl = `/api/modules/${safeName}@${version}/index.mjs`;

                if (!registry.has(moduleUrl)) {
                   // Use new Function to bypass Next.js/Turbopack static analysis for runtime dynamic imports
                   const loadModule = new Function('url', 'return import(url)');
                   registry.set(moduleUrl, loadModule(moduleUrl));
                }
                
                const mod = await registry.get(moduleUrl);
                // Handle esbuild's { default: ... } wrapper for CJS modules (e.g., three)
                deps[importName] = mod.default && Object.keys(mod).length === 1 ? mod.default : mod;
                console.log(`[Artemis Host] ✅ Dependency '${importName}' loaded.`);
              } catch (depError: any) {
                console.error(`[Artemis Host] ❌ Failed to load dependency '${importName}':`, depError);
                // Don't add to deps, let the component fail if it tries to use it.
              }
           });
           await Promise.all(promises);
        } else {
          console.log('[Artemis Host] No manifest or dependencies found, continuing without external deps.');
        }

        const component = extractComponentFromCode(js, React, deps);
        if (!component) throw new Error("No valid React component found.");
        setDynamicComponent(() => component);
      } catch (err: any) {
        setError(err.message);
      }
    })();
  }, [initialCode, componentId, manifest, isManifestLoading]);

  const contextValue = useMemo(() => ({ rootRef, theme, pluginId: componentId }), [theme, componentId]);
  const componentProps = useMemo(() => ({ ...props, ...restProps }), [props, restProps]);

  const wrapperClass = `artemis-root artemis-root artemis-scoped-${componentId} relative w-full`;

  const externalStylesheets = useMemo(() => {
    if (!manifest?.stylesheets) return null;
    return manifest.stylesheets.map((url: string) => (
      <link 
        key={url}
        rel="stylesheet" 
        href={url} 
        precedence="high" 
      />
    ));
  }, [manifest]);

  return (
    <ArtemisContext.Provider value={contextValue}>
      {/* 
        React 19 Native Hoisted Link – Suspends rendering until CSS is loaded,
        eliminating FOUC and keeping CLS at zero.
      */}
      <link 
        rel="stylesheet" 
        href={cssUrl} 
        precedence="high" 
      />
      
      {externalStylesheets}

      <div
        ref={rootRef}
        className={wrapperClass}
        data-artemis-theme={theme}
        style={{ isolation: 'isolate' } as React.CSSProperties}
      >
        {error ? (
          <ErrorBoundary message={error} />
        ) : !DynamicComponent ? (
          <LoadingSpinner />
        ) : (
          <DynamicComponent {...componentProps} />
        )}
      </div>
    </ArtemisContext.Provider>
  );
};

export default ArtemisComponentHost;