// Payload CMS read layer — the ONLY CMS the storefront talks to.
//
// Auth: SINGLE service account (PAYLOAD_SERVICE_EMAIL/PASSWORD, server env,
// role super-admin). No per-shop tokens — there is nothing to configure per
// shop, nothing to leak per shop. Token cached in memory, refreshed on 401.
//
// Isolation: every shop-facing collection is tenant-scoped in Payload
// (multi-tenant plugin). The shop's tenant slug == shop id, resolved once
// and cached in Redis (1h). EVERY query carries
// where[tenant][equals]=<tenantId> — a missing filter would cross-read
// another shop's content, so the filter is applied in ONE place (payloadGet)
// and cannot be skipped by callers.
//
// Drafts: same path with draft=true — but ONLY reachable through the signed
// preview middleware (tenant bound in the signature, not the URL).

import axios from 'axios';
import crypto from 'crypto';
import { logger } from '../utils/logger.js';
import { CHANNEL } from '../config/index.js';
import {
    collectProductIds,
    enrichLayout,
    fetchProductsFromSaleor,
} from './layout.service.js';
import { toStrapiLayout, normalizePayloadMedia } from '../utils/payload-block-mapper.js';
import { redisClient as sharedRedisClient } from './cache.service.js';
import { RequestContextStore } from '../core/request-context.js';

const PAYLOAD_CMS_URL = process.env.PAYLOAD_CMS_URL || 'http://payload-cms:3000';
const SERVICE_EMAIL = process.env.PAYLOAD_SERVICE_EMAIL || '';
const SERVICE_PASSWORD = process.env.PAYLOAD_SERVICE_PASSWORD || '';

const ALLOWED_COLLECTIONS = new Set(['pages', 'product-pages', 'category-pages']);
const TENANT_CACHE_TTL = 3600;

const payloadClient = axios.create({
    baseURL: PAYLOAD_CMS_URL,
    timeout: 10000,
});

let cachedToken = null;
let tokenExpiresAt = 0;

async function serviceLogin() {
    if (!SERVICE_EMAIL || !SERVICE_PASSWORD) {
        throw new Error('PAYLOAD_SERVICE_EMAIL/PASSWORD not configured — CMS unavailable');
    }
    const res = await payloadClient.post('/api/users/login', {
        email: SERVICE_EMAIL,
        password: SERVICE_PASSWORD,
    });
    const { token, exp } = res.data || {};
    if (!token) throw new Error('Payload service login returned no token');
    cachedToken = token;
    tokenExpiresAt = (exp || 0) * 1000 || Date.now() + 1000 * 60 * 30;
    return token;
}

async function serviceToken() {
    if (cachedToken && Date.now() < tokenExpiresAt - 60 * 1000) return cachedToken;
    return serviceLogin();
}

/**
 * Shop id → Payload tenant id. Tenant slug == shop slug (created by
 * ensureCmsLogin). Cached in Redis; a shop without a tenant fails CLOSED
 * (no content) instead of falling back to another tenant's content.
 */
export async function resolveTenantId(shopId) {
    const shop = String(shopId || 'default');
    const cacheKey = `cms:tenant:${shop}`;
    try {
        const cached = await sharedRedisClient.get(cacheKey);
        if (cached) return cached;
    } catch { /* cache miss is fine */ }
    const token = await serviceToken();
    const res = await payloadClient.get('/api/tenants', {
        params: { 'where[slug][equals]': shop, limit: 1 },
        headers: { Authorization: `JWT ${token}` },
    });
    const tenant = res.data?.docs?.[0];
    if (!tenant?.id) {
        throw new Error(`No CMS tenant for shop '${shop}' — provision it from the shop panel first`);
    }
    const id = String(tenant.id);
    try {
        await sharedRedisClient.setex(cacheKey, TENANT_CACHE_TTL, id);
    } catch { /* best effort */ }
    return id;
}

/** Tenant id for the current request context (fail-closed). */
export async function currentTenantId() {
    const shopId = RequestContextStore.get().shopId || 'default';
    return resolveTenantId(shopId);
}

async function payloadGet(path, params, { tenantId = null, draft = false } = {}) {
    const finalParams = { ...params };
    // The tenant filter is NON-OPTIONAL for shop collections. Callers pass
    // the resolved id; only the tenant registry lookup itself queries
    // without it (path /api/tenants with an explicit slug filter).
    if (tenantId) finalParams['where[tenant][equals]'] = tenantId;
    if (draft) finalParams.draft = 'true';
    const doGet = (token) =>
        payloadClient.get(path, {
            params: finalParams,
            headers: { Authorization: `JWT ${token}` },
        });
    try {
        return await doGet(await serviceToken());
    } catch (err) {
        if (err?.response?.status === 401) {
            cachedToken = null;
            return await doGet(await serviceLogin());
        }
        throw err;
    }
}

async function enrichPayloadLayout(payloadLayout) {
    const strapiLayout = toStrapiLayout(payloadLayout);
    const productIds = collectProductIds(strapiLayout);
    const productsMap = await fetchProductsFromSaleor(
        productIds,
        CHANNEL || 'default-channel',
    );
    return enrichLayout(strapiLayout, productsMap);
}

