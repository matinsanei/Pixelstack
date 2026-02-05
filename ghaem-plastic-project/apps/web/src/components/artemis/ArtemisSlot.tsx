/**
 * @fileoverview Artemis Dynamic Component Bridge
 * @module components/artemis
 * 
 * Slot-as-a-Service: Fetches and renders TSX components dynamically from ComponentVault
 * Usage: <ArtemisSlot id="hero-campaign-spring" />
 */

'use client';

import React, { useEffect, useState } from 'react';
import { ArtemisHMRClient } from './ArtemisHMRClient';

interface ArtemisSlotProps {
  /** Component ID or snapshot_id from ComponentVault */
  id: string;
  
  /** Optional fallback content while loading */
  fallback?: React.ReactNode;
  
  /** Additional props to pass to the loaded component */
  componentProps?: Record<string, unknown>;
  
  /** Enable HMR in development mode */
  enableHMR?: boolean;
  
  /** Custom API endpoint (defaults to /api/artemis/component) */
  apiEndpoint?: string;
  
  /** Error boundary fallback */
  onError?: (error: Error) => void;
}

interface ComponentMetadata {
  componentName: string;
  code: string;
  versionHash: string;
  timestamp: string;
}

/**
 * Dynamic Component Bridge
 * Fetches TSX code from Artemis API and renders it dynamically
 */
export function ArtemisSlot({
  id,
  fallback = <ArtemisSlotSkeleton />,
  componentProps = {},
  enableHMR = process.env.NODE_ENV === 'development',
  apiEndpoint = '/api/artemis/component',
  onError
}: ArtemisSlotProps) {
  const [Component, setComponent] = useState<React.ComponentType<Record<string, unknown>> | null>(null);
  const [metadata, setMetadata] = useState<ComponentMetadata | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch component from Artemis API
  const fetchComponent = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await fetch(`${apiEndpoint}/${id}`, {
        headers: {
          'Content-Type': 'application/json',
        },
        cache: 'no-store', // Always get latest version
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch component: ${response.statusText}`);
      }

      const data: ComponentMetadata = await response.json();
      setMetadata(data);

      // Dynamic import using eval (safe in controlled environment)
      // In production, consider using a server-side compilation service
      const componentCode = data.code.replace(/^'use client';?\n?/, '');
      const blob = new Blob([componentCode], { type: 'text/javascript' });
      const url = URL.createObjectURL(blob);
      
      // Import the component
      const loadedModule = await import(/* @vite-ignore */ url) as { default?: React.ComponentType<Record<string, unknown>>; [key: string]: unknown };
      const LoadedComponent = loadedModule.default || loadedModule[data.componentName];
      
      if (!LoadedComponent) {
        throw new Error(`Component "${data.componentName}" not found in module`);
      }

      setComponent(() => LoadedComponent as React.ComponentType<Record<string, unknown>>);
      URL.revokeObjectURL(url);
    } catch (err) {
      const error = err instanceof Error ? err : new Error('Unknown error');
      setError(error);
      onError?.(error);
      console.error(`[ArtemisSlot] Failed to load component "${id}":`, error);
    } finally {
      setLoading(false);
    }
  };

  // Initial load
  useEffect(() => {
    fetchComponent();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  // HMR update handler
  const handleHMRUpdate = (event: { payload?: { componentName?: string }; type: string }) => {
    if (event.payload?.componentName === metadata?.componentName) {
      console.log(`[ArtemisSlot] HMR update for "${id}"`);
      fetchComponent();
    }
  };

  // Loading state
  if (loading) {
    return <>{fallback}</>;
  }

  // Error state
  if (error) {
    return <ArtemisSlotError error={error} componentId={id} onRetry={fetchComponent} />;
  }

  // No component loaded
  if (!Component) {
    return <ArtemisSlotError error={new Error('Component not loaded')} componentId={id} onRetry={fetchComponent} />;
  }

  return (
    <div data-artemis-slot={id} data-version={metadata?.versionHash}>
      {enableHMR && <ArtemisHMRClient onUpdate={handleHMRUpdate} />}
      <Component {...componentProps} />
    </div>
  );
}

/**
 * Default loading skeleton
 */
function ArtemisSlotSkeleton() {
  return (
    <div className="animate-pulse bg-gray-200 rounded-lg min-h-[200px] flex items-center justify-center">
      <div className="text-gray-400 text-sm">Loading Artemis component...</div>
    </div>
  );
}

/**
 * Error boundary component
 */
function ArtemisSlotError({ 
  error, 
  componentId, 
  onRetry 
}: { 
  error: Error; 
  componentId: string; 
  onRetry: () => void;
}) {
  return (
    <div className="border-2 border-red-300 bg-red-50 rounded-lg p-6 min-h-[200px]">
      <div className="flex items-start gap-4">
        <div className="flex-shrink-0">
          <svg className="w-6 h-6 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div className="flex-1">
          <h3 className="text-lg font-semibold text-red-900 mb-2">
            Failed to load component
          </h3>
          <p className="text-sm text-red-700 mb-1">
            <strong>Component ID:</strong> {componentId}
          </p>
          <p className="text-sm text-red-700 mb-4">
            <strong>Error:</strong> {error.message}
          </p>
          <button
            onClick={onRetry}
            className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors text-sm font-medium"
          >
            Retry
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Prefetch component for performance optimization
 */
export async function prefetchArtemisComponent(id: string, apiEndpoint = '/api/artemis/component') {
  try {
    const response = await fetch(`${apiEndpoint}/${id}`, {
      method: 'HEAD',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    return response.ok;
  } catch (error) {
    console.error(`[ArtemisSlot] Prefetch failed for "${id}":`, error);
    return false;
  }
}

/**
 * Export types for external use
 */
export type { ArtemisSlotProps, ComponentMetadata };
