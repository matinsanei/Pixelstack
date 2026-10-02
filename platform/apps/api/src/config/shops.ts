// src/config/shops.ts
//
// Fleet shop registry: ONE custom-api orchestrating N independent Saleor
// engines (one per shop), each with its own DB + channel + secrets.
//
// Configure via `SHOPS_JSON` (array). When unset, a single "default" shop is
// built from the legacy env (SALEOR_API_URL, SALEOR_DB_*, CHANNEL, secrets) —
// behavior is then byte-identical to the pre-fleet code paths.
//
// Example:
//   SHOPS_JSON='[{
//     "id": "ghaem",
//     "engineUrl": "http://saleor-ghaem:8000/graphql/",
//     "adminTokenKey": "SALEOR_ADMIN_AUTH_TOKEN_GHAEM",
//     "webhookSecretKey": "SALEOR_WEBHOOK_SECRET_GHAEM",
//     "channelSlug": "ghaem-channel",
//     "domains": ["ghaemplast.com"],
//     "saleorDb": {"host":"saleor-db","port":5432,"user":"saleor","password":"...","database":"saleor_ghaem"}
//   }]'
//
// Secret keys resolve through the secret store (DB-backed, env fallback), so
// per-shop `*_KEY` names work with zero code changes elsewhere.

export interface ShopSaleorDb {
  host: string;
  port: number;
  user: string;
  password?: string;
  database: string;
}

export type ShopMode = 'full' | 'catalog';
export type ShopLocale = 'fa' | 'en';

export interface ShopBrand {
  name?: string;
  tagline?: string;
  logoUrl?: string;
  primaryColor?: string;
}

export interface ShopConfig {
  id: string;
  engineUrl: string;
  adminTokenKey: string;
  webhookSecretKey: string;
  appTokenKey?: string;
  channelSlug: string;
  domains: string[];
  saleorDb: ShopSaleorDb;
  /** 'full' = commerce via engine; 'catalog' = showcase, no Saleor needed. */
  mode: ShopMode;
  /** Enabled storefront locales in preference order (first = default). */
  locales: ShopLocale[];
  brand: ShopBrand;
}

interface RawShop extends Partial<Omit<ShopConfig, 'saleorDb' | 'mode' | 'locales' | 'brand'>> {
  id?: string;
  saleorDb?: Partial<ShopSaleorDb>;
  mode?: string;
  locales?: string[] | string;
  brand?: ShopBrand;
}

function legacyShop(): ShopConfig {
  return {
    id: 'default',
    engineUrl: process.env.SALEOR_API_URL || 'http://saleor-api:8000/graphql/',
    adminTokenKey: 'SALEOR_ADMIN_AUTH_TOKEN',
    webhookSecretKey: 'SALEOR_WEBHOOK_SECRET',
    appTokenKey: 'PAYMENT_APP_TOKEN',
    channelSlug: process.env.CHANNEL || 'default-channel',
    domains: [],
    saleorDb: {
      host: process.env.SALEOR_DB_HOST || 'saleor-db',
      port: parseInt(process.env.SALEOR_DB_PORT || '5432', 10),
      user: process.env.SALEOR_DB_USER || 'saleor',
      password: process.env.SALEOR_DB_PASSWORD,
      database: process.env.SALEOR_DB_NAME || 'saleor',
    },
    mode: (process.env.SHOP_MODE === 'catalog' ? 'catalog' : 'full') as ShopMode,
    locales: parseLocales(process.env.SHOP_LOCALES),
    brand: {
      name: process.env.COMPANY_NAME,
      tagline: process.env.COMPANY_DESCRIPTION,
      logoUrl: process.env.COMPANY_LOGO_URL,
    },
  };
}

function parseLocales(raw: string | undefined): ShopLocale[] {
  const list = (raw || 'fa,en')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ShopLocale => s === 'fa' || s === 'en');
  return list.length ? list : ['fa', 'en'];
}

function parseShops(): ShopConfig[] {
  const raw = process.env.SHOPS_JSON;
  if (!raw || !raw.trim()) return [legacyShop()];
  try {
    const arr = JSON.parse(raw) as RawShop[];
    if (!Array.isArray(arr) || arr.length === 0) return [legacyShop()];
    const base = legacyShop();
    return arr.map((s, i) => ({
      id: (s.id || `shop${i}`).trim(),
      engineUrl: s.engineUrl || base.engineUrl,
      adminTokenKey: s.adminTokenKey || `SALEOR_ADMIN_AUTH_TOKEN_${(s.id || `shop${i}`).toUpperCase()}`,
      webhookSecretKey: s.webhookSecretKey || `SALEOR_WEBHOOK_SECRET_${(s.id || `shop${i}`).toUpperCase()}`,
      appTokenKey: s.appTokenKey,
      channelSlug: s.channelSlug || base.channelSlug,
      domains: s.domains || [],
      mode: (s.mode === 'catalog' ? 'catalog' : 'full') as ShopMode,
      locales: parseLocales(
        Array.isArray(s.locales) ? s.locales.join(',') : s.locales,
      ),
      brand: s.brand || {},
      saleorDb: {
        host: s.saleorDb?.host || base.saleorDb.host,
        port: s.saleorDb?.port || base.saleorDb.port,
        user: s.saleorDb?.user || base.saleorDb.user,
        password: s.saleorDb?.password ?? base.saleorDb.password,
        database: s.saleorDb?.database || `${base.saleorDb.database}_${s.id || i}`,
      },
    }));
  } catch {
    return [legacyShop()];
  }
}

const SHOPS: ShopConfig[] = parseShops();
const BY_ID = new Map(SHOPS.map((s) => [s.id, s]));
const BY_CHANNEL = new Map(SHOPS.map((s) => [s.channelSlug, s]));

export function listShops(): ShopConfig[] {
  return SHOPS;
}

export function defaultShop(): ShopConfig {
  return SHOPS[0]!;
}

export function getShop(id: string): ShopConfig | undefined {
  return BY_ID.get(id);
}

export interface ShopHint {
  shopId?: string;
  channelSlug?: string;
  host?: string;
}

/**
 * Resolve the owning shop: explicit header wins, then channel mapping,
 * then domain mapping, then the default shop. Never throws — unknown
 * input falls back to default (same as pre-fleet behavior).
 */
export function resolveShop(hint: ShopHint = {}): ShopConfig {
  if (hint.shopId) {
    const s = BY_ID.get(hint.shopId.trim());
    if (s) return s;
  }
  if (hint.channelSlug) {
    const s = BY_CHANNEL.get(hint.channelSlug.trim());
    if (s) return s;
  }
  if (hint.host) {
    const host = hint.host.trim().toLowerCase().split(':')[0];
    const s = SHOPS.find((sh) => sh.domains.some((d) => d.toLowerCase() === host));
    if (s) return s;
  }
  return defaultShop();
}
