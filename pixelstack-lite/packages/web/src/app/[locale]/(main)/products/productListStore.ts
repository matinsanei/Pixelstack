/**
 * ============================================================================
 * ProductList Module-Level Store — PixelStack Enterprise
 * ============================================================================
 *
 * WHY: React useState dies on unmount. When the user navigates PLP → PDP → back,
 * the component unmounts and all fetched pages (chunks) are lost, forcing a full
 * refetch and re-animation from scratch.
 *
 * SOLUTION: A plain JS module-level Map (singleton) that lives as long as the
 * browser tab is open. It is NOT React state, so unmount/remount never clears it.
 *
 * KEYING: Each distinct filter+sort combination gets its own cache entry, so
 * changing filters always fetches fresh data while back-navigation restores
 * the exact previous result set.
 *
 * CAPACITY: We cap the map at MAX_ENTRIES to prevent unbounded memory growth
 * on sites with many filter combinations.
 */

import type { Product, ActiveFilters, SortValue } from '@/shared/types/filters';

// ─── Types ──────────────────────────────────────────────────────────────────

export interface ProductListSnapshot {
    products: Product[];
    endCursor: string | null;
    page: number;
    hasMore: boolean;
    scrollY: number;
    /** Timestamp (ms) of when this snapshot was written. */
    savedAt: number;
}

// ─── Constants ───────────────────────────────────────────────────────────────

/** Maximum cache entries to prevent memory leaks on heavy filter usage. */
const MAX_ENTRIES = 20;

/** Snapshots older than this are treated as stale and ignored. (5 minutes) */
const MAX_AGE_MS = 5 * 60 * 1_000;

// ─── Singleton store ─────────────────────────────────────────────────────────

/**
 * Module-level Map — survives React unmount/remount cycles.
 * Never import this directly; use the functions below.
 */
const store = new Map<string, ProductListSnapshot>();

// ─── Cache key ───────────────────────────────────────────────────────────────

/**
 * Build a stable, deterministic cache key from the current filter + sort state.
 * URLSearchParams is used for canonical string ordering.
 */
export function buildCacheKey(
    filters: ActiveFilters,
    sort: SortValue,
    searchQuery: string
): string {
    const p = new URLSearchParams();

    if (sort) p.set('sort', sort);
    if (searchQuery) p.set('q', searchQuery);
    if (filters.priceRange?.min != null) p.set('minP', String(filters.priceRange.min));
    if (filters.priceRange?.max != null) p.set('maxP', String(filters.priceRange.max));

    // Sort arrays so order of user selection doesn't create different keys
    const cats = [...(filters.categories ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    cats.forEach((c) => p.append('cat', c.id));

    const brands = [...(filters.brands ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    brands.forEach((b) => p.append('brand', b.id));

    const mats = [...(filters.materials ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    mats.forEach((m) => p.append('mat', m.id));

    const feats = [...(filters.features ?? [])].sort((a, b) => a.id.localeCompare(b.id));
    feats.forEach((f) => p.append('feat', f.id));

    p.sort(); // canonical ordering
    return p.toString() || '__default__';
}

// ─── Public API ──────────────────────────────────────────────────────────────

/** Save the current listing state for a given cache key. */
export function saveSnapshot(key: string, snapshot: Omit<ProductListSnapshot, 'savedAt'>): void {
    if (store.size >= MAX_ENTRIES) {
        // Evict the oldest entry (first in insertion order)
        const firstKey = store.keys().next().value;
        if (firstKey !== undefined) store.delete(firstKey);
    }
    // Re-insert so the entry moves to the end (most recently used)
    store.delete(key);
    store.set(key, { ...snapshot, savedAt: Date.now() });
}

/** Retrieve a snapshot for a given cache key, or null if missing/stale. */
export function loadSnapshot(key: string): ProductListSnapshot | null {
    const snap = store.get(key);
    if (!snap) return null;
    if (Date.now() - snap.savedAt > MAX_AGE_MS) {
        store.delete(key);
        return null;
    }
    return snap;
}

/** Remove a specific cache entry (e.g., after a filter change). */
export function invalidateSnapshot(key: string): void {
    store.delete(key);
}

/** Clear the entire store (useful for testing or logout). */
export function clearStore(): void {
    store.clear();
}
