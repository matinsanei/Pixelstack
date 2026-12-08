// src/config/shop-settings.ts
//
// THE choke point for everything tenant-varying. Every per-seller value —
// gateway credentials, SMS/email senders, callback URLs, company identity,
// logistics keys, OAuth clients — resolves here, in this order:
//
//   1. shop override:  `<BASE>_<SHOPID>` (secret store → env)
//   2. legacy global:  `<BASE>`         (secret store → env)
//
// Single-shop deployments behave exactly as before (all overrides empty).
// Cluster-safe: getSecret() is the in-memory cache + Redis broadcast.
//
// Rule of thumb: INFRA (ports, pools, JWT, paths, tuning) stays process.env.
// Everything a seller could plausibly want to change comes through here.

import { getSecret } from '../services/secret-store.service.js';
import { getShop, listShops, resolveShop } from './shops.js';
import { RequestContextStore } from '../core/request-context.js';

/** Owning shop of the current execution (request header/channel, else default). */
export function currentShopId(): string {
  try {
    return RequestContextStore.get().shopId || 'default';
  } catch {
    return 'default';
  }
}

/**
 * Tenant-settable secret bases (admin-editable per shop as `<BASE>_<SHOP>`).
 * Anything security- or money-adjacent a seller may need to rotate lives here;
 * infra (ports, pools, JWT, tuning) is deliberately NOT listable.
 */
export const TENANT_SECRET_BASES = [
  'ZARINPAL_MERCHANT_ID',
  'ZARINPAL_ACCESS_TOKEN',
  'ZARINPAL_SANDBOX',
  'SALEOR_ADMIN_AUTH_TOKEN',
  'SALEOR_WEBHOOK_SECRET',
  'PAYMENT_APP_TOKEN',
  'PAYMENT_CALLBACK_URL',
  'SMS_API_KEY',
  'SMS_SENDER_NUMBER',
  'SMS_TEMPLATE_ID',
  'EMAIL_HOST',
  'EMAIL_PORT',
  'EMAIL_USER',
  'EMAIL_PASS',
  'EMAIL_FROM',
  'GOOGLE_CLIENT_ID',
  'GOOGLE_CLIENT_SECRET',
  'POSTEX_API_BASE',
  'AMADAST_API_URL',
  'AMADAST_ORIGIN',
  'PRINT_TOKEN',
  'REVALIDATE_SECRET',
  'LAYOUT_CACHE_TTL',
  'COMPANY_NAME',
  'COMPANY_URL',
  'COMPANY_LOGO_URL',
  'COMPANY_DESCRIPTION',
  'NEXT_PUBLIC_MEDIA_URL',
  'MEDIA_PUBLIC_BASE',
  'MEDIA_BUCKET',
  'FRONTEND_URL',
  'ORDER_PAYMENT_EXPIRY_DAYS',
  'SHOP_MODE',
  'SHOP_LOCALES',
  'SHOP_BRAND',
] as const;

/** `BASE_SHOPID` → { base, shopId } when the base is tenant-settable and the shop exists. */
export function parseShopSecretKey(key: string): { base: string; shopId: string } | null {
  // Suffix match against known shops (a greedy regex would mis-split bases
  // that themselves contain underscores, e.g. SALEOR_ADMIN_AUTH_TOKEN).
  for (const shop of listShops()) {
    const suffix = `_${shop.id.toUpperCase()}`;
    if (key.toUpperCase().endsWith(suffix)) {
      const base = key.slice(0, key.length - suffix.length);
      if ((TENANT_SECRET_BASES as readonly string[]).includes(base)) {
        return { base, shopId: shop.id };
      }
    }
  }
  return null;
}

function shopKey(base: string, shopId: string): string {
  // Same convention as shops.ts generated keys: BASE_<ID uppercased>.
  return `${base}_${shopId.trim().toUpperCase()}`;
}

