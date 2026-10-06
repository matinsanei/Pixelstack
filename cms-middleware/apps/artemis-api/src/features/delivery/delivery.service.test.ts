// Multi-tenancy: namespaced vault lookup (`<shop>--<id>` first, global fallback).
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { retrieve } = vi.hoisted(() => ({ retrieve: vi.fn() }));

vi.mock('../installation/component-vault.service.js', () => ({
  componentVaultService: { retrieve },
}));

vi.mock('../../services/plugin-registry.service.js', () => ({
  pluginRegistry: { getPlugin: vi.fn().mockResolvedValue(null) },
}));

import {
  getComponentPayload,
  sanitizeShopId,
} from './delivery.service.js';

describe('sanitizeShopId', () => {
  it('keeps valid slugs', () => {
    expect(sanitizeShopId('shop-1_ABC')).toBe('shop-1_abc');
  });
  it('rejects garbage and traversal', () => {
    expect(sanitizeShopId(undefined)).toBeUndefined();
    expect(sanitizeShopId('')).toBeUndefined();
    expect(sanitizeShopId('!!!')).toBeUndefined();
    expect(sanitizeShopId('../../etc/passwd')).toBe('etcpasswd');
    expect(sanitizeShopId('a/b\\c')).toBe('abc');
  });
});

describe('getComponentPayload (tenant fallback)', () => {
  beforeEach(() => {
    retrieve.mockReset();
    retrieve.mockResolvedValue(null);
  });

  it('prefers the namespaced component, falls back to global', async () => {
    retrieve.mockImplementation(async (id: string) =>
      id === 'shopa--hero' ? { code: 'NAMESPACED', css: '', manifest: null } : null,
    );
    const payload = await getComponentPayload('hero', undefined, 'shopA');
    expect(payload?.code).toBe('NAMESPACED');
    expect(retrieve.mock.calls[0]?.[0]).toBe('shopa--hero');
  });

  it('uses the global component when no namespaced override exists', async () => {
    retrieve.mockImplementation(async (id: string) =>
      id === 'hero' ? { code: 'GLOBAL', css: '', manifest: null } : null,
    );
    const payload = await getComponentPayload('hero', undefined, 'shopA');
    expect(payload?.code).toBe('GLOBAL');
    expect(retrieve.mock.calls.map((c) => c[0])).toEqual(['shopa--hero', 'hero']);
  });

  it('queries only the bare id without a shop (legacy behavior)', async () => {
    retrieve.mockResolvedValue({ code: 'GLOBAL', css: '', manifest: null });
    await getComponentPayload('hero');
    expect(retrieve).toHaveBeenCalledTimes(1);
    expect(retrieve.mock.calls[0]?.[0]).toBe('hero');
  });

  it('returns null when neither exists', async () => {
    expect(await getComponentPayload('ghost', undefined, 'shopA')).toBeNull();
  });
});
