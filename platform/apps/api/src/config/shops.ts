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
//     "id": "demo",
//     "engineUrl": "http://saleor-demo:8000/graphql/",
//     "adminTokenKey": "SALEOR_ADMIN_AUTH_TOKEN_DEMO",
//     "webhookSecretKey": "SALEOR_WEBHOOK_SECRET_DEMO",
//     "channelSlug": "demo-channel",
//     "domains": ["demo.artemify.cloud"],
//     "saleorDb": {"host":"saleor-db","port":5432,"user":"saleor","password":"...","database":"saleor_demo"}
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
  /**
   * HARD ISOLATION bookkeeping. True when the operator explicitly
   * provisioned this shop's Saleor (own engineUrl and/or own saleorDb in
   * SHOPS_JSON). The default/legacy shop is always true (env-configured).
   * Non-default shops with false here are NOT provisioned — engine/DB
   * resolution FAILS CLOSED for them instead of silently sharing the
   * default shop's engine (which would leak products across shops).
   */
  hasOwnEngine: boolean;
  hasOwnSaleorDb: boolean;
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
    channelSlug: process.env.CHANNEL || '',
    domains: [],
    saleorDb: {
      host: process.env.SALEOR_DB_HOST || 'saleor-db',
      port: parseInt(process.env.SALEOR_DB_PORT || '5432', 10),
      user: process.env.SALEOR_DB_USER || 'saleor',
      password: process.env.SALEOR_DB_PASSWORD || 'strongSaleorPassword123',
      database: process.env.SALEOR_DB_NAME || 'saleor',
    },
    mode: (process.env.SHOP_MODE === 'catalog' ? 'catalog' : 'full') as ShopMode,
    locales: parseLocales(process.env.SHOP_LOCALES),
    brand: {
      name: process.env.COMPANY_NAME,
      tagline: process.env.COMPANY_DESCRIPTION,
      logoUrl: process.env.COMPANY_LOGO_URL,
    },
    // Legacy single shop is env-provisioned by definition.
    hasOwnEngine: true,
    hasOwnSaleorDb: true,
  };
}

function parseLocales(raw: string | undefined): ShopLocale[] {
  const list = (raw || 'fa,en')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ShopLocale => s === 'fa' || s === 'en');
  return list.length ? list : ['fa', 'en'];
}

function toShopConfig(s: RawShop, i: number, base: ShopConfig): ShopConfig {
  return {
    id: (s.id || `shop${i}`).trim(),
    // Explicit provisioning markers: only what the operator wrote in
    // SHOPS_JSON counts. Everything else falls back for backward compat
    // BUT is flagged unprovisioned so resolution can fail closed.
    hasOwnEngine: typeof s.engineUrl === "string" && !!s.engineUrl.trim(),
    hasOwnSaleorDb:
      typeof s.saleorDb === "object" &&
      s.saleorDb !== null &&
      Object.keys(s.saleorDb).length > 0,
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
  };
}

function parseShops(): ShopConfig[] {
  const raw = process.env.SHOPS_JSON;
  if (!raw || !raw.trim()) {
    return [legacyShop()];
  }
  try {
    const arr = JSON.parse(raw) as RawShop[];
    if (!Array.isArray(arr) || arr.length === 0) {
      return [legacyShop()];
    }
    const base = legacyShop();
    return arr.map((s, i) => toShopConfig(s, i, base));
  } catch {
    return [legacyShop()];
  }
}

const SHOPS: ShopConfig[] = parseShops();
const BY_ID = new Map(SHOPS.map((s) => [s.id, s]));
const BY_CHANNEL = new Map(SHOPS.map((s) => [s.channelSlug, s]));

/**
 * Dynamic layer: shops provisioned AFTER boot (hub auto-provisioning).
 * Static SHOPS_JSON entries always win on id collision.
 */
const DYNAMIC = new Map<string, ShopConfig>();

