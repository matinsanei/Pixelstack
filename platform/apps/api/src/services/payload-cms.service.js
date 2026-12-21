// CMS read/write layer for ar-cms (Strapi-compatible Rust CMS engine).
// Replaces the retired Payload CMS endpoints (/api/users/login, /api/tenants)
// while preserving the existing exported helper signatures for callers.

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

const CMS_BASE_URL = process.env.CMS_API_URL || process.env.PAYLOAD_CMS_URL || 'http://ar-cms:8088';
const SERVICE_EMAIL = process.env.CMS_SEED_ADMIN_EMAIL || process.env.PAYLOAD_SERVICE_EMAIL || '';
const SERVICE_PASSWORD = process.env.CMS_SEED_ADMIN_PASSWORD || process.env.PAYLOAD_SERVICE_PASSWORD || '';
const STATIC_API_TOKEN = process.env.CMS_API_TOKEN || '';

const ALLOWED_COLLECTIONS = new Set(['pages', 'product-pages', 'category-pages']);

const cmsClient = axios.create({
    baseURL: CMS_BASE_URL,
    timeout: 10000,
});

let cachedToken = null;
let tokenExpiresAt = 0;

async function serviceLogin() {
    if (STATIC_API_TOKEN) return STATIC_API_TOKEN;
    if (!SERVICE_EMAIL || !SERVICE_PASSWORD) return null;
    const res = await cmsClient.post('/admin/login', {
        email: SERVICE_EMAIL,
        password: SERVICE_PASSWORD,
    });
    const token = res.data?.data?.token || res.data?.token;
    if (!token) throw new Error('ar-cms admin login returned no token');
    cachedToken = token;
    tokenExpiresAt = Date.now() + 1000 * 60 * 30;
    return token;
}

async function serviceToken() {
    if (STATIC_API_TOKEN) return STATIC_API_TOKEN;
    if (cachedToken && Date.now() < tokenExpiresAt - 60 * 1000) return cachedToken;
    return serviceLogin();
}

export async function resolveTenantId(shopId) {
    return String(shopId || 'default');
}

export async function currentTenantId() {
    const shopId = RequestContextStore.get().shopId || 'default';
    return resolveTenantId(shopId);
}

async function cmsGet(path, params = {}) {
    const doGet = async (token) =>
        cmsClient.get(path, {
            params,
            headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        });

    let token = null;
    try {
        token = await serviceToken();
    } catch (err) {
        logger.warn('ar-cms service login failed; attempting public read', { error: err?.message });
    }

    try {
        return await doGet(token);
    } catch (err) {
        if (err?.response?.status === 401 && SERVICE_EMAIL && SERVICE_PASSWORD && !STATIC_API_TOKEN) {
            cachedToken = null;
            const fresh = await serviceLogin();
            return await doGet(fresh);
        }
        if (err?.response?.status === 404) {
            return { data: { data: [], docs: [] } };
        }
        throw err;
    }
}

function extractDocs(res) {
    const body = res?.data;
    if (Array.isArray(body?.data)) return body.data;
    if (Array.isArray(body?.docs)) return body.docs;
    if (body?.data && typeof body.data === 'object') return [body.data];
    return [];
}

async function enrichCmsBlocks(rawBlocks) {
    if (!Array.isArray(rawBlocks) || rawBlocks.length === 0) return [];
    const strapiLayout = rawBlocks[0]?.__component ? rawBlocks : toStrapiLayout(rawBlocks);
    const productIds = collectProductIds(strapiLayout);
    const productsMap = await fetchProductsFromSaleor(
        productIds,
        CHANNEL || 'default-channel',
    );
    return enrichLayout(strapiLayout, productsMap);
}

export async function fetchPayloadPublishedLayout(collection, slug, _tenantId) {
    if (!ALLOWED_COLLECTIONS.has(collection)) {
        throw new Error(`Unsupported layout collection: ${collection}`);
    }
    const response = await cmsGet(`/api/${collection}`, {
        'filters[slug][$eq]': slug,
        populate: '*',
        'pagination[pageSize]': 1,
    });
    const doc = extractDocs(response)[0];
    const blocks = doc?.blocks || doc?.layout || [];
    if (!blocks.length) return [];
    return enrichCmsBlocks(blocks);
}