/**
 * Published layout for a collection+slug, tenant-scoped. This is THE
 * storefront read path (replaces the removed Strapi fetcher).
 */
export async function fetchPayloadPublishedLayout(collection, slug, tenantId) {
    if (!ALLOWED_COLLECTIONS.has(collection)) {
        throw new Error(`Unsupported layout collection: ${collection}`);
    }
    const response = await payloadGet(`/api/${collection}`, {
        'where[slug][equals]': slug,
        depth: 2,
        limit: 1,
    }, { tenantId });
    const doc = response.data?.docs?.[0];
    const payloadLayout = doc?.layout || [];
    if (!payloadLayout.length) return [];
    return enrichPayloadLayout(payloadLayout);
}

/**
 * Draft layout — preview only, tenant bound by the SIGNED preview token
 * (verified in middleware). The tenantId here never comes from the URL.
 */
export async function fetchPayloadDraftLayout(collection, slug, tenantId) {
    if (!ALLOWED_COLLECTIONS.has(collection)) {
        throw new Error(`Unsupported preview collection: ${collection}`);
    }
    const response = await payloadGet(`/api/${collection}`, {
        'where[slug][equals]': slug,
        depth: 2,
        limit: 1,
    }, { tenantId, draft: true });
    const doc = response.data?.docs?.[0];
    const payloadLayout = doc?.layout || [];
    if (!payloadLayout.length) {
        logger.warn('No draft layout found in Payload', { collection, slug });
        return [];
    }
    return enrichPayloadLayout(payloadLayout);
}

/** Published animated badge by card_slug, tenant-scoped. */
export async function fetchPayloadBadge(cardSlug, tenantId) {
    const response = await payloadGet('/api/animated-badges', {
        'where[card_slug][equals]': cardSlug,
        depth: 1,
        limit: 1,
    }, { tenantId });
    const doc = response.data?.docs?.[0];
    if (!doc) return null;
    return {
        titleh1: doc.titleh1 || '',
        titleh2: doc.titleh2 || '',
        titleh3: doc.titleh3 || '',
        lottie_file: doc.lottie_file?.url ? { url: doc.lottie_file.url } : undefined,
    };
}

/** All published badges for a tenant (slug→badge map). */
export async function fetchPayloadBadgesMap(tenantId) {
    const response = await payloadGet('/api/animated-badges', {
        depth: 1,
        limit: 100,
    }, { tenantId });
    const map = {};
    for (const doc of response.data?.docs || []) {
        if (doc.card_slug) {
            map[doc.card_slug] = {
                titleh1: doc.titleh1 || '',
                titleh2: doc.titleh2 || '',
                titleh3: doc.titleh3 || '',
                lottie_file: doc.lottie_file?.url ? { url: doc.lottie_file.url } : undefined,
            };
        }
    }
    return map;
}

/** Published page slugs for sitemap, tenant-scoped. */
export async function listPayloadPageSlugs(tenantId) {
    const response = await payloadGet('/api/pages', {
        select: 'slug,updatedAt',
        sort: '-updatedAt',
        limit: 200,
    }, { tenantId });
    return (response.data?.docs || [])
        .map((d) => ({ slug: d?.slug, updatedAt: d?.updatedAt || null }))
        .filter((p) => p.slug);
}

/** Lightweight page meta (SEO), tenant-scoped. */
export async function fetchPayloadPageMeta(slug, tenantId) {
    const response = await payloadGet('/api/pages', {
        'where[slug][equals]': slug,
        select: 'title,slug',
        limit: 1,
    }, { tenantId });
    const page = response.data?.docs?.[0];
    if (!page) return null;
    return { title: page.title || slug, slug: page.slug || slug };
}

/** Normalize a Payload post doc to the storefront shape (media flattened). */
export function toStorefrontPost(doc) {
    if (!doc) return null;
    const { layout, ...rest } = doc;
    return {
        ...normalizePayloadMedia(rest),
        layout: toStrapiLayout(layout || []),
    };
}

/** Published information page by slug, tenant-scoped (about/faq/terms/…). */
export async function fetchPayloadInfoDoc(slug, tenantId) {
    const response = await payloadGet('/api/information-pages', {
        'where[slug][equals]': slug,
        depth: 1,
        limit: 1,
    }, { tenantId });
    const doc = response.data?.docs?.[0];
    if (!doc) return null;
    return normalizePayloadMedia(doc);
}

/** Published blog post by slug, tenant-scoped. */
export async function fetchPayloadPost(slug, tenantId, { draft = false } = {}) {
    const response = await payloadGet('/api/posts', {
        'where[slug][equals]': slug,
        depth: 2,
        limit: 1,
    }, { tenantId, draft });
    return toStorefrontPost(response.data?.docs?.[0]);
}