/**
 * Raw setting lookup with shop override.
 * NOTE: secrets starting with '_' shell conventions aside, values are
 * returned verbatim (no trimming — tokens are pre-cleaned by setSecret).
 */
export function shopSetting(base: string, fallback = '', shopId?: string): string {
  const shop = getShop(shopId ?? currentShopId()) ?? resolveShop({});
  if (shop.id !== 'default') {
    const override = getSecret(shopKey(base, shop.id));
    if (override) return override;
  }
  return getSecret(base) || fallback;
}

export function shopSettingInt(base: string, fallback = 0, shopId?: string): number {
  const raw = shopSetting(base, '', shopId);
  const n = parseInt(raw, 10);
  return Number.isInteger(n) ? n : fallback;
}

// ── Typed bundles (money first) ──────────────────────────────────────

export interface ZarinpalConfig {
  merchantId: string;
  accessToken: string;
  sandbox: boolean;
}

export function zarinpalConfig(shopId?: string): ZarinpalConfig {
  const sandboxRaw = shopSetting('ZARINPAL_SANDBOX', '', shopId).toLowerCase();
  return {
    merchantId: shopSetting('ZARINPAL_MERCHANT_ID', '', shopId),
    accessToken: shopSetting('ZARINPAL_ACCESS_TOKEN', '', shopId),
    sandbox: sandboxRaw === 'true' || sandboxRaw === '1',
  };
}

export interface SmsConfig {
  apiKey: string;
  senderNumber: string;
  templateId: number;
}

export function smsConfig(shopId?: string): SmsConfig {
  return {
    apiKey: shopSetting('SMS_API_KEY', '', shopId),
    senderNumber: shopSetting('SMS_SENDER_NUMBER', '', shopId),
    templateId: shopSettingInt('SMS_TEMPLATE_ID', 0, shopId),
  };
}

export interface EmailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export function emailConfig(shopId?: string): EmailConfig {
  return {
    host: shopSetting('EMAIL_HOST', '', shopId),
    port: shopSettingInt('EMAIL_PORT', 587, shopId),
    user: shopSetting('EMAIL_USER', '', shopId),
    pass: shopSetting('EMAIL_PASS', '', shopId),
    from: shopSetting('EMAIL_FROM', '', shopId),
  };
}

export interface PaymentUrls {
  callbackUrl: string;
  appToken: string;
  /** Browser-visible storefront base (per-shop domain wins). */
  frontendUrl: string;
}

export function paymentUrls(shopId?: string): PaymentUrls {
  const shop = getShop(shopId ?? currentShopId());
  const domain = shop?.domains[0];
  return {
    callbackUrl: shopSetting('PAYMENT_CALLBACK_URL', '', shopId),
    appToken: shopSetting('PAYMENT_APP_TOKEN', '', shopId),
    frontendUrl:
      shopSetting('FRONTEND_URL', '', shopId) ||
      shopSetting('NEXT_PUBLIC_BASE_URL', '', shopId) ||
      (domain ? `https://${domain}` : ''),
  };
}

export interface CompanyInfo {
  name: string;
  url: string;
  logoUrl: string;
  description: string;
}

export function companyInfo(shopId?: string): CompanyInfo {
  return {
    name: shopSetting('COMPANY_NAME', '', shopId),
    url: shopSetting('COMPANY_URL', '', shopId),
    logoUrl: shopSetting('COMPANY_LOGO_URL', '', shopId),
    description: shopSetting('COMPANY_DESCRIPTION', '', shopId),
  };
}

export interface LogisticsConfig {
  postexBase: string;
  amadastUrl: string;
  amadastOrigin: string;
  printToken: string;
}

export function logisticsConfig(shopId?: string): LogisticsConfig {
  return {
    postexBase: shopSetting('POSTEX_API_BASE', '', shopId),
    amadastUrl: shopSetting('AMADAST_API_URL', '', shopId),
    amadastOrigin: shopSetting('AMADAST_ORIGIN', '', shopId),
    printToken: shopSetting('PRINT_TOKEN', '', shopId),
  };
}

