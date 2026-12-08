/**
 * @fileoverview useArtemisPlugin React Hook
 * @module @artemis/sdk/react
 *
 * Client-side hook for fetching plugin instances from Artemis API.
 * Used by DynamicPageClient to load and render plugins.
 *
 * @example
 * ```tsx
 * import { useArtemisPlugins } from '@artemis/sdk/react';
 *
 * function MyPage({ userId, projectId }) {
 *   const { instances, loading, error } = useArtemisPlugins({ projectId, userId });
 *
 *   if (loading) return <Skeleton />;
 *   return instances.map(instance => (
 *     <PluginRenderer key={instance.instanceId} instance={instance} />
 *   ));
 * }
 * ```
 */

'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { ArtemisPluginInstance } from '../types.js';

interface UseArtemisPluginsOptions {
    /** The project/page ID to fetch plugin instances for */
    projectId: string;
    /** User ID or session ID for A/B variant selection */
    userId?: string;
    /** Base URL of the Artemis API (default: '/api') */
    baseUrl?: string;
    /** Enable automatic refetch on focus (default: false) */
    revalidateOnFocus?: boolean;
}

interface UseArtemisPluginsResult {
    instances: ArtemisPluginInstance[];
    loading: boolean;
    error: string | null;
    refetch: () => void;
}

/**
 * Fetch and cache plugin instances for a project.
 * Automatically handles A/B variant selection by passing userId.
 */
export function useArtemisPlugins({
    projectId,
    userId,
    baseUrl = '/api',
    revalidateOnFocus = false,
}: UseArtemisPluginsOptions): UseArtemisPluginsResult {
    const [instances, setInstances] = useState<ArtemisPluginInstance[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const abortRef = useRef<AbortController | null>(null);

    const fetchInstances = useCallback(async () => {
        // Cancel any in-flight request
        abortRef.current?.abort();
        abortRef.current = new AbortController();

        setLoading(true);
        setError(null);

        try {
            const params = new URLSearchParams({ projectId });
            if (userId) params.set('userId', userId);

            const response = await fetch(
                `${baseUrl}/plugins/instances/${projectId}?${params}`,
                { signal: abortRef.current.signal }
            );

            if (!response.ok) {
                throw new Error(`Artemis API error: ${response.status}`);
            }

            const data = await response.json();
            setInstances(data.instances ?? []);
        } catch (err) {
            if (err instanceof Error && err.name === 'AbortError') return;
            setError(err instanceof Error ? err.message : 'Unknown error');
            // Fail gracefully — don't break the page
            setInstances([]);
        } finally {
            setLoading(false);
        }
    }, [projectId, userId, baseUrl]);

    useEffect(() => {
        fetchInstances();
        return () => abortRef.current?.abort();
    }, [fetchInstances]);

    useEffect(() => {
        if (!revalidateOnFocus) return;
        const handleFocus = () => fetchInstances();
        window.addEventListener('focus', handleFocus);
        return () => window.removeEventListener('focus', handleFocus);
    }, [revalidateOnFocus, fetchInstances]);

    return { instances, loading, error, refetch: fetchInstances };
}

// ─── Sidecar API Client ───────────────────────────────────────────────────────

/**
 * Call a plugin's backend sidecar endpoint.
 * Routes through Artemis API proxy at /api/plugins/:pluginId/...
 *
 * @example
 * ```ts
 * const data = await callPluginBackend('acme-banner', '/recommendations', {
 *   userId: 'user_123',
 * });
 * ```
 */
export async function callPluginBackend<T = unknown>(
    pluginId: string,
    path: string,
    params?: Record<string, string>,
    options?: RequestInit,
    baseUrl = '/api'
): Promise<T> {
    const url = new URL(`${baseUrl}/plugins/${pluginId}${path}`, window.location.origin);
    if (params) {
        for (const [k, v] of Object.entries(params)) {
            url.searchParams.set(k, v);
        }
    }

    const response = await fetch(url.toString(), options);
    if (!response.ok) {
        throw new Error(`Plugin backend error [${pluginId}${path}]: ${response.status}`);
    }
    return response.json();
}
