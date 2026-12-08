// app/lib/artemisResourceCache.ts
// Tiny in-process TTL cache for immutable Artemis resources (plugin code/css).
// Every BFF route previously re-fetched upstream on each browser hit — all
// traffic funnels from one container IP, so a feed page with several plugins
// (or a reload loop) drained Artemis's per-IP rate limiter and 429'd the
// whole stack. TTL caches make upstream hits ~1 per resource per window
// regardless of browser traffic; stale-on-error keeps plugins alive during
// an Artemis outage or a rate-limit gap.

type Entry = { text: string; at: number };

const TTL_MS = 10 * 60 * 1000; // 10 min — plugin resources change only on redeploy
const MAX_ENTRIES = 200;

const cache = new Map<string, Entry>();

export async function cachedArtemisResource(
  key: string,
  fetcher: () => Promise<string>,
): Promise<string> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.text;
  try {
    const text = await fetcher();
    if (cache.size >= MAX_ENTRIES) {
      const first = cache.keys().next().value;
      if (first !== undefined) cache.delete(first);
    }
    cache.set(key, { text, at: Date.now() });
    return text;
  } catch (error) {
    // Serve last-known-good instead of propagating a 429/5xx to the browser.
    if (hit) return hit.text;
    throw error;
  }
}