export interface CmsConfig {
  revalidateSecret: string;
  layoutCacheTtl: number;
}

export function cmsConfig(shopId?: string): CmsConfig {
  return {
    revalidateSecret: shopSetting('REVALIDATE_SECRET', '', shopId),
    layoutCacheTtl: shopSettingInt('LAYOUT_CACHE_TTL', 600, shopId),
  };
}

export interface GoogleOAuthConfig {
  clientId: string;
  clientSecret: string;
}

export function googleOAuthConfig(shopId?: string): GoogleOAuthConfig {
  return {
    clientId: shopSetting('GOOGLE_CLIENT_ID', '', shopId),
    clientSecret: shopSetting('GOOGLE_CLIENT_SECRET', '', shopId),
  };
}

/** Browser-visible media base (per-shop CDN/bucket domain wins). */
export function mediaBaseUrl(shopId?: string): string {
  return (
    shopSetting('NEXT_PUBLIC_MEDIA_URL', '', shopId) ||
    process.env.NEXT_PUBLIC_MEDIA_URL ||
    (process.env.DOMAIN_NAME ? `https://media.${process.env.DOMAIN_NAME}` : '')
  );
}

/** Public object-storage base (no bucket segment — callers append it). */
export function mediaPublicBase(shopId?: string): string {
  return (
    shopSetting('MEDIA_PUBLIC_BASE', '', shopId) ||
    process.env.NEXT_PUBLIC_MEDIA_URL ||
    (process.env.DOMAIN_NAME ? `https://media.${process.env.DOMAIN_NAME}` : '')
  );
}

/** MinIO bucket for a shop's media (auto-created on first upload). */
export function mediaBucket(shopId?: string): string {
  const shop = getShop(shopId ?? currentShopId()) ?? resolveShop({});
  const override = shopSetting('MEDIA_BUCKET', '', shop.id);
  if (override) return override;
  return shop.id === 'default' ? 'saleor-media' : `saleor-media-${shop.id}`;
}

// ── Social bucket isolation (SECURITY-ASSESSMENT findings 1 + 2) ─────
//   PUBLIC  HUB_MEDIA_BUCKET    → feed posts, avatars, covers (anon download)
//   PRIVATE HUB_PRIVATE_BUCKET  → DM/room media (presigned reads only)
// Putting the constants here (config layer) keeps the presigner import
// graph free of the database.
export const HUB_MEDIA_BUCKET = process.env.HUB_MEDIA_BUCKET || 'hub-media';
export const HUB_PRIVATE_BUCKET = process.env.HUB_PRIVATE_BUCKET || 'hub-private';

export interface ShopBrand {
  name?: string;
  tagline?: string;
  logoUrl?: string;
  faviconUrl?: string;
  primaryColor?: string;
  secondaryColor?: string;
  /** E.164/display support phone — replaces ALL hardcoded phones. */
  supportPhone?: string;
  supportTelegram?: string;
  /** Neutral fallbacks only (never business-specific defaults). */
  address?: string;
  mapLat?: number;
  mapLng?: number;
  /** Trust badge code (e.g. Enamad) — empty = hidden. */
  trustBadge?: string;
  seoTitle?: string;
  seoDescription?: string;
  social?: { instagram?: string; twitter?: string; telegram?: string };
}

export interface ShopSettings {
  /** ISO currency for display (default IRT). Pricing math stays in minor units. */
  currency?: string;
  /**
   * Enabled login methods in PRIORITY ORDER — the UI renders them in the
   * order listed (first = primary button). Default ['otp', 'email'].
   */
  authMethods?: Array<'google' | 'otp' | 'email' | 'password'>;
  /** Checkout step-2 phone OTP. Default true (fraud shield). */
  requireCheckoutOtp?: boolean;
  /** Active theme preset id (see cms theme presets). Default 'starter'. */
  themePreset?: string;
}

