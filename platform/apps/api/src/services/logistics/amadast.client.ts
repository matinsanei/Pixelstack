// platform/apps/api/src/services/logistics/amadast.client.ts
// Enterprise Amadast Shipping Calculator client — server-side only, never exposed to browser.
// Implements: POST /api/v2.0/tool/shipping-calculator + GET /{request_id} polling with timeouts + cache + circuit breaker.

import { logger } from '../../utils/logger.js';
import { redisClient } from '../../config/redis-sentinel.js';
import { getSecret } from '../secret-store.service.js';
import { RequestContextStore } from '../../core/request-context.js';

// Phase-1 multi-tenancy: see postex.client.ts — identical routes quote
// differently per shop config.
function shopPrefix(): string {
  try {
    return RequestContextStore.get()?.shopId || 'default';
  } catch {
    return 'default';
  }
}

import { logisticsConfig } from '../../config/shop-settings.js';
import { paymentUrls } from '../../config/shop-settings.js';

function apiUrl(): string {
  return logisticsConfig().amadastUrl || process.env.AMADAST_API_URL || 'https://api.amadast.com/api/v2.0/tool/shipping-calculator';
}
function origin(): string {
  return logisticsConfig().amadastOrigin
    || paymentUrls().frontendUrl
    || (process.env.AMADAST_ORIGIN || (process.env.DOMAIN_NAME ? `https://${process.env.DOMAIN_NAME}` : 'https://pixelstack.cloud'));
}

export interface AmadastQuoteRequest {
  from_city: number;
  to_city: number;
  weight: number; // grams, min 10
  package_type: number; // 1..14
  value: number; // IRR (integer)
  couriers: number[];
  meta_data?: Record<string, unknown>;
}

export interface AmadastItem {
  id: number;
  shipping_method?: number;
  name?: string;
  title?: string;
  price: number;
  discounted_price?: number | null;
}

export interface AmadastQuoteResult {
  items: AmadastItem[];
  request_id?: string;
  cached?: boolean;
  fallback?: false;
}

// ---------- simple in-memory circuit breaker (5 failures -> 60s open) ----------
let consecutiveFailures = 0;
let circuitOpenUntil = 0;
const CIRCUIT_THRESHOLD = 5;
const CIRCUIT_OPEN_MS = 60_000;

function isCircuitOpen(): boolean {
  if (circuitOpenUntil && Date.now() < circuitOpenUntil) return true;
  if (circuitOpenUntil && Date.now() >= circuitOpenUntil) {
    circuitOpenUntil = 0;
    consecutiveFailures = 0;
  }
  return false;
}

function recordSuccess() {
  consecutiveFailures = 0;
  circuitOpenUntil = 0;
}

function recordFailure() {
  consecutiveFailures += 1;
  if (consecutiveFailures >= CIRCUIT_THRESHOLD) {
    circuitOpenUntil = Date.now() + CIRCUIT_OPEN_MS;
    logger.warn(`[Amadast] Circuit OPEN for ${CIRCUIT_OPEN_MS / 1000}s after ${consecutiveFailures} failures`);
  }
}

// ---------- cache ----------
function cacheKey(req: AmadastQuoteRequest): string {
  const couriers = [...req.couriers].sort((a, b) => a - b).join(',');
  return `amadast:quote:${shopPrefix()}:${req.from_city}:${req.to_city}:${req.weight}:${req.package_type}:${req.value}:${couriers}`;
}

async function getCached(key: string): Promise<AmadastQuoteResult | null> {
  try {
    const raw = await redisClient.get(key);
    if (!raw) return null;
    return JSON.parse(raw) as AmadastQuoteResult;
  } catch { return null; }
}

async function setCached(key: string, value: AmadastQuoteResult, ttlSec = 600): Promise<void> {
  try { await redisClient.set(key, JSON.stringify(value), 'EX', ttlSec); } catch {}
}

// ---------- helpers ----------
export function normalizeWeightGrams(weight: number): number {
  const w = Math.round(Number(weight) || 0);
  return Math.max(10, w);
}

export function toIRR(valueTomanOrIRR: number, currency: string = 'IRR'): number {
  // WP: IRT *10 = IRR, IRR as-is. Our cart subtotal is in IRR (or Tomans depending on Saleor)
  // Heuristic: if value < 100_000 treat as Tomans, else assume IRR. Safer: caller passes IRR.
  const n = Math.round(Number(valueTomanOrIRR) || 0);
  if (currency === 'IRT') return Math.round(n * 10);
  return n;
}

