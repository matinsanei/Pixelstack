// File: modules/artemis/components/ArtemisSlot.tsx

'use client';

import React, { useState, useEffect, useMemo, lazy, Suspense } from 'react';

interface ArtemisSlotProps {
  id: string;
  componentProps: Record<string, any>;
  initialCode?: string | null;
  initialCss?: string | null;  
}

const LoadingComponent = () => <div>Loading Dynamic Component...</div>;
const ErrorComponent = ({ error }: { error: string }) => <div style={{ color: 'red' }}>Error: {error}</div>;

export function ArtemisSlot({ id, componentProps, initialCode = null, initialCss = null }: ArtemisSlotProps) {
  const [componentData, setComponentData] = useState<{
    code: string | null;
    status: 'idle' | 'loading' | 'success' | 'error';
    error: string | null;
  }>({
    code: initialCode,
    status: initialCode ? 'success' : 'idle',
    error: null,
  });

  // 🔥 CSS injection and cleanup
  useEffect(() => {
    let styleElement: HTMLStyleElement | null = null;
    if (initialCss) {
      styleElement = document.createElement('style');
      styleElement.setAttribute('data-artemis-plugin', id);
      styleElement.textContent = initialCss;
      document.head.appendChild(styleElement);
    }
    return () => {
      if (styleElement) {
        styleElement.remove();
      }
    };
  }, [initialCss, id]);

  // Fetch code only if not provided by server
  useEffect(() => {
    if (initialCode) return;

    const fetchComponentCode = async () => {
      setComponentData({ code: null, status: 'loading', error: null });
      try {
        // The `/api/artemis-proxy/*` route never existed — the live route is
        // /api/artemis/component/[id] and it returns `{ code }` (always 200;
        // `code: null` means empty slot, not an error).
        const response = await fetch(`/api/artemis/component/${encodeURIComponent(id)}`);
        if (!response.ok) throw new Error('Component not found or server error.');
        const { code } = await response.json();
        if (!code) throw new Error('Component slot is empty.');
        setComponentData({ code, status: 'success', error: null });
      } catch (err: any) {
        setComponentData({ code: null, status: 'error', error: err.message });
      }
    };

    fetchComponentCode();
  }, [id, initialCode]);

  const DynamicComponent = useMemo(() => {
    if (componentData.status !== 'success' || !componentData.code) return null;
    try {
      const blob = new Blob([componentData.code], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      const Component = lazy(() => import(/* @vite-ignore */ url));
      return Component;
    } catch (err: any) {
      console.error('Error creating dynamic component:', err);
      setComponentData({ code: null, status: 'error', error: 'Failed to parse component code.' });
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