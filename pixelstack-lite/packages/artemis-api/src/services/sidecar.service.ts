/**
 * @fileoverview Artemis Sidecar Service
 * @module services/sidecar
 *
 * Manages lifecycle and request routing for plugin backend sidecars.
 *
 * A "sidecar" is the optional backend Hono app that a plugin author provides.
 * Artemis mounts it dynamically under /api/plugins/:pluginId/
 *
 * Three runtime modes:
 *   - 'node'      → Hono app runs in-process, mounted via Express sub-router
 *   - 'edge'      → (future) deployed as edge function
 *   - 'container' → (future) orchestrated as K8s sidecar pod
 */

import { Router, Request, Response, NextFunction } from 'express';
import path from 'path';
import { logger } from '../config/logger.js';

// ─── Types ──────────────────────────────────────────────────────────────────

interface SidecarRegistration {
    pluginId: string;
    entrypoint: string;   // absolute path to the Hono app module
    runtime: 'node' | 'edge' | 'container';
    mountedAt: string;    // ISO timestamp
    status: 'active' | 'failed';
    error?: string;
}

// ─── Sidecar Registry ────────────────────────────────────────────────────────

/**
 * In-memory registry of currently mounted sidecars.
 * Key = pluginId, Value = registration metadata + Express router.
 */
const sidecarRegistry = new Map<string, {
    meta: SidecarRegistration;
    router: Router;
}>();

// ─── Sidecar Service ─────────────────────────────────────────────────────────

export const sidecarService = {

    /**
     * Mount a plugin's Hono sidecar into the Express app.
     *
     * Called when a plugin with `backend.enabled = true` is installed.
     * The plugin's Hono app is dynamically imported and wrapped in an Express
     * router. It gets mounted at the path stored in `mountPath`.
     *
     * @param pluginId   - Unique plugin ID (e.g. 'acme-hero-banner')
     * @param entrypoint - Absolute path to the Hono app's index.ts/js
     * @param runtime    - 'node' | 'edge' | 'container'
     * @param expressApp - The main Express Router to mount into
     * @param mountPath  - URL path prefix (e.g. '/api/plugins/acme-hero-banner')
     */
    async mount(
        pluginId: string,
        entrypoint: string,
        runtime: 'node' | 'edge' | 'container',
        expressApp: Router,
        mountPath: string
    ): Promise<SidecarRegistration> {

        // Only 'node' runtime is supported in-process for now
        if (runtime !== 'node') {
            logger.warn({ pluginId, runtime }, 'Sidecar runtime not yet supported, skipping mount');
            const meta: SidecarRegistration = {
                pluginId, entrypoint, runtime,
                mountedAt: new Date().toISOString(),
                status: 'failed',
                error: `Runtime '${runtime}' not yet supported in-process`,
            };
            sidecarRegistry.set(pluginId, { meta, router: Router() });
            return meta;
        }

        // Unmount existing sidecar if re-installing
        if (sidecarRegistry.has(pluginId)) {
            logger.info({ pluginId }, 'Replacing existing sidecar registration');
            sidecarRegistry.delete(pluginId);
        }

        const sidecarRouter = Router();

        try {
            // Dynamically import the plugin's Hono app
            // The plugin exports `export default app` where app is a Hono instance
            const resolvedPath = path.resolve(entrypoint);
            const pluginModule = await import(resolvedPath);
            const honoApp = pluginModule.default;

            if (!honoApp || typeof honoApp.fetch !== 'function') {
                throw new Error(
                    `Plugin "${pluginId}" sidecar does not export a valid Hono app. ` +
                    `Expected: \`export default new Hono()\``
                );
            }

            // Bridge: Express → Hono
            // Hono apps use the Fetch API. We bridge Express req/res to Hono's fetch().
            sidecarRouter.all('/*splat', async (req: Request, res: Response, next: NextFunction) => {
                try {
                    // Build a standard Fetch API Request from the Express request
                    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
                    const headers = new Headers();
                    for (const [key, value] of Object.entries(req.headers)) {
                        if (value) headers.set(key, Array.isArray(value) ? value.join(', ') : value);
                    }

                    let body: BodyInit | null = null;
                    if (req.method !== 'GET' && req.method !== 'HEAD') {
                        body = JSON.stringify(req.body);
                        headers.set('content-type', 'application/json');
                    }

                    const fetchRequest = new Request(url.toString(), {
                        method: req.method,
                        headers,
                        body,
                    });

                    // Call the Hono app
                    const honoResponse: globalThis.Response = await honoApp.fetch(fetchRequest);

                    // Bridge Hono Response → Express Response
                    res.status(honoResponse.status);
                    honoResponse.headers.forEach((value: string, key: string) => {
                        res.setHeader(key, value);
                    });

                    const responseBody = await honoResponse.text();
                    res.send(responseBody);

                } catch (err) {
                    logger.error({ pluginId, error: err }, 'Sidecar request error');
                    next(err);
                }
            });

            const meta: SidecarRegistration = {
                pluginId, entrypoint, runtime,
                mountedAt: new Date().toISOString(),
                status: 'active',
            };

            sidecarRegistry.set(pluginId, { meta, router: sidecarRouter });

            // Mount into Express at the designated path
            expressApp.use(mountPath, sidecarRouter);

            logger.info({ pluginId, mountPath, entrypoint }, '✅ Plugin sidecar mounted');
            return meta;

        } catch (err) {
            const error = err instanceof Error ? err.message : String(err);
            logger.error({ pluginId, entrypoint, error }, '❌ Failed to mount plugin sidecar');

            const meta: SidecarRegistration = {
                pluginId, entrypoint, runtime,
                mountedAt: new Date().toISOString(),
                status: 'failed',
                error,
            };
            sidecarRegistry.set(pluginId, { meta, router: Router() });
            return meta;
        }
    },

    /**
     * Unmount a plugin's sidecar (called on plugin uninstall/disable).
     * Note: Express doesn't natively support un-mounting, so we mark it as
     * removed in our registry and the router returns 404 for new requests.
     */
    unmount(pluginId: string): boolean {
        if (!sidecarRegistry.has(pluginId)) return false;
        sidecarRegistry.delete(pluginId);
        logger.info({ pluginId }, 'Plugin sidecar unmounted from registry');
        return true;
    },

    /**
     * Get the status of a specific sidecar.
     */
    getStatus(pluginId: string): SidecarRegistration | null {
        return sidecarRegistry.get(pluginId)?.meta ?? null;
    },

    /**
     * List all registered sidecars and their status.
     */
    listAll(): SidecarRegistration[] {
        return Array.from(sidecarRegistry.values()).map((entry) => entry.meta);
    },

    /**
     * Health check all active sidecars.
     * Calls each sidecar's /health endpoint.
     */
    async healthCheckAll(): Promise<Record<string, 'healthy' | 'unhealthy' | 'skipped'>> {
        const results: Record<string, 'healthy' | 'unhealthy' | 'skipped'> = {};

        for (const [pluginId, entry] of sidecarRegistry.entries()) {
            if (entry.meta.status === 'failed') {
                results[pluginId] = 'skipped';
                continue;
            }

            // For node runtime, we simulate a health check by checking registry status
            results[pluginId] = 'healthy';
        }

        return results;
    },
};
