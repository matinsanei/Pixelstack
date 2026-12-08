import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { logger } from '../../utils/logger.js';
import type { PaymentGatewayAdapter, PaymentGatewayConfig } from './payment.interface.js';

/**
 * Gateway Registry
 *
 * Loads gateway config from DB, creates adapter instances,
 * and caches them for 5 minutes. Adapters are loaded lazily
 * only when first requested — no upfront imports.
 */

// Lazy adapter loader: slug → dynamic import path
const ADAPTER_LOADERS: Record<string, () => Promise<new () => PaymentGatewayAdapter>> = {
  mock: async () => (await import('./gateways/mock.gateway.js')).MockGateway,
  cod: async () => (await import('./gateways/cod.gateway.js')).CodGateway,
    // Add more as you implement them:
  // stripe: async () => (await import('./gateways/stripe.gateway.js')).StripeGateway,
  // zarinpal: async () => (await import('./gateways/zarinpal.gateway.js')).ZarinPalGateway,
  zarinpal: async () => (await import('./gateways/zarinpal.gateway.js')).ZarinPalGateway,
};

// Cache of instantiated adapters (slug → instance)
const adapterCache = new Map<string, PaymentGatewayAdapter>();

interface CachedGateways {
  gateways: Map<string, { adapter: PaymentGatewayAdapter; config: PaymentGatewayConfig; dbId: string }>;
  loadedAt: number;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
let cache: CachedGateways = { gateways: new Map(), loadedAt: 0 };

function decryptConfig(config: any): PaymentGatewayConfig {
  // In production, decrypt sensitive fields (API keys, secrets).
  // For now, return as-is.
  return config || {};
}

async function loadGatewaysFromDB(): Promise<Map<string, { adapter: PaymentGatewayAdapter; config: PaymentGatewayConfig; dbId: string }>> {
  const result = await db.execute(sql`
    SELECT id, slug, config, is_active
    FROM payment_gateways
    WHERE is_active = true
  `);

  const map = new Map<string, { adapter: PaymentGatewayAdapter; config: PaymentGatewayConfig; dbId: string }>();

  for (const row of result.rows) {
    const slug = String(row.slug);
    const loader = ADAPTER_LOADERS[slug];
    if (!loader) {
      logger.warn(`[GatewayRegistry] No adapter registered for gateway: ${slug}`);
      continue;
    }

    let adapter = adapterCache.get(slug);
    if (!adapter) {
      const AdapterClass = await loader();
      adapter = new AdapterClass();
      adapterCache.set(slug, adapter);
    }

    const config = decryptConfig(row.config);
    map.set(slug, { adapter, config, dbId: String(row.id) });
  }

  return map;
}

async function getGateways(): Promise<Map<string, { adapter: PaymentGatewayAdapter; config: PaymentGatewayConfig; dbId: string }>> {
  if (Date.now() - cache.loadedAt < CACHE_TTL_MS && cache.gateways.size > 0) {
    return cache.gateways;
  }

  try {
    cache.gateways = await loadGatewaysFromDB();
    cache.loadedAt = Date.now();
    logger.info(`[GatewayRegistry] Loaded ${cache.gateways.size} active gateways`);
  } catch (error) {
    logger.error('[GatewayRegistry] Failed to load gateways from DB', error);
    if (cache.gateways.size === 0) throw error;
  }

  return cache.gateways;
}

export async function getGateway(slug: string): Promise<{ adapter: PaymentGatewayAdapter; config: PaymentGatewayConfig; dbId: string } | null> {
  const gateways = await getGateways();
  return gateways.get(slug) || null;
}

export async function getAllGateways(): Promise<Array<{ slug: string; adapter: PaymentGatewayAdapter; config: PaymentGatewayConfig; dbId: string }>> {
  const gateways = await getGateways();
  return Array.from(gateways.entries()).map(([slug, entry]) => ({ slug, ...entry }));
}

export function getRegisteredSlugs(): string[] {
  return Object.keys(ADAPTER_LOADERS);
}

export function invalidateCache(): void {
  cache = { gateways: new Map(), loadedAt: 0 };
}
