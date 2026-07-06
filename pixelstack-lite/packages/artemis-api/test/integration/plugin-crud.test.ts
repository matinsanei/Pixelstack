/**
 * @fileoverview Plugin CRUD — Integration Tests
 * @module test/integration/plugin-crud
 *
 * These tests call the REAL API (http://localhost:3100).
 * They are skipped automatically when the server is not available.
 *
 * To run: docker compose up -d artemis-api && pnpm test:integration
 */

import { describe, it, expect, beforeAll, afterAll } from 'vitest';

const API = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
const TIMEOUT = 10_000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function serverAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${API}/api/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

const skipIfOffline = (available: boolean) => (available ? it : it.skip);

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('Plugin CRUD — Integration', { timeout: TIMEOUT }, () => {
  let available = false;
  let pluginId: string;
  let instanceAId: string;
  let instanceBId: string;

  beforeAll(async () => {
    available = await serverAvailable();
    if (!available) {
      console.warn('[SKIP] Artemis API not reachable — skipping integration tests');
    }
  });

  it('GET /api/health — server is reachable', async () => {
    if (!available) return;

    const res = await fetch(`${API}/api/health`);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body).toMatchObject({ status: expect.any(String) });
  });

  it('POST /api/plugins/upload — uploads a manifest and creates a registry entry', async () => {
    if (!available) return;

    const manifest = {
      id: `integration-test-plugin-${Date.now()}`,
      name: `integration-test-plugin-${Date.now()}`,
      displayName: 'Integration Test Plugin',
      description: 'Created by integration test suite',
      version: '1.0.0',
      author: 'Test Suite',
      type: 'custom',
      context: 'client',
      artemisVersion: '>=0.7.0',
      tags: ['test'],
      dependencies: [],
      configSchema: [],
      envVariables: [],
      license: 'MIT',
      hookExport: 'useIntegrationPlugin',
      actions: [],
      stateHooks: [],
      events: [],
    };

    const res = await fetch(`${API}/api/plugins/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ manifest, sourceType: 'local', sourceUrl: './test' }),
    });

    expect([200, 201]).toContain(res.status);
    const body = await res.json();
    expect(body.manifest?.id || body.id).toBeDefined();
    pluginId = body.manifest?.id || body.id || manifest.id;
  });

  it('GET /api/plugins/:id — returns the full manifest', async () => {
    if (!available || !pluginId) return;

    const res = await fetch(`${API}/api/plugins/${pluginId}`);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.manifest?.id || body.id).toBe(pluginId);
  });

  it('GET /api/plugins/live-registry — registry contains the uploaded plugin', async () => {
    if (!available || !pluginId) return;

    const res = await fetch(`${API}/api/plugins/live-registry`);
    expect(res.status).toBe(200);

    const body = await res.json();
    const plugins: any[] = body.plugins || body;
    expect(Array.isArray(plugins)).toBe(true);

    const found = plugins.some(
      (p: any) => (p.manifest?.id || p.id) === pluginId
    );
    expect(found).toBe(true);
  });

  it('POST /api/plugins/install — creates a variant A instance', async () => {
    if (!available || !pluginId) return;

    const res = await fetch(`${API}/api/plugins/install`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pluginId,
        projectId: 'integration-project',
        config: { theme: 'light' },
        env: {},
        variant: 'A',
      }),
    });

    expect([200, 201]).toContain(res.status);
    const body = await res.json();
    const instance = body.instance || body;
    expect(instance.variant).toBe('A');
    expect(instance.id).toBeDefined();
    instanceAId = instance.id;
  });

  it('POST /api/plugins/install — creates a variant B instance', async () => {
    if (!available || !pluginId) return;

    const res = await fetch(`${API}/api/plugins/install`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pluginId,
        projectId: 'integration-project',
        config: { theme: 'dark' },
        env: {},
        variant: 'B',
      }),
    });

    expect([200, 201]).toContain(res.status);
    const body = await res.json();
    const instance = body.instance || body;
    expect(instance.variant).toBe('B');
    instanceBId = instance.id;
  });

  it('GET /api/plugins/instances/:projectId — returns both A and B instances', async () => {
    if (!available || !instanceAId || !instanceBId) return;

    const res = await fetch(`${API}/api/plugins/instances/integration-project`);
    expect(res.status).toBe(200);

    const body = await res.json();
    const instances: any[] = body.instances || body;
    expect(Array.isArray(instances)).toBe(true);

    const variants = instances.map((i: any) => i.variant);
    expect(variants).toContain('A');
    expect(variants).toContain('B');
  });

  it('GET /api/plugins/instances/:projectId?userId=X — returns consistent variant', async () => {
    if (!available || !pluginId) return;

    const userId = 'consistent-user-abc';
    const url = `${API}/api/plugins/instances/integration-project?userId=${userId}`;

    const results: string[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await fetch(url);
      expect(res.status).toBe(200);
      const body = await res.json();
      const instances: any[] = body.instances || body;
      const variantInstances = instances.filter((i: any) => i.variant);
      if (variantInstances.length > 0) {
        results.push(variantInstances[0].variant);
      }
    }

    // All 5 calls should return the same variant
    if (results.length > 0) {
      expect(new Set(results).size).toBe(1);
    }
  });

  it('DELETE /api/plugins/:id — removes plugin from registry', async () => {
    if (!available || !pluginId) return;

    const res = await fetch(`${API}/api/plugins/${pluginId}`, { method: 'DELETE' });
    expect([200, 204]).toContain(res.status);

    // Verify deletion
    const checkRes = await fetch(`${API}/api/plugins/${pluginId}`);
    expect([404, 410]).toContain(checkRes.status);
  });
});
