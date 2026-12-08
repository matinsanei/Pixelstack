/**
 * @fileoverview ACME Hero Banner — Backend Sidecar
 *
 * A Hono app that provides personalization data for the hero banner.
 * Artemis mounts this at /api/plugins/acme-hero-banner/...
 *
 * Access from frontend: callPluginBackend('acme-hero-banner', '/recommendations', { userId })
 */

import { Hono } from 'hono';

const app = new Hono();

/**
 * Health check — required by Artemis to confirm sidecar is alive
 */
app.get('/health', (c) => {
    return c.json({ status: 'ok', plugin: 'acme-hero-banner', ts: Date.now() });
});

/**
 * GET /recommendations?userId=<id>
 * Returns personalized hero content based on user profile.
 *
 * In a real plugin, this would call the ACME API with the apiKey
 * from the plugin's installation config (injected as environment vars).
 */
app.get('/recommendations', async (c) => {
    const userId = c.req.query('userId') ?? 'anonymous';
    const apiKey = process.env.PLUGIN_ACME_API_KEY;

    if (!apiKey) {
        return c.json({ error: 'Plugin not configured: PLUGIN_ACME_API_KEY missing' }, 500);
    }

    // --- Replace with real ACME API call ---
    // const response = await fetch('https://api.acme.com/personalize', {
    //   headers: { Authorization: `Bearer ${apiKey}` },
    //   body: JSON.stringify({ userId }),
    // });

    // Simulated response
    const variants: Record<string, { headline: string; subheading: string }> = {
        'new': {
            headline: 'Welcome to the Future',
            subheading: 'Create your account and get started in 30 seconds.',
        },
        'returning': {
            headline: 'Welcome Back',
            subheading: 'Pick up right where you left off.',
        },
        'anonymous': {
            headline: 'Build Something Great',
            subheading: 'The platform for modern teams.',
        },
    };

    const bucket = userId.startsWith('new_') ? 'new' : userId.startsWith('ret_') ? 'returning' : 'anonymous';

    return c.json({
        userId,
        content: variants[bucket],
        cached: false,
    });
});

/**
 * POST /track
 * Track CTA click events from the frontend
 */
app.post('/track', async (c) => {
    const body = await c.req.json<{ userId: string; event: string; variant?: string }>();

    // In production: send to analytics service
    console.log('[acme-hero-banner] Track:', body);

    return c.json({ tracked: true });
});

export default app;