function allShops(): ShopConfig[] {
  if (DYNAMIC.size === 0) return SHOPS;
  return [...SHOPS, ...DYNAMIC.values()];
}

function findById(id: string): ShopConfig | undefined {
  return BY_ID.get(id) ?? DYNAMIC.get(id);
}

export function listShops(): ShopConfig[] {
  return allShops();
}

/** Static SHOPS_JSON ids (for availability diagnostics). */
export function staticShopIds(): string[] {
  return SHOPS.map((s) => s.id);
}

/** Runtime-registered ids (provisioned shops, DB-backed). */
export function dynamicShopIds(): string[] {
  return [...DYNAMIC.keys()];
}

export function defaultShop(): ShopConfig {
  return SHOPS[0]!;
}

export function getShop(id: string): ShopConfig | undefined {
  return findById(id);
}

/** In-memory registration (tests + boot-load path). No DB touch. */
export function registerShopRuntime(cfg: ShopConfig): void {
  if (BY_ID.has(cfg.id)) return; // static wins
  DYNAMIC.set(cfg.id, cfg);
}

/**
 * Operator kill-switch for NEW shop creation (hub provisioning).
 * Existing shops (static SHOPS_JSON + boot-loaded registry rows) are
 * unaffected — this gates only persistShopRegistration, i.e. minting new
 * shop ids. Set SHOP_PROVISIONING_ENABLED=false to freeze the fleet at its
 * current shape (e.g. single-shop mode). Fail-closed with a clear message
 * that surfaces in hub as the application's lastError.
 */
export function isShopProvisioningEnabled(): boolean {
  return (process.env.SHOP_PROVISIONING_ENABLED ?? 'true').toLowerCase() !== 'false';
}

/**
 * Persist a provisioned shop (DB upsert) + register it in-memory NOW —
 * no restart, no SHOPS_JSON edit. Silent-fail is NOT an option here: if
 * the write fails the shop is unreachable, so errors propagate.
 * (Dynamic imports: shops.ts must never statically import drizzle —
 * config/drizzle loads shops-adjacent config and would cycle.)
 */
export async function persistShopRegistration(input: {
  id: string;
  channelSlug?: string;
  domains?: string[];
  mode?: ShopMode;
  brand?: Record<string, unknown>;
  locales?: string;
}): Promise<ShopConfig> {
  const id = String(input.id || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(id)) throw new Error(`Invalid shop id '${input.id}'.`);
  if (!isShopProvisioningEnabled()) {
    throw new Error(`Shop provisioning is disabled by operator (SHOP_PROVISIONING_ENABLED=false) — refusing to register '${id}'.`);
  }
  const { db } = await import("../config/drizzle.js");
  const { shopRegistry } = await import("../db/schema.js");
  const channelSlug = (input.channelSlug || `${id}-channel`).trim();
  const domains = Array.isArray(input.domains) ? input.domains : [];
  const mode = input.mode === "catalog" ? "catalog" : "full";
  await db
    .insert(shopRegistry)
    .values({
      id,
      channelSlug,
      domains,
      mode,
      brand: (input.brand || {}) as any,
      locales: input.locales || "fa,en",
    })
    .onConflictDoUpdate({
      target: [shopRegistry.id],
      set: { channelSlug, domains, mode, brand: (input.brand || {}) as any, updatedAt: new Date() },
    });
  const cfg = toShopConfig(
    { id, channelSlug, domains, mode, brand: input.brand || {} } as RawShop,
    0,
    legacyShop(),
  );
  registerShopRuntime(cfg);
  return cfg;
}

/**
 * Boot + periodic refresh: load persisted shops into the in-memory map so
 * every cluster worker converges without restarts. Best-effort (DB down →
 * static only); provisioning writes through immediately anyway.
 */
