// File: src/modules/artemis/components/ArtemisComponentHost.tsx
"use client";

import React, { useState, useEffect, useMemo, FC, ComponentType } from "react";
import { logger } from "@/lib/logger";

interface ArtemisComponentHostProps {
  initialCode: string;
  props: Record<string, any>;
  componentId: string;
  onAddToCart?: (productId: string, quantity?: number) => void;
}

/* ------------------------ UI Helpers ------------------------ */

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

/* ------------------------------------------------------------
   🟣 ArtemisComponentHost
   - کاملاً سازگار با Next.js 16.1.6 + Turbopack
   - بدون import(dataURI)
   - اجرای runtime component با Function()
   ------------------------------------------------------------ */

const ArtemisComponentHost: FC<ArtemisComponentHostProps> = ({
  initialCode,
  props,
  componentId,
  ...restProps
}) => {
  const [DynamicComponent, setDynamicComponent] = useState<
    ComponentType<any> | null
  >(null);
  const [error, setError] = useState<string | null>(null);

  /* ------------------------------------------------------------
     Load Component Runtime
     ------------------------------------------------------------ */
  useEffect(() => {
    setDynamicComponent(null);
    setError(null);

    if (!initialCode) {
      setError(`No source code provided for componentId: ${componentId}`);
      return;
    }

    try {
      // Decode base64 → JavaScript code
      const decodedJs = initialCode.startsWith("function")
        ? initialCode
        : (() => {
            try {
              return atob(initialCode);
            } catch {
              return initialCode;
            }
          })();

      // Sandbox-like execution — no eval, no dynamic import
      const factory = new Function(`
        "use strict";
        let defaultExport = null;
        ${decodedJs}
        return defaultExport;
      `);

      const component = factory();

      if (!component) {
        throw new Error(
          `Artemis component '${componentId}' has no defaultExport`
        );
      }

      if (typeof component !== "function") {
        throw new Error(
          `Artemis component '${componentId}' exported a non-component value`
        );
      }

      setDynamicComponent(() => component);
    } catch (err: any) {
      logger.error(
        `Failed to load Artemis component '${componentId}':`,
        err.message
      );
      setError(err.message || "Component failed to compile.");
    }
  }, [initialCode, componentId]);

  /* ------------------------------------------------------------
     Memo Props
     ------------------------------------------------------------ */
  const componentProps = useMemo(
    () => ({ ...props, ...restProps }),
    [props, restProps]
  );

  /* ------------------------------------------------------------
     Render
     ------------------------------------------------------------ */
  if (error) return <ErrorBoundary message={error} />;
  if (!DynamicComponent) return <LoadingSpinner />;

  return <DynamicComponent {...componentProps} />;
};

export default ArtemisComponentHost;
