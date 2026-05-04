// File: src/modules/artemis/components/ArtemisComponentHost.tsx
"use client";

import React, { useState, useEffect, useMemo, FC, ComponentType } from "react";

interface ArtemisComponentHostProps {
  initialCode: string;
  props: Record<string, any>;
  componentId: string;
  onAddToCart?: (productId: string, quantity?: number) => void;
}

const LoadingSpinner: FC = () => (
  <div className="flex items-center justify-center p-8 bg-gray-50 rounded-lg">
    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500"></div>
  </div>
);

const ErrorBoundary: FC<{ message: string }> = ({ message }) => (
  <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-red-700">
    <strong className="font-bold">Artemis Component Error:</strong>
    <p className="block sm:inline">{message}</p>
  </div>
);

/**
 * Extracts the component from the transpiled code
 */
function extractComponentFromCode(code: string, React: any): any {
  // 🚀 مسیر سریع برای کدهای چلنجر
  if (code.indexOf('__modules__') !== -1) {
    try {
      // چون خروجی چلنجر دیگر بک‌تیک یا ${ ندارد، نیاز به escape نیست
      const wrapper = new Function('React', `
        var module = { exports: {} };
        var exports = {};
        var defaultExport;
        ${code}
        return defaultExport || (module.exports && module.exports.default) || module.exports;
      `);
      const component = wrapper(React);
      if (typeof component === 'function') {
        console.log('[Artemis Host] Challenger fast path succeeded');
        return component;
      }
    } catch (e) {
      console.warn('[Artemis Host] Challenger fast path failed:', e);
    }
  }

  // Method 1: پیدا کردن اولین function declaration
  const functionMatch = code.match(/function\s+(\w+)\s*\([^)]*\)\s*\{/);
  if (functionMatch) {
    const functionName = functionMatch[1];
    try {
      // بدون escape – کد خروجی هر دو خط لوله امن است
      const wrapper = new Function('React', `
        ${code}
        return ${functionName};
      `);
      const result = wrapper(React);
      if (typeof result === 'function') {
        console.log('[Artemis Host] Method 1 succeeded');
        return result;
      }
    } catch (e) {
      console.warn('Method 1 failed:', e);
    }
  }

  // Method 2: sandbox با module/exports/defaultExport
  const sandbox = {
    React,
    exports: {},
    module: { exports: {} },
    defaultExport: null
  };

  const wrappedCode = `
    (function(React, exports, module, defaultExport) {
      ${code}
      if (typeof defaultExport !== 'undefined' && defaultExport) return defaultExport;
      if (module.exports && typeof module.exports === 'function') return module.exports;
      if (module.exports && module.exports.default && typeof module.exports.default === 'function') return module.exports.default;
      if (exports && typeof exports === 'function') return exports;
      if (exports && exports.default && typeof exports.default === 'function') return exports.default;
      
      // Look for any function defined in the code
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
      console.log('[Artemis Host] Method 2 succeeded');
      return result;
    }
  } catch (e) {
    console.warn('Method 2 failed:', e);
  }

  // Method 3: Proxy createElement برای گرفتن کامپوننت
  const tempFunctions: any[] = [];
  const originalCreateElement = React.createElement;
  
  try {
    (React as any).createElement = function(...args: any[]) {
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
      console.log('[Artemis Host] Method 3 succeeded');
      return result;
    }
    if (tempFunctions.length > 0) return tempFunctions[0];
  } catch (e) {
    console.warn('Method 3 failed:', e);
  } finally {
    (React as any).createElement = originalCreateElement;
  }

  return null;
}

const ArtemisComponentHost: FC<ArtemisComponentHostProps> = ({
  initialCode,
  props,
  componentId,
  ...restProps
}) => {
  const [DynamicComponent, setDynamicComponent] = useState<ComponentType<any> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDynamicComponent(null);
    setError(null);

    if (!initialCode) {
      setError(`No source code provided for componentId: ${componentId}`);
      return;
    }

    console.log(`[Artemis Host] Loading ${componentId}, code length: ${initialCode.length}`);

    try {
      let decodedJs = initialCode;
      if (!initialCode.includes('function') && !initialCode.includes('export') && !initialCode.includes('React')) {
        try {
          decodedJs = atob(initialCode);
        } catch {
          // not base64
        }
      }

      const component = extractComponentFromCode(decodedJs, React);

      if (!component) {
        // Last resort (بدون escape)
        try {
          const factory = new Function('React', `
            "use strict";
            ${decodedJs}
            return ConfigurableAlert || defaultExport || (typeof arguments[0] === 'function' ? arguments[0] : null);
          `);
          const fallbackComponent = factory(React);
          if (typeof fallbackComponent === 'function') {
            setDynamicComponent(() => fallbackComponent);
            return;
          }
        } catch (e) {
          console.error('Fallback also failed:', e);
        }
        
        throw new Error(`Could not extract any component from the code`);
      }

      console.log(`[Artemis Host] Successfully extracted ${componentId}`);
      setDynamicComponent(() => component);
    } catch (err: any) {
      console.error(`Failed to load ${componentId}:`, err.message);
      setError(err.message || "Component failed to compile.");
    }
  }, [initialCode, componentId]);

  const componentProps = useMemo(() => ({ ...props, ...restProps }), [props, restProps]);

  if (error) return <ErrorBoundary message={error} />;
  if (!DynamicComponent) return <LoadingSpinner />;
  
  return <DynamicComponent {...componentProps} />;
};

export default ArtemisComponentHost;