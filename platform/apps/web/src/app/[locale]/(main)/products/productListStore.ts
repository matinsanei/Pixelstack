/**
 * ============================================================================
 * PLP Store — PixelStack Enterprise (platform)
 * ============================================================================
 *
 * Two-layer cache:
 *  Layer 1 — Module-level Map (in-memory, same-tab)
 *    Fast, zero-copy, no JSON overhead. Survives React unmount/remount (SPA nav).
 *    Cleared on hard refresh / tab close.
 *
 *  Layer 2 — sessionStorage (persistent, cross-refresh)
 *    Survives F5 / hard refresh within the same browser session.
 *    Written with a 400ms debounce to avoid JSON.stringify lag on every scroll.
 *
 * READ path  : Map hit → return.  Map miss → sessionStorage hit → populate Map → return.
 * WRITE path : Map write (sync) + sessionStorage write (debounced, async).
 * touchScroll: Map-only update (zero-copy, zero I/O, called on every scroll event).
 *
 * Firefox fix:
 *   The cache read is done in useLayoutEffect (not render phase) so the URL is
 *   guaranteed to have settled after popstate before we call buildPlpCacheKey.
 */

import type { Product } from '@/shared/types/filters';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface PlpSnapshot {
    products: Product[];
    hasMore: boolean;
    endCursor: string | null;
    page: number;
    scrollY: number;
    savedAt: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────
//
// TTL COHERENCE (three layers, deliberate — see next.config.ts `staleTimes`):
//   L0 Router cache  — dynamic: 120s. Back/forward inside this window reuses
//                      the RSC payload: zero flight requests, zero skeleton.
//   L1/L2 Snapshot   — MAX_AGE_MS: 5min. Covers the 2–5min window where the
//                      router cache is stale (RSC refetches in background)
//                      while the client still restores the list + scroll
//                      instantly from snapshot. Beyond 5min the listing refetches
//                      fully — prices/availability must not go stale on a shop.
// Keep MAX_AGE_MS > staleTimes.dynamic, or back-navigation loses its instant
// path the moment the router payload expires.

const MAX_ENTRIES = 10;
const MAX_AGE_MS = 5 * 60 * 1_000; // 5 min — must stay > staleTimes.dynamic (120s)
const SS_KEY = 'ps_plp_v2';    // sessionStorage key (different from old v1 to avoid collision)
const SS_MAX = 5;              // max entries in sessionStorage
const SS_DEBOUNCE = 400;            // ms — debounce sessionStorage writes

// ─── Layer 1: Module-level Map ────────────────────────────────────────────────

const _map = new Map<string, PlpSnapshot>();

// ─── Layer 2: sessionStorage helpers ─────────────────────────────────────────

function ssRead(key: string): PlpSnapshot | null {
    try {
        const raw = sessionStorage.getItem(SS_KEY);
        if (!raw) return null;
        const all = JSON.parse(raw) as Record<string, PlpSnapshot>;
        const snap = all?.[key];
        if (!snap || !Array.isArray(snap.products) || snap.products.length === 0) return null;
        if (Date.now() - (snap.savedAt || 0) > MAX_AGE_MS) return null;
        return snap;
    } catch { return null; }
}

function ssWriteSync(key: string, snap: PlpSnapshot): void {
    try {
        const raw = sessionStorage.getItem(SS_KEY);
        const all: Record<string, PlpSnapshot> = raw ? JSON.parse(raw) : {};
        all[key] = snap;
        const sortedKeys = Object.keys(all).sort(
            (a, b) => (all[a]?.savedAt || 0) - (all[b]?.savedAt || 0)
        );
        while (sortedKeys.length > SS_MAX) {
            delete all[sortedKeys.shift()!];
        }
        sessionStorage.setItem(SS_KEY, JSON.stringify(all));
    } catch { /* ignore */ }
}

const _ssTimers = new Map<string, ReturnType<typeof setTimeout>>();

function ssWrite(key: string, snap: PlpSnapshot): void {
    // Cancel previous async write
    const prev = _ssTimers.get(key);
    if (prev) clearTimeout(prev);
    // Defer JSON.stringify and I/O to avoid blocking the main thread (fixes "slow PDP click" feel)
    _ssTimers.set(key, setTimeout(() => {
        _ssTimers.delete(key);
        ssWriteSync(key, snap);
    }, SS_DEBOUNCE));
}

// ─── Cache key ────────────────────────────────────────────────────────────────

/**
 * Normalized key generator. Sorts params so ordering doesn't matter.
 * Does NOT read window.location directly here to avoid lifecycle timing bugs.
 */
export function buildPlpCacheKey(path: string, search: string): string {
    const params = new URLSearchParams(search);
    params.delete('view'); // view mode does not affect fetched product list
    params.sort();
    const qs = params.toString();
    return qs ? `${path}?${qs}` : path;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Load snapshot. Checks Map first, falls back to sessionStorage.
 * On sessionStorage hit, populates the Map so subsequent reads are free.
 */
export function loadPlpSnapshot(key: string): PlpSnapshot | null {
    // Layer 1: Map
    const mapSnap = _map.get(key);
    if (mapSnap) {
        if (Date.now() - mapSnap.savedAt > MAX_AGE_MS) { _map.delete(key); }
        else return mapSnap;
    }
    // Layer 2: sessionStorage fallback (covers hard-refresh within same browser session)
    if (typeof window !== 'undefined') {
        const ssSnap = ssRead(key);
        if (ssSnap) {
            // Populate Map so next read is instant
            _map.delete(key);
            _map.set(key, ssSnap);
            return ssSnap;
        }
    }
    return null;
}

/**
 * Save snapshot to Map (sync) + sessionStorage (async by default).
 * @param sync true = forces immediate write without setTimeout (crucial for pagehide/F5)
 */
export function savePlpSnapshot(
    key: string,
    snap: Omit<PlpSnapshot, 'savedAt'>,
    sync: boolean = false
): void {
    const entry: PlpSnapshot = { ...snap, savedAt: Date.now() };
    if (_map.size >= MAX_ENTRIES && !_map.has(key)) {
        const oldest = _map.keys().next().value;
        if (oldest !== undefined) _map.delete(oldest);
    }
    _map.delete(key);
    _map.set(key, entry);

    // Write to sessionStorage so it survives hard refresh (F5).
    // During normal use, async avoids stuttering. On pagehide, sync guarantees data is saved.
    if (typeof window !== 'undefined') {
        if (sync) ssWriteSync(key, entry);
        else ssWrite(key, entry);
    }
}

/**
 * Update scrollY only — zero-copy Map mutation, zero sessionStorage I/O.
 * Safe to call on every scroll frame.
 */
export function touchPlpScroll(key: string, scrollY: number): void {
    const snap = _map.get(key);
    if (!snap || snap.products.length === 0) return;
    snap.scrollY = scrollY;
    snap.savedAt = Date.now();
    // sessionStorage gets the updated value on next debounced write
    // (triggered by savePlpSnapshot on component unmount/flush)
}

/** Remove a cache entry (e.g. after a filter change). */
export function invalidatePlpSnapshot(key: string): void {
    _map.delete(key);
    try {
        const raw = sessionStorage.getItem(SS_KEY);
        if (!raw) return;
        const all = JSON.parse(raw);
        delete all[key];
        sessionStorage.setItem(SS_KEY, JSON.stringify(all));
    } catch { }
}
