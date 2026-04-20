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
  // Method 1: Try to find a function declaration and return it
  const functionMatch = code.match(/function\s+(\w+)\s*\([^)]*\)\s*\{/);
  if (functionMatch) {
    const functionName = functionMatch[1];
    // Create a wrapper that captures the function
    const wrapper = new Function('React', `
      ${code}
      return ${functionName};
    `);
    try {
      const result = wrapper(React);
      if (typeof result === 'function') return result;
    } catch (e) {
      console.warn('Method 1 failed:', e);
    }
  }

  // Method 2: Execute the code and look for anything that looks like a component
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
    if (typeof result === 'function') return result;
  } catch (e) {
    console.warn('Method 2 failed:', e);
  }

  // Method 3: Eval the code and capture the last function
  const tempFunctions: any[] = [];
  const originalCreateElement = React.createElement;
  
  try {
    // Create a proxy to capture component creation
    (React as any).createElement = function(...args: any[]) {
      if (typeof args[0] === 'function') {
        tempFunctions.push(args[0]);
      }
      return originalCreateElement.apply(React, args);
    };
    
    const testWrapper = new Function('React', `
      ${code}
      // Try to render a dummy to capture component
      try {
        if (typeof ConfigurableAlert === 'function') return ConfigurableAlert;
        if (typeof defaultExport === 'function') return defaultExport;
      } catch(e) {}
      return null;
    `);
    
    const result = testWrapper(React);
    if (typeof result === 'function') return result;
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
    console.log(`[Artemis Host] Code preview: ${initialCode.substring(0, 200)}...`);

    try {
      // Decode if base64
      let decodedJs = initialCode;
      if (!initialCode.includes('function') && !initialCode.includes('export') && !initialCode.includes('React')) {
        try {
          decodedJs = atob(initialCode);
          console.log(`[Artemis Host] Decoded from base64, new length: ${decodedJs.length}`);
        } catch {
          // not base64
        }
      }

      // Extract the component using our smart extractor
      const component = extractComponentFromCode(decodedJs, React);

      if (!component) {
        // Last resort: try to eval and hope it works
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

      console.log(`[Artemis Host] Successfully extracted component for ${componentId}`);
      setDynamicComponent(() => component);
    } catch (err: any) {
      console.error(`Failed to load ${componentId}:`, err.message);
      console.error(`Full error:`, err);
      setError(err.message || "Component failed to compile.");
    }
  }, [initialCode, componentId]);

  const componentProps = useMemo(() => ({ ...props, ...restProps }), [props, restProps]);

  if (error) return <ErrorBoundary message={error} />;
  if (!DynamicComponent) return <LoadingSpinner />;
  
  console.log(`[Artemis Host] Rendering ${componentId}`);
  return <DynamicComponent {...componentProps} />;
};

export default ArtemisComponentHost;