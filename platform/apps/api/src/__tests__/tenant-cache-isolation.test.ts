import { describe, it, expect } from 'vitest';
import { RequestContextStore } from '../core/request-context.js';
import { scopeCacheKey } from '../services/cache.service.js';

describe('Tenant Cache Key Isolation (Issue #38)', () => {
  it('namespaces unprefixed keys by active shopId', () => {
    const keyA = RequestContextStore.run({ shopId: 'shop-alpha', channelSlug: 'default-channel', locale: 'fa' }, () => scopeCacheKey('products:list'));
    const keyB = RequestContextStore.run({ shopId: 'shop-beta', channelSlug: 'default-channel', locale: 'fa' }, () => scopeCacheKey('products:list'));

    expect(keyA).toBe('px:shop-alpha:products:list');
    expect(keyB).toBe('px:shop-beta:products:list');
    expect(keyA).not.toBe(keyB);
  });

  it('preserves explicitly namespaced keys (px:, art:, payment:, global:)', () => {
    const artKey = RequestContextStore.run({ shopId: 'shop-alpha', channelSlug: 'default-channel', locale: 'fa' }, () => scopeCacheKey('art:shop-alpha:feed'));
    const globalKey = RequestContextStore.run({ shopId: 'shop-alpha', channelSlug: 'default-channel', locale: 'fa' }, () => scopeCacheKey('global:currencies'));

    expect(artKey).toBe('art:shop-alpha:feed');
    expect(globalKey).toBe('global:currencies');
  });
});