export type AuthMethod = 'google' | 'otp' | 'email' | 'password';

export const AUTH_METHODS: readonly AuthMethod[] = [
  'google',
  'email',
  'otp',
  'password',
];

/**
 * Validate + de-duplicate the configured methods, PRESERVING the given
 * order (the storefront and the app render the first entry first).
 * Unknown values are dropped; an empty list falls back to OTP + email so a
 * malformed secret can never lock everyone out.
 */
export function normalizeAuthMethods(raw: unknown): AuthMethod[] {
  const list = Array.isArray(raw) ? raw : [];
  const out: AuthMethod[] = [];
  for (const item of list) {
    const value = String(item).trim().toLowerCase() as AuthMethod;
    if (AUTH_METHODS.includes(value) && !out.includes(value)) out.push(value);
  }
  if (!out.length) return ['otp', 'email'];
  // Migration: the pre-Google defaults are "not customized yet", so promote
  // them to the new product default (Google first). Any saved custom order —
  // including one that deliberately omits Google — is left untouched.
  const legacyDefaults = [
    'otp|email',
    'otp|email|password',
    'email|otp',
    'email|otp|password',
  ];
  if (!out.includes('google') && legacyDefaults.includes(out.join('|'))) {
    out.unshift('google');
  }
  return out;
}

export interface ShopProfile {
  id: string;
  mode: 'full' | 'catalog';
  locales: Array<'fa' | 'en'>;
  channelSlug: string;
  domains: string[];
  brand: ShopBrand;
  settings: ShopSettings;
  /**
   * Phase-1 multi-tenancy: false when the host matched nothing and the
   * profile fell back to default (unknown subdomain / unregistered domain).
   * The edge uses this to render "store not found" instead of the wrong shop.
   */
  known: boolean;
}

/**
 * Runtime shop profile: registry values overridden per shop via the secret
 * store (`SHOP_MODE_<SHOP>`, `SHOP_LOCALES_<SHOP>` as "fa" / "fa,en",
 * `SHOP_BRAND_<SHOP>` + `SHOP_SETTINGS_<SHOP>` as JSON). Lets an admin flip
 * a shop to catalog-only or single-language without redeploy.
 *
 * Neutral fallbacks: anything the operator hasn't set renders a GENERIC
 * storefront ("Online store", no phone, no address) — never another
 * business's identity.
 */
export function shopProfile(shopId?: string, known = true): ShopProfile {
  const shop = getShop(shopId ?? currentShopId()) ?? resolveShop({});
  const modeRaw = shopSetting('SHOP_MODE', '', shop.id).toLowerCase();
  const localesRaw = shopSetting('SHOP_LOCALES', '', shop.id);
  let brand: ShopBrand = { ...(shop.brand || {}) };
  try {
    const raw = shopSetting('SHOP_BRAND', '', shop.id);
    if (raw) brand = { ...brand, ...JSON.parse(raw) };
  } catch {
    /* invalid JSON — keep registry brand */
  }
  let settings: ShopSettings = {};
  try {
    const raw = shopSetting('SHOP_SETTINGS', '', shop.id);
    if (raw) settings = { ...settings, ...JSON.parse(raw) };
  } catch {
    /* invalid JSON — keep defaults */
  }
  const locales = (localesRaw || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is 'fa' | 'en' => s === 'fa' || s === 'en');
  return {
    id: shop.id,
    mode: modeRaw === 'catalog' ? 'catalog' : shop.mode,
    locales: locales.length ? locales : shop.locales,
    channelSlug: shop.channelSlug,
    domains: shop.domains,
    brand,
    settings: {
      currency: settings.currency || 'IRT',
      authMethods: normalizeAuthMethods(settings.authMethods),
      requireCheckoutOtp: settings.requireCheckoutOtp !== false,
      themePreset: settings.themePreset || 'starter',
    },
    known,
  };
}