export function getPackageTypeByDimensions(dimensions?: { length: number; width: number; height: number }): number {
  // Mirrors AMDSP_Product::determine_package_type_by_dimensions (cm -> mm)
  const l = Number(dimensions?.length || 0);
  const w = Number(dimensions?.width || 0);
  const h = Number(dimensions?.height || 0);
  // Default fallback when dimensions missing — use 20x15x10 cm => 200x150x100 mm
  const d = (l || 20) * 10;
  const dW = (w || 15) * 10;
  const dH = (h || 10) * 10;
  const maxMm = Math.max(d, dW, dH);
  const volume = d * dW * dH;
  const envelopeVol = 240 * 180 * 50;
  const isEnvelope = (d <= 240 && dW <= 180 && dH <= 50) || (d <= 180 && dW <= 240 && dH <= 50);
  if (isEnvelope && dH <= 50 && volume <= envelopeVol) return 12;
  if (maxMm <= 150) return 1;
  if (maxMm <= 200) return 2;
  if (maxMm <= 250) return 3;
  if (maxMm <= 300) return 4;
  if (maxMm <= 350) return 5;
  if (maxMm <= 450) return 6;
  if (maxMm <= 500) return 7;
  if (maxMm <= 600) return 8;
  if (maxMm <= 700) return 9;
  if (maxMm <= 800) return 10;
  return 11;
}

// ---------- core fetch with polling ----------
export async function fetchAmadastQuote(
  req: AmadastQuoteRequest,
  opts: { timeoutMs?: number; useCache?: boolean } = {}
): Promise<AmadastQuoteResult | null> {
  const timeoutMs = Math.min(20000, Math.max(1000, opts.timeoutMs ?? 4000));

  if (isCircuitOpen()) {
    logger.warn('[Amadast] Circuit OPEN — skipping remote call, will use fallback');
    return null;
  }

  const key = cacheKey(req);
  if (opts.useCache !== false) {
    const hit = await getCached(key);
    if (hit) {
      logger.info(`[Amadast] cache HIT ${key}`);
      return { ...hit, cached: true };
    }
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  const amadastToken = getSecret('AMADAST_API_TOKEN');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'User-Agent': 'PixelStack-Enterprise/1.0',
    'Origin': origin(),
    'Referer': `${origin()}/`,
    ...(amadastToken ? { Authorization: `Bearer ${amadastToken}` } : {}),
  };

  try {
    logger.info('[Amadast] POST calculator', { from: req.from_city, to: req.to_city, weight: req.weight, package_type: req.package_type, couriers: req.couriers });

    // Use global fetch (Node 20) — no extra deps
    const body = JSON.stringify({
      from_city: req.from_city,
      to_city: req.to_city,
      weight: normalizeWeightGrams(req.weight),
      package_type: req.package_type,
      value: Math.round(req.value),
      couriers: req.couriers,
      meta_data: req.meta_data || { plugin_version: '3.3.1-enterprise', site_url: origin() },
    });

    const res = await fetch(apiUrl(), {
      method: 'POST',
      headers,
      body,
      signal: controller.signal,
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      logger.error(`[Amadast] POST failed HTTP ${res.status}`, { body: txt.slice(0, 500) });
      recordFailure();
      return null;
    }

    const json: any = await res.json().catch(() => null);
    if (!json || json.errors) {
      logger.error('[Amadast] POST invalid JSON/errors', { json });
      recordFailure();
      return null;
    }

    // WP polling pattern: if data has items directly, return immediately
    const data = json.data;
    if (data?.data?.items || data?.items) {
      const items: AmadastItem[] = data.data?.items || data.items;
      recordSuccess();
      const result: AmadastQuoteResult = { items };
      await setCached(key, result);
      return result;
    }

    if (!data?.request_id) {
      logger.error('[Amadast] POST missing request_id', { body: JSON.stringify(json).slice(0, 500) });
      recordFailure();
      return null;
    }

    // Poll GET /{request_id} until percent==100 or items present, respecting overall deadline
    const fetchUrl = `${apiUrl()}/${data.request_id}`;
    const deadline = Date.now() + timeoutMs;
    const pollInterval = 250;

    while (Date.now() < deadline) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;

      const pollCtrl = new AbortController();
      const t2 = setTimeout(() => pollCtrl.abort(), Math.min(5000, remaining));

      try {
        const pr = await fetch(fetchUrl, { headers, signal: pollCtrl.signal });
        clearTimeout(t2);
        if (pr.ok) {
          const pj: any = await pr.json().catch(() => null);
          const pd = pj?.data;
          const isComplete = (pd?.progress_detail?.percent >= 100) || (pd?.data?.items || pd?.items);
          if (isComplete && pd) {
            const items: AmadastItem[] = pd.data?.items || pd.items || [];
            if (items.length > 0) {
              recordSuccess();
              const result: AmadastQuoteResult = { items, request_id: data.request_id };
              await setCached(key, result);
              return result;
            }
          }
        }
      } catch (e: any) {
        clearTimeout(t2);
        if (e?.name === 'AbortError') break;
      }

      if (Date.now() + pollInterval >= deadline) break;
      await new Promise((r) => setTimeout(r, pollInterval));
    }

    logger.warn('[Amadast] Polling timed out', { request_id: data.request_id, timeoutMs });
    recordFailure();
    return null;
  } catch (e: any) {
    const msg = e?.name === 'AbortError' ? 'timeout' : (e?.message || String(e));
    logger.error(`[Amadast] fetch failed: ${msg}`);
    recordFailure();
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export function getAmadastCircuitStatus() {
  return { open: isCircuitOpen(), failures: consecutiveFailures, openUntil: circuitOpenUntil };
}