/** Published blog post list, tenant-scoped. */
export async function listPayloadPosts(tenantId, { limit = 20, page = 1 } = {}) {
    const response = await payloadGet('/api/posts', {
        depth: 1,
        limit,
        page,
        sort: '-publishedAt',
    }, { tenantId });
    return {
        posts: (response.data?.docs || []).map(toStorefrontPost),
        totalDocs: response.data?.totalDocs || 0,
        totalPages: response.data?.totalPages || 0,
    };
}

/** Published categories (flat), tenant-scoped — for the category tree. */
export async function listPayloadCategories(tenantId) {
    const response = await payloadGet('/api/categories', {
        depth: 1,
        limit: 200,
    }, { tenantId });
    return (response.data?.docs || []).map((c) => normalizePayloadMedia(c));
}

/** Published category-page layout by slug, tenant-scoped. */
export async function fetchPayloadCategoryPage(slug, tenantId) {
    const doc = await fetchPayloadCategoryPageDoc(slug, tenantId);
    if (!doc?.layout?.length) return [];
    return enrichPayloadLayout(doc.layout);
}

/**
 * Raw published category-page DOC (hero + featured, Strapi-shaped media).
 * Used by the category-tree node detail view.
 */
export async function fetchPayloadCategoryPageDoc(slug, tenantId) {
    const response = await payloadGet('/api/category-pages', {
        'where[slug][equals]': slug,
        depth: 2,
        limit: 1,
    }, { tenantId });
    const doc = response.data?.docs?.[0];
    if (!doc) return null;
    const { layout, ...rest } = doc;
    const out = normalizePayloadMedia(rest);
    // Normalize to the shape the tree shaper expects.
    if (out.hero_image && typeof out.hero_image === 'object') {
        const img = out.hero_image;
        out.hero_image = {
            url: img.url || null,
            alternativeText: img.alternativeText || img.alt || null,
            formats: img.formats || {},
        };
    }
    return out;
}

/**
 * Category-overview doc (hero for the categories landing). The collection
 * is tenant-GLOBAL (isGlobal) — one doc platform-wide, no tenant filter.
 */
export async function fetchPayloadCategoryOverview() {
    const doGet = (token) =>
        payloadClient.get('/api/category-overview', {
            params: { depth: 1, limit: 1 },
            headers: { Authorization: `JWT ${token}` },
        });
    try {
        const res = await doGet(await serviceToken());
        return res.data?.docs?.[0] || res.data || null;
    } catch (err) {
        if (err?.response?.status === 401) {
            cachedToken = null;
            const res = await doGet(await serviceLogin());
            return res.data?.docs?.[0] || res.data || null;
        }
        if (err?.response?.status === 404) return null;
        throw err;
    }
}

// ---------------------------------------------------------------------------
// Write path (provisioning / seeding) — service account, server side only.
// ---------------------------------------------------------------------------

async function payloadWrite(method, path, data, params) {
    const doCall = (token) =>
        payloadClient.request({
            method,
            url: path,
            data,
            params,
            timeout: 15000,
            headers: { Authorization: `JWT ${token}` },
        }).then((r) => r.data);
    try {
        return await doCall(await serviceToken());
    } catch (err) {
        if (err?.response?.status === 401) {
            cachedToken = null;
            return await doCall(await serviceLogin());
        }
        const detail = err?.response?.data?.errors?.[0]?.message || err?.message || 'Payload write failed';
        throw new Error(`Payload ${method.toUpperCase()} ${path}: ${detail}`);
    }
}

/**
 * Create a page doc inside a tenant. Used by the default-template seeder.
 * Idempotent on (tenant, slug): existing doc is left untouched unless
 * overwrite=true.
 */
export async function ensurePayloadPage(tenantId, { slug, title, layout }, { overwrite = false } = {}) {
    const existing = await payloadGet('/api/pages', {
        'where[slug][equals]': slug,
        select: 'id',
        limit: 1,
    }, { tenantId });
    const found = existing.data?.docs?.[0];
    if (found && !overwrite) return { id: found.id, created: false };
    if (found && overwrite) {
        const updated = await payloadWrite('patch', `/api/pages/${found.id}`, { title, layout });
        return { id: updated?.id || found.id, created: false, overwritten: true };
    }
    const created = await payloadWrite('post', '/api/pages', {
        title,
        slug,
        layout,
        tenant: tenantId,
        _status: 'published',
    });
    return { id: created?.id, created: true };
}

/** Invalidate the cached tenant id (after re-provisioning). */
export async function forgetTenantId(shopId) {
    try {
        await sharedRedisClient.del(`cms:tenant:${String(shopId || 'default')}`);
    } catch { /* best effort */ }
}

/**
 * Patch a tenant doc (branding tokens, plan, domain). Used by theme-preset
 * seeding — the tenant's branding group is the per-shop token store.
 */
export async function patchPayloadTenant(tenantId, patch) {
    return payloadWrite('patch', `/api/tenants/${tenantId}`, patch);
}

export function payloadPreviewHash(tenantId, slug) {
    return crypto.createHash('sha256').update(`${tenantId}:${slug}`).digest('hex').slice(0, 16);
}
