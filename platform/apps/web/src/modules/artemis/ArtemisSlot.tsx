// File: modules/artemis/components/ArtemisSlot.tsx

'use client'; // This component must be a client component to use state and effects.

import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';

interface ArtemisSlotProps {
  id: string;
  componentProps: Record<string, any>;
  initialCode?: string | null; // This is the new, crucial prop from the server.
}

// A simple loading component
const LoadingComponent = () => <div>Loading Dynamic Component...</div>;
// A simple error component
const ErrorComponent = ({ error }: { error: string }) => <div style={{ color: 'red' }}>Error: {error}</div>;


/**
 * ArtemisSlot is a gateway for rendering hyper-dynamic components.
 *
 * SSR/BFF Flow (Initial Render):
 * 1. It receives `initialCode` as a prop, which was pre-fetched on the server.
 * 2. It completely skips the initial client-side fetch, providing an instant render.
 * 3. It uses this code to create a dynamic module and renders the component.
 *
 * CSR/HMR Flow (Updates):
 * 1. If `initialCode` is not provided (e.g., client-side navigation) or for subsequent updates
 *    triggered by the HMR client, it will fetch the code from the API.
 * 2. The HMR client will call `router.refresh()` which might refetch data on server,
 *    or it can directly trigger a re-fetch here if needed.
 */
export function ArtemisSlot({ id, componentProps, initialCode = null }: ArtemisSlotProps) {
  const [componentData, setComponentData] = useState<{
    code: string | null;
    status: 'idle' | 'loading' | 'success' | 'error';
    error: string | null;
  }>({
    code: initialCode, // Seed the state with server-provided code.
    status: initialCode ? 'success' : 'idle',
    error: null,
  });

  // Effect to fetch code ONLY if it wasn't provided by the server.
  useEffect(() => {
    // If we already have code from the server, do nothing.
    if (initialCode) {
      return;
    }

    // This block now only runs for client-side transitions or fallbacks.
    const fetchComponentCode = async () => {
      setComponentData({ code: null, status: 'loading', error: null });
      try {
        // NOTE: In a pure CSR approach, this fetch would be to the Artemis API.
        // In a BFF architecture, it's better to fetch from our own Next.js API route
        // which then securely calls the Artemis API. Example: `/api/artemis/component/${id}`
        const response = await fetch(`/api/artemis-proxy/${id}`); // Example proxy route
        if (!response.ok) {
          throw new Error(`Component not found or server error.`);
        }
        const { sourceCode } = await response.json();
        setComponentData({ code: sourceCode, status: 'success', error: null });
      } catch (err: any) {
        setComponentData({ code: null, status: 'error', error: err.message });
      }
    };

    fetchComponentCode();

  }, [id, initialCode]); // Depend on `initialCode` to prevent re-running.


  // useMemo is crucial here. It ensures that we only create a new dynamic component
  // when the source code string actually changes.
  const DynamicComponent = useMemo(() => {
    if (componentData.status !== 'success' || !componentData.code) {
      return null;
    }
    try {
      // The core magic: convert the string code into a usable module.
      // We create a Blob, generate a temporary local URL for it, and then
      // use dynamic import() to load it as a JavaScript module.
      const blob = new Blob([componentData.code], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const Component = lazy(() => import(/* @vite-ignore */ url));
      // It's important to revoke the URL when the component unmounts to prevent memory leaks.
      // This can be done in a cleanup effect.
      return Component;
    } catch (err: any) {
      console.error("Error creating dynamic component:", err);
      setComponentData({ code: null, status: 'error', error: "Failed to parse component code." });
      return null;
    }
  }, [componentData.code, componentData.status]);


  if (componentData.status === 'loading' || componentData.status === 'idle') {
    return <LoadingComponent />;
  }

  if (componentData.status === 'error' || !DynamicComponent) {
    return <ErrorComponent error={componentData.error || 'Component could not be loaded.'} />;
  }

  return (
    <Suspense fallback={<LoadingComponent />}>
      <DynamicComponent {...componentProps} />
    </Suspense>
  );
}