export async function loadRegistryFromDb(): Promise<number> {
  try {
    const { db } = await import("../config/drizzle.js");
    const { shopRegistry } = await import("../db/schema.js");
    const rows = await db.select().from(shopRegistry);
    const base = legacyShop();
    let n = 0;
    for (const r of rows) {
      registerShopRuntime(
        toShopConfig(
          {
            id: r.id,
            channelSlug: r.channelSlug,
            domains: (r.domains as string[]) || [],
            mode: (r.mode === "catalog" ? "catalog" : "full") as ShopMode,
            brand: (r.brand as Record<string, unknown>) || {},
          } as RawShop,
          0,
          base,
        ),
      );
      n += 1;
    }
    return n;
  } catch {
    return 0;
  }
}

/**
 * HARD ISOLATION: resolve the Saleor node for a shop, fail-closed.
 *
 * A non-default shop WITHOUT an explicitly provisioned engine must NEVER
 * silently share the default shop's engine (that would serve shop A's
 * products to shop B — channels are an in-app feature, not isolation).
 * Instead this throws ShopNotProvisionedError, telling ops exactly what
 * to provision (POST /api/admin/saleor/nodes). The default shop always
 * resolves (legacy single-shop boot).
 */
export class ShopNotProvisionedError extends Error {
  readonly shopId: string;
  constructor(shopId: string, missing: string) {
    super(
      `Shop '${shopId}' has no dedicated Saleor ${missing}. ` +
        `Provision it first: POST /api/admin/saleor/nodes { shopId: '${shopId}' }. ` +
        `Refusing to share the default engine (cross-shop leak).`,
    );
    this.name = "ShopNotProvisionedError";
    this.shopId = shopId;
  }
}

export interface ShopNode {
  shopId: string;
  engineUrl: string;
  dbName: string;
}

/**
 * Runtime node overlay (mini-K8s registry). The Saleor supervisor registers
 * a provider that maps shopId → live worker (engine URL + database) for
 * shops provisioned AFTER boot — SHOPS_JSON is static and cannot cover
 * them. Null = no runtime nodes (pure static mode). Injectable for tests.
 */
export interface NodeOverride {
  engineUrl: string;
  dbName: string;
}

let nodeProvider: ((shopId: string) => NodeOverride | undefined) | null = null;

export function setNodeProvider(
  fn: ((shopId: string) => NodeOverride | undefined) | null,
): void {
  nodeProvider = fn;
}

export function getNodeOverride(shopId: string): NodeOverride | undefined {
  if (!nodeProvider) return undefined;
  try {
    return nodeProvider((shopId || "").trim());
  } catch {
    return undefined;
  }
}

export function requireShopNode(shopId: string): ShopNode {
  const id = (shopId || "").trim();
  // Live supervisor nodes win over static config (provisioned after boot).
  const override = getNodeOverride(id);
  if (override) {
    return { shopId: id, engineUrl: override.engineUrl, dbName: override.dbName };
  }
  // Catalog/showcase shops (page-builder only) need NO Saleor worker at
  // all — zero RAM, zero DB. Forcing them through worker provisioning
  // would waste the exact capacity this architecture is saving.
  const maybeCatalog = findById(id);
  if (maybeCatalog && maybeCatalog.mode === "catalog") {
    return { shopId: id, engineUrl: "", dbName: "" };
  }
  const shop = id ? findById(id) : defaultShop();
  if (!shop) {
    throw new ShopNotProvisionedError(id, "engine (engineUrl)");
  }
  if (shop.id === defaultShop().id || shop.hasOwnEngine) {
    return {
      shopId: shop.id,
      engineUrl: shop.engineUrl,
      dbName: shop.saleorDb.database,
    };
  }
  throw new ShopNotProvisionedError(shop.id, "engine (engineUrl)");
}

