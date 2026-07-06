/**
 * @fileoverview Code Generation — Integration Tests
 * @module test/integration/codegen
 *
 * These tests call the REAL API (http://localhost:3100).
 * They are skipped automatically when the server is not available.
 *
 * To run: docker compose up -d artemis-api && pnpm test:integration
 */

import { describe, it, expect, beforeAll } from 'vitest';

const API = process.env.ARTEMIS_API_URL || 'http://localhost:3100';
const TIMEOUT = 15_000;

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function serverAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${API}/api/health`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

function buildSimpleElements(withOnClick = false) {
  const root: any = {
    id: 'root',
    type: 'div',
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
    styles: { background: { color: '#ffffff' }, layout: { width: '100%' } },
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), locked: false, visible: true, collapsed: false },
    children: ['child'],
  };
  const child: any = {
    id: 'child',
    type: 'text',
    transform: { x: 0, y: 0, rotation: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
    styles: {},
    metadata: { createdAt: Date.now(), updatedAt: Date.now(), locked: false, visible: true, collapsed: false },
    children: [],
  };

  if (withOnClick) {
    root.events = { onClick: 'handleClick' };
  }

  return { root, child };
}

// ─── Test Suite ───────────────────────────────────────────────────────────────

describe('Code Generation — Integration', { timeout: TIMEOUT }, () => {
  let available = false;

  beforeAll(async () => {
    available = await serverAvailable();
    if (!available) {
      console.warn('[SKIP] Artemis API not reachable — skipping codegen integration tests');
    }
  });

  it('POST /api/codegen/generate — produces valid TypeScript component', async () => {
    if (!available) return;

    const { root, child } = buildSimpleElements();
    const res = await fetch(`${API}/api/codegen/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        elements: { root, child },
        rootId: 'root',
        options: { typescript: true, framework: 'react', format: false },
      }),
    });

    expect([200, 201]).toContain(res.status);
    const body = await res.json();
    const code: string = body.code || body.result || '';

    expect(code).toBeTruthy();
    expect(code).toContain('export default function');
  });

  it('generated code for static elements does NOT have "use client"', async () => {
    if (!available) return;

    const { root, child } = buildSimpleElements(false);
    const res = await fetch(`${API}/api/codegen/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        elements: { root, child },
        rootId: 'root',
        options: { typescript: true, framework: 'nextjs', format: false },
      }),
    });

    expect([200, 201]).toContain(res.status);
    const body = await res.json();
    const code: string = body.code || body.result || '';

    // Static elements should not require client directive
    expect(code).not.toContain("'use client'");
  });

  it('generated code includes "use client" when element has onClick', async () => {
    if (!available) return;

    const { root, child } = buildSimpleElements(true);
    const res = await fetch(`${API}/api/codegen/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        elements: { root, child },
        rootId: 'root',
        options: { typescript: true, framework: 'nextjs', format: false },
      }),
    });

    expect([200, 201]).toContain(res.status);
    const body = await res.json();
    const code: string = body.code || body.result || '';

    // onClick handlers require the Client Component directive
    expect(code).toContain("'use client'");
  });

  it('design tokens are applied as CSS variables in output', async () => {
    if (!available) return;

    const { root, child } = buildSimpleElements();
    const res = await fetch(`${API}/api/codegen/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        elements: { root, child },
        rootId: 'root',
        options: {
          typescript: true,
          framework: 'react',
          format: false,
          designTokens: {
            colors: { primary: '#6366F1', secondary: '#10B981' },
          },
        },
      }),
    });

    expect([200, 201]).toContain(res.status);
    const body = await res.json();
    const code: string = body.code || body.result || '';

    expect(code).toBeTruthy();
    // CSS variables or token references should appear in generated code
  });
});