export async function fetchPayloadDraftLayout(collection, slug, _tenantId, expectedDocumentId = null) {
    if (!ALLOWED_COLLECTIONS.has(collection)) {
        throw new Error(`Unsupported preview collection: ${collection}`);
    }
    const response = await cmsGet(`/api/${collection}`, {
        'filters[slug][$eq]': slug,
        status: 'draft',
        publicationState: 'preview',
        preview: 'true',
        populate: '*',
        'pagination[pageSize]': 1,
        _ts: Date.now(),
    });
    const doc = extractDocs(response)[0];
    if (!doc) {
        logger.warn('No draft layout found in ar-cms', { collection, slug });
        return [];
    }
    if (expectedDocumentId && String(doc.documentId || doc.id) !== String(expectedDocumentId)) {
        logger.warn('Draft preview documentId mismatch', { collection, slug });
        return null;
    }
    const blocks = doc?.blocks || doc?.layout || [];
    if (!blocks.length) {
        logger.warn('No draft layout found in ar-cms', { collection, slug });
        return [];
    }
    return enrichCmsBlocks(blocks);
}

export async function fetchPayloadBadge(cardSlug, _tenantId) {
    const response = await cmsGet('/api/animated-badges', {
        'filters[card_slug][$eq]': cardSlug,
        populate: '*',
        'pagination[pageSize]': 1,
    });
    const doc = extractDocs(response)[0];
    if (!doc) return null;
    return {
        titleh1: doc.titleh1 || '',
        titleh2: doc.titleh2 || '',
        titleh3: doc.titleh3 || '',
        lottie_file: doc.lottie_file?.url ? { url: doc.lottie_file.url } : undefined,
    };
}

