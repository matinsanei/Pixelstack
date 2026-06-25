// File: src/modules/artemis/components/ArtemisComponentHost.tsx
"use client";

import React, { useState, useEffect, useMemo, useCallback, FC, ComponentType, useRef, createContext } from "react";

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
  ...restProps
}) => {
  const [DynamicComponent, setDynamicComponent] = useState<ComponentType<any> | null>(null);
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

  // ── CSS Delivery ──────────────────────────────
  const cssHash = useMemo(() => generateContentHash(initialCode), [initialCode]);
  const hasServerCss = Boolean(initialCss);

  // ── Component Loading ─────────────────────────
  const loadComponent = useCallback(async (deps: Record<string, any> = {}) => {
    let js = initialCode;
    if (initialCode.startsWith('ZXhw')) js = atob(initialCode);
    return extractComponentFromCode(js, React, deps);
  }, [initialCode]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        // Strategy 1: Try extraction without external dependencies (fast path)
        const component = await loadComponent({});
        if (cancelled) return;

        if (component) {
          setDynamicComponent(() => component);
          return;
        }

        // Strategy 2: If extraction failed, we may need external deps.
        // Use server-provided manifest first, then try fetching client-side.
        let manifest = serverManifest;

        if (!manifest) {
          console.log(`[Artemis Host] No server manifest, fetching client-side...`);
          try {
            const response = await fetch(`/api/artemis/manifest/${componentId}`);
            if (response.ok) {
              manifest = await response.json();
            }
          } catch (e: any) {
            console.warn(`[Artemis Host] Manifest fetch failed: ${e.message}`);
          }
        }

        if (cancelled) return;

        if (manifest?.dependencies) {
          console.log(`[Artemis Host] Loading ${Object.keys(manifest.dependencies).length} dependencies...`);
          const deps = await loadDependencies(manifest.dependencies);
          if (cancelled) return;

          const componentWithDeps = await loadComponent(deps);
          if (cancelled) return;

          if (componentWithDeps) {
            setDynamicComponent(() => componentWithDeps);
            return;
          }
        }

        throw new Error("No valid React component found.");
      } catch (err: any) {
        if (!cancelled) {
          setError(err.message);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [initialCode, componentId, serverManifest, loadComponent]);

  const contextValue = useMemo(() => ({ rootRef, theme, pluginId: componentId }), [theme, componentId]);
  const componentProps = useMemo(() => ({ ...props, ...restProps }), [props, restProps]);

  const wrapperClass = `artemis-root artemis-root artemis-scoped-${componentId} relative w-full`;

  const externalStylesheets = useMemo(() => {
    if (!serverManifest?.stylesheets) return null;
    return serverManifest.stylesheets.map((url: string) => (
      <link 
        key={url}
        rel="stylesheet" 
        href={url} 
        precedence="high" 
      />
    ));
  }, [serverManifest]);

  return (
    <ArtemisContext.Provider value={contextValue}>
      {/* CSS: use server-injected styles when available, else fetch via API */}
      {hasServerCss ? (
        <style
          dangerouslySetInnerHTML={{ __html: initialCss! }}
          data-artemis-css={componentId}
        />
      ) : (
        <link 
          rel="stylesheet" 
          href={`/api/artemis/css/${componentId}?v=${cssHash}`}
          precedence="high" 
        />
      )}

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
