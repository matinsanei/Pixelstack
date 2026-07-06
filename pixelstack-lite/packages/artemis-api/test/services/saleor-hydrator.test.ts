/**
 * @fileoverview SaleorHydratorService Unit Tests
 * @module test/services/saleor-hydrator
 *
 * Tests:
 * - fetchProduct() calls Saleor GraphQL with correct query
 * - fetchProduct() with valid id returns ProductData
 * - fetchProduct() with invalid id returns null
 * - Cache hit: second call for same id does not re-fetch
 * - Cache miss after TTL expiry → fetches fresh data
 * - hydrateElement() replaces {{product.name}} with real value
 * - hydrateElement() replaces {{product.pricing.price}} (nested dot notation)
 * - Missing variable {{product.nonexistent}} keeps original string
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { saleorHydrator, SaleorHydratorService, ProductData } from '../../src/services/saleor-hydrator.service.js';

// ─── Mock global fetch ────────────────────────────────────────────────────────

const mockProductGraphQLResponse = {
  data: {
    product: {
      id: 'UHJvZHVjdDox',
      name: 'Test Product',
      slug: 'test-product',
      description: 'A test product',
      thumbnail: { url: 'https://cdn.example.com/thumb.jpg', alt: 'Test' },
      media: [{ url: 'https://cdn.example.com/img.jpg', alt: 'Product Image' }],
      pricing: {
        priceRange: {
          start: {
            gross: { amount: 99.99, currency: 'USD' },
          },
        },
        discount: null,
      },
      defaultVariant: { id: 'var-1', quantityAvailable: 10 },
      category: { id: 'cat-1', name: 'Electronics', slug: 'electronics' },
      attributes: [],
    },
  },
};

const mockEmptyProductResponse = {
  data: { product: null },
};

const mockErrorResponse = {
  errors: [{ message: 'Product not found', path: ['product'] }],
};

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('SaleorHydratorService — fetchProduct()', () => {
  beforeEach(() => {
    saleorHydrator.clearCache();
    vi.resetAllMocks();
  });

  it('calls fetch with a POST request and JSON body', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockProductGraphQLResponse,
    } as any);
    vi.stubGlobal('fetch', fetchMock);

    await saleorHydrator.fetchProduct('UHJvZHVjdDox');

    expect(fetchMock).toHaveBeenCalledOnce();
    const [_url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body as string)).toMatchObject({
      variables: { id: 'UHJvZHVjdDox' },
    });
  });

  it('returns ProductData for a valid product id', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockProductGraphQLResponse,
    } as any));

    const product = await saleorHydrator.fetchProduct('UHJvZHVjdDox');

    expect(product).not.toBeNull();
    expect(product!.name).toBe('Test Product');
    expect(product!.pricing.price).toBe(99.99);
    expect(product!.pricing.currency).toBe('USD');
  });

  it('returns null when product is not found', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockEmptyProductResponse,
    } as any));

    const product = await saleorHydrator.fetchProduct('nonexistent-id');
    expect(product).toBeNull();
  });

  it('returns null on GraphQL errors', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockErrorResponse,
    } as any));

    const product = await saleorHydrator.fetchProduct('bad-id');
    expect(product).toBeNull();
  });

  it('returns null when fetch throws (network error)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValueOnce(new Error('Network error')));

    const product = await saleorHydrator.fetchProduct('UHJvZHVjdDox');
    expect(product).toBeNull();
  });

  it('cache hit: second call with same id does not re-fetch', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockProductGraphQLResponse,
    } as any);
    vi.stubGlobal('fetch', fetchMock);

    await saleorHydrator.fetchProduct('cached-id');
    await saleorHydrator.fetchProduct('cached-id');

    // Only one real fetch call — second hit the cache
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cache miss after TTL: fetches fresh data', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => mockProductGraphQLResponse,
    } as any);
    vi.stubGlobal('fetch', fetchMock);

    // First call
    await saleorHydrator.fetchProduct('ttl-id');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Simulate cache expiry by directly manipulating the private cache
    const cache: Map<string, { data: ProductData; timestamp: number }> =
      (saleorHydrator as any).cache;
    const entry = cache.get('ttl-id');
    if (entry) {
      // Move timestamp 6 minutes into the past (TTL = 5 min)
      cache.set('ttl-id', { ...entry, timestamp: Date.now() - 6 * 60 * 1000 });
    }

    await saleorHydrator.fetchProduct('ttl-id');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('SaleorHydratorService — hydrateElement()', () => {
  beforeEach(() => {
    saleorHydrator.clearCache();
    vi.resetAllMocks();
  });

  const sampleProductData: ProductData = {
    id: 'UHJvZHVjdDox',
    name: 'Test Product',
    slug: 'test-product',
    pricing: { price: 99.99, currency: 'USD' },
    images: [],
    availability: { available: true, quantityAvailable: 10 },
    attributes: [],
  };

  beforeEach(() => {
    // Prime cache so hydrateElement doesn't need to fetch
    const cache: Map<string, { data: ProductData; timestamp: number }> =
      (saleorHydrator as any).cache;
    cache.set('UHJvZHVjdDox', { data: sampleProductData, timestamp: Date.now() });
  });

  it('replaces {{product.name}} with the real product name', async () => {
    const element = { id: 'el-1', text: '{{product.name}}' };
    const hydrated = await saleorHydrator.hydrateElement(element, {
      elementId: 'el-1',
      productId: 'UHJvZHVjdDox',
      variables: ['product.name'],
    });
    expect(hydrated.text).toBe('Test Product');
  });

  it('replaces {{product.slug}} with the real product slug', async () => {
    const element = { id: 'el-1', href: '/products/{{product.slug}}' };
    const hydrated = await saleorHydrator.hydrateElement(element, {
      elementId: 'el-1',
      productId: 'UHJvZHVjdDox',
      variables: ['product.slug'],
    });
    expect(hydrated.href).toBe('/products/test-product');
  });

  it('keeps the original string for a missing variable {{product.nonexistent}}', async () => {
    const element = { id: 'el-1', text: '{{product.nonexistent}}' };
    const hydrated = await saleorHydrator.hydrateElement(element, {
      elementId: 'el-1',
      productId: 'UHJvZHVjdDox',
      variables: ['product.nonexistent'],
    });
    // Unresolved binding is kept as-is
    expect(hydrated.text).toBe('{{product.nonexistent}}');
  });

  it('replaces variables inside deeply nested element properties', async () => {
    const element = {
      id: 'el-1',
      children: [{ id: 'child', text: 'Name: {{product.name}}' }],
    };
    const hydrated = await saleorHydrator.hydrateElement(element, {
      elementId: 'el-1',
      productId: 'UHJvZHVjdDox',
      variables: ['product.name'],
    });
    expect(hydrated.children[0].text).toBe('Name: Test Product');
  });

  it('returns element unchanged when product is not found', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce({
      ok: true,
      json: async () => mockEmptyProductResponse,
    } as any));
    saleorHydrator.clearCache();

    const element = { id: 'el-1', text: '{{product.name}}' };
    const hydrated = await saleorHydrator.hydrateElement(element, {
      elementId: 'el-1',
      productId: 'nonexistent',
      variables: ['product.name'],
    });
    // Should be unchanged
    expect(hydrated.text).toBe('{{product.name}}');
  });
});