export async function fetchPayloadBadgesMap(_tenantId) {
    const response = await cmsGet('/api/animated-badges', {
        populate: '*',
        'pagination[pageSize]': 100,
    });
    const map = {};
    for (const doc of extractDocs(response)) {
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

export async function listPayloadPageSlugs(_tenantId) {
    const response = await cmsGet('/api/pages', {
        'pagination[pageSize]': 200,
        sort: 'updatedAt:desc',
    });
    return extractDocs(response)
        .map((d) => ({ slug: d?.slug, updatedAt: d?.updatedAt || null }))
        .filter((p) => p.slug);
}

export async function fetchPayloadPageMeta(slug, _tenantId) {
    const response = await cmsGet('/api/pages', {
        'filters[slug][$eq]': slug,
        'pagination[pageSize]': 1,
    });
    const page = extractDocs(response)[0];
    if (!page) return null;
    return { title: page.title || slug, slug: page.slug || slug };
}

export function toStorefrontPost(doc) {
    if (!doc) return null;
    const { layout, blocks, ...rest } = doc;
    const raw = blocks || layout || [];
    return {
        ...normalizePayloadMedia(rest),
        layout: raw[0]?.__component ? raw : toStrapiLayout(raw),
    };
}

export async function fetchPayloadInfoDoc(slug, _tenantId) {
    const response = await cmsGet('/api/information-pages', {
        'filters[slug][$eq]': slug,
        populate: '*',
        'pagination[pageSize]': 1,
    });
    const doc = extractDocs(response)[0];
    if (!doc) return null;
    return normalizePayloadMedia(doc);
}

export async function fetchPayloadPost(slug, _tenantId, { draft = false } = {}) {
    const response = await cmsGet('/api/articles', {
        'filters[slug][$eq]': slug,
        ...(draft ? { publicationState: 'preview' } : {}),
        populate: '*',
        'pagination[pageSize]': 1,
    });
    return toStorefrontPost(extractDocs(response)[0]);
}

export async function listPayloadPosts(_tenantId, { limit = 20, page = 1 } = {}) {
    const response = await cmsGet('/api/articles', {
        populate: '*',
        'pagination[pageSize]': limit,
        'pagination[page]': page,
        sort: 'publishedAt:desc',
    });
    const pagination = response.data?.meta?.pagination || {};
    return {
        posts: extractDocs(response).map(toStorefrontPost),
        totalDocs: pagination.total || response.data?.totalDocs || 0,
        totalPages: pagination.pageCount || response.data?.totalPages || 0,
    };
}

export async function listPayloadCategories(_tenantId) {
    const response = await cmsGet('/api/categories', {
        populate: '*',
        'pagination[pageSize]': 200,
    });
    return extractDocs(response).map((c) => normalizePayloadMedia(c));
}

export async function fetchPayloadCategoryPage(slug, tenantId) {
    const doc = await fetchPayloadCategoryPageDoc(slug, tenantId);
    const blocks = doc?.blocks || doc?.layout || [];
    if (!blocks.length) return [];
    return enrichCmsBlocks(blocks);
}

export async function fetchPayloadCategoryPageDoc(slug, _tenantId) {
    const response = await cmsGet('/api/category-pages', {
        'filters[slug][$eq]': slug,
        populate: '*',
        'pagination[pageSize]': 1,
    });
    const doc = extractDocs(response)[0];
    if (!doc) return null;
    const { layout, blocks, ...rest } = doc;
    const out = normalizePayloadMedia(rest);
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

export async function fetchPayloadCategoryOverview() {
    const response = await cmsGet('/api/category-overview', {
        populate: '*',
        'pagination[pageSize]': 1,
    });
    return extractDocs(response)[0] || null;
}

async function cmsWrite(method, path, data, params) {
    const token = await serviceToken();
    if (!token) {
        throw new Error('CMS_SEED_ADMIN_EMAIL/PASSWORD not configured — ar-cms write unavailable');
    }
    const doCall = (t) =>
        cmsClient.request({
            method,
            url: path,
            data,
            params,
            timeout: 15000,
            headers: { Authorization: `Bearer ${t}` },
        }).then((r) => r.data);

    try {
        return await doCall(token);
    } catch (err) {
        if (err?.response?.status === 401 && SERVICE_EMAIL && SERVICE_PASSWORD && !STATIC_API_TOKEN) {
            cachedToken = null;
            return await doCall(await serviceLogin());
        }
        const detail = err?.response?.data?.error?.message || err?.message || 'ar-cms write failed';
        throw new Error(`ar-cms ${method.toUpperCase()} ${path}: ${detail}`);
    }
}

export async function ensurePayloadPage(_tenantId, { slug, title, layout }, { overwrite = false } = {}) {
    const existing = await cmsGet('/api/pages', {
        'filters[slug][$eq]': slug,
        'pagination[pageSize]': 1,
    });
    const found = extractDocs(existing)[0];
    const blocks = Array.isArray(layout) && layout[0]?.__component ? layout : toStrapiLayout(layout || []);
    if (found && !overwrite) return { id: found.id, created: false };
    if (found && overwrite) {
        const entryId = found.documentId || found.id;
        const updated = await cmsWrite('put', `/api/pages/${entryId}`, {
            data: { title, blocks },
        });
        return { id: updated?.data?.id || found.id, created: false, overwritten: true };
    }
    const created = await cmsWrite('post', '/api/pages', {
        data: { title, slug, blocks },
    });
    return { id: created?.data?.id, created: true };
}

export async function forgetTenantId(shopId) {
    try {
        await sharedRedisClient.del(`cms:tenant:${String(shopId || 'default')}`);
    } catch { /* best effort */ }
}

export async function patchPayloadTenant(_tenantId, _patch) {
    // ar-cms is single-tenant / collection-based; no /api/tenants endpoint exists.
    return { ok: true };
}

export function payloadPreviewHash(tenantId, slug) {
    return crypto.createHash('sha256').update(`${tenantId}:${slug}`).digest('hex').slice(0, 16);
}
