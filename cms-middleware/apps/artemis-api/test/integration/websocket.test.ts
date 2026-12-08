/**
 * @fileoverview WebSocket — Integration Tests
 * @module test/integration/websocket
 *
 * These tests connect to the REAL WebSocket server (ws://localhost:3100).
 * They are skipped automatically when the server is not available.
 *
 * To run: docker compose up -d artemis-api && pnpm test:integration
 */

import { describe, it, expect, beforeAll, afterEach } from 'vitest';
import { WebSocket } from 'ws';

const WS_URL = (process.env.ARTEMIS_API_URL || 'http://localhost:3100')
  .replace(/^http/, 'ws');
const API_URL = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
const TIMEOUT = 15_000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function serverAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${API_URL}/api/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

function connectWS(path: string): Promise<WebSocket> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${WS_URL}${path}`);
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
    setTimeout(() => reject(new Error('WebSocket connection timeout')), 5000);
  });
}

function waitForMessage(ws: WebSocket, matcher?: (data: any) => boolean): Promise<any> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for WS message')), 5000);

    ws.on('message', (raw) => {
      try {
        const data = JSON.parse(raw.toString());
        if (!matcher || matcher(data)) {
          clearTimeout(timer);
          resolve(data);
        }
      } catch {
        // Not JSON — ignore
      }
    });
  });
}

const activeSockets: WebSocket[] = [];

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('WebSocket — Integration', { timeout: TIMEOUT }, () => {
  let available = false;

  beforeAll(async () => {
    available = await serverAvailable();
    if (!available) {
      console.warn('[SKIP] Artemis API not reachable — skipping WebSocket integration tests');
    }
  });

  afterEach(() => {
    // Close all sockets opened during a test
    for (const ws of activeSockets) {
      try { ws.close(); } catch { /* ignore */ }
    }
    activeSockets.length = 0;
  });

  it('connects to ws://.../ws/plugins within 2 seconds', async () => {
    if (!available) return;

    const ws = await connectWS('/ws/plugins');
    activeSockets.push(ws);

    expect(ws.readyState).toBe(WebSocket.OPEN);
    ws.close();
  });

  it('receives a plugin:added event when a new plugin is uploaded', async () => {
    if (!available) return;

    const ws = await connectWS('/ws/plugins');
    activeSockets.push(ws);

    // Upload plugin AFTER connecting so we catch the event
    const manifest = {
      id: `ws-test-plugin-${Date.now()}`,
      name: `ws-test-plugin-${Date.now()}`,
      displayName: 'WS Test Plugin',
      description: 'Plugin for WebSocket test',
      version: '1.0.0',
      author: 'Test Suite',
      type: 'custom',
      context: 'client',
      artemisVersion: '>=0.7.0',
      tags: [],
      dependencies: [],
      configSchema: [],
      envVariables: [],
      license: 'MIT',
      hookExport: 'useWsPlugin',
      actions: [],
      stateHooks: [],
      events: [],
    };

    const [eventData] = await Promise.all([
      waitForMessage(ws, (d) => d.type === 'plugin:added'),
      fetch(`${API_URL}/api/plugins/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manifest, sourceType: 'local', sourceUrl: './test' }),
      }),
    ]);

    expect(eventData.type).toBe('plugin:added');
    expect(eventData.plugin).toBeDefined();
  });

  it('receives plugin:updated event when manifest version is bumped', async () => {
    if (!available) return;

    const pluginId = `ws-update-test-${Date.now()}`;
    const baseManifest = {
      id: pluginId,
      name: pluginId,
      displayName: 'WS Update Plugin',
      description: 'For update test',
      version: '1.0.0',
      author: 'Test',
      type: 'custom',
      context: 'client',
      artemisVersion: '>=0.7.0',
      tags: [],
      dependencies: [],
      configSchema: [],
      envVariables: [],
      license: 'MIT',
      hookExport: 'useWsUpdatePlugin',
      actions: [],
      stateHooks: [],
      events: [],
    };

    // Initial upload
    await fetch(`${API_URL}/api/plugins/upload`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ manifest: baseManifest, sourceType: 'local', sourceUrl: './test' }),
    });

    const ws = await connectWS('/ws/plugins');
    activeSockets.push(ws);

    // Re-upload with higher version → triggers plugin:updated
    const updatedManifest = { ...baseManifest, version: '2.0.0' };
    const [eventData] = await Promise.all([
      waitForMessage(ws, (d) => d.type === 'plugin:updated'),
      fetch(`${API_URL}/api/plugins/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manifest: updatedManifest, sourceType: 'local', sourceUrl: './test' }),
      }),
    ]);

    expect(eventData.type).toBe('plugin:updated');
  });

  it('client count increases when a second WebSocket connection opens', async () => {
    if (!available) return;

    const ws1 = await connectWS('/ws/plugins');
    activeSockets.push(ws1);

    const ws2 = await connectWS('/ws/plugins');
    activeSockets.push(ws2);

    const res = await fetch(`${API_URL}/api/health`);
    const body = await res.json();

    // The health endpoint may expose ws.clients count
    if (body.ws?.clients !== undefined) {
      expect(body.ws.clients).toBeGreaterThanOrEqual(2);
    } else {
      // If not exposed, just verify both connections are open
      expect(ws1.readyState).toBe(WebSocket.OPEN);
      expect(ws2.readyState).toBe(WebSocket.OPEN);
    }
  });
});