export function requireShopSaleorDb(shopId: string): ShopSaleorDb {
  const id = (shopId || "").trim();
  const override = getNodeOverride(id);
  const shop = id ? findById(id) : defaultShop();
  if (!shop) {
    if (override) {
      return { ...defaultShop().saleorDb, database: override.dbName };
    }
    throw new ShopNotProvisionedError(id, "database (saleorDb)");
  }
  const base =
    shop.id === defaultShop().id || shop.hasOwnSaleorDb
      ? shop.saleorDb
      : null;
  if (!base && !override) {
    throw new ShopNotProvisionedError(shop.id, "database (saleorDb)");
  }
  return { ...(base ?? defaultShop().saleorDb), ...(override ? { database: override.dbName } : {}) };
}

/**
 * Phase-1 multi-tenancy: is this host a KNOWN address?
 *
 * Known = explicit shop/channel match, a registered shop domain, a platform
 * address (panel/API/CMS apexes), or a local/dev address. Anything else
 * (e.g. a typo'd `<slug>.artemify.cloud` or an unregistered custom domain)
 * resolves to the default shop for backward compatibility BUT is flagged
 * unknown so the edge can render a "store not found" page instead of
 * silently serving the wrong shop.
 */
function platformHostSet(): Set<string> {
  const base = (process.env.DOMAIN_NAME || "").trim().toLowerCase();
  const extra = (process.env.PLATFORM_HOSTS || "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const hosts = new Set<string>(extra);
  if (base) {
    for (const sub of ["", "www.", "admin.", "api.", "artemis.", "auth.", "traefik.", "api-saleor."]) {
      hosts.add(`${sub}${base}`);
    }
  }
  return hosts;
}

function isLocalHost(host: string): boolean {
  const h = host.trim().toLowerCase();
  return (
    h === "localhost" ||
    h === "::1" ||
    h.startsWith("localhost:") ||
    h.startsWith("127.") ||
    h.startsWith("10.") ||
    h.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".localhost")
  );
}

/** Hub auto-subdomain space (wildcard DNS): <slug>.<base>. */
export function hubBaseDomain(): string {
  return (process.env.HUB_BASE_DOMAIN || "artemify.cloud").trim().toLowerCase();
}

/** Extract a registered shop id from an auto-subdomain host, if any. */
export function shopIdFromSubdomain(host: string | undefined): string | null {
  if (!host) return null;
  const h = host.trim().toLowerCase().split(":")[0]!;
  const base = hubBaseDomain();
  const m = h.match(/^([a-z0-9-]{3,40})\.([^/]+)$/);
  if (!m || m[2] !== base) return null;
  const slug = m[1]!;
  return findById(slug) ? slug : null;
}

export function isKnownShopHost(hint: ShopHint = {}): boolean {
  if (hint.shopId && findById(hint.shopId.trim())) return true;
  if (hint.channelSlug) {
    const c = hint.channelSlug.trim();
    if (BY_CHANNEL.has(c)) return true;
    if (allShops().some((s) => s.channelSlug === c)) return true;
  }
  if (hint.host) {
    const host = hint.host.trim().toLowerCase().split(":")[0]!;
    if (allShops().some((sh) => sh.domains.some((d) => d.toLowerCase() === host))) {
      return true;
    }
    if (shopIdFromSubdomain(host)) return true;
    if (platformHostSet().has(host)) return true;
    if (isLocalHost(host)) return true;
  }
  return false;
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
    const s = findById(hint.shopId.trim());
    if (s) return s;
  }
  if (hint.channelSlug) {
    const c = hint.channelSlug.trim();
    const s = BY_CHANNEL.get(c) ?? allShops().find((sh) => sh.channelSlug === c);
    if (s) return s;
  }
  if (hint.host) {
    const host = hint.host.trim().toLowerCase().split(':')[0];
    const s = allShops().find((sh) => sh.domains.some((d) => d.toLowerCase() === host));
    if (s) return s;
    // Auto-subdomain convention: <slug>.<hub-base> → registered shop.
    // Unregistered slugs stay unknown (store-not-found), never default-silent.
    const slug = shopIdFromSubdomain(host);
    if (slug) {
      const reg = findById(slug);
      if (reg) return reg;
    }
  }
  return defaultShop();
}
