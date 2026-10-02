// Payload CMS draft source for storefront preview.
// Mirrors the Strapi preview flow: fetch DRAFT doc → map blocks to the
// Strapi shape → enrich with Saleor/Artemis via the shared layout pipeline.
// Auth: service-account login (PAYLOAD_SERVICE_EMAIL/PASSWORD), token cached
// in memory and refreshed on 401 — same pattern as the Saleor admin token.

import axios from 'axios';
import { logger } from '../utils/logger.js';
import { CHANNEL } from '../config/index.js';
import {
    collectProductIds,
    enrichLayout,
    fetchProductsFromSaleor,
} from './layout.service.js';
import { toStrapiLayout } from '../utils/payload-block-mapper.js';

const PAYLOAD_CMS_URL = process.env.PAYLOAD_CMS_URL || 'http://payload-cms:3000';
const SERVICE_EMAIL = process.env.PAYLOAD_SERVICE_EMAIL || '';
const SERVICE_PASSWORD = process.env.PAYLOAD_SERVICE_PASSWORD || '';

const ALLOWED_COLLECTIONS = new Set(['pages', 'product-pages', 'category-pages']);

const payloadClient = axios.create({
    baseURL: PAYLOAD_CMS_URL,
    timeout: 10000,
});

let cachedToken = null;
let tokenExpiresAt = 0;

async function serviceLogin() {
    if (!SERVICE_EMAIL || !SERVICE_PASSWORD) {
        throw new Error('PAYLOAD_SERVICE_EMAIL/PASSWORD not configured — preview unavailable');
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

async function payloadGet(path, params) {
    const doGet = (token) =>
        payloadClient.get(path, {
            params,
            headers: { Authorization: `JWT ${token}` },
        });
    try {
        const token = await serviceToken();
        return await doGet(token);
    } catch (err) {
        if (err?.response?.status === 401) {
            cachedToken = null;
            const token = await serviceLogin();
            return await doGet(token);
        }
        throw err;
    }
}

/**
 * Fetches a DRAFT layout from Payload CMS, bypassing all caches.
 * Used exclusively for storefront preview rendering.
 * @returns {Promise<Array<object>>} Strapi-shaped enriched layout (or []).
 */
export async function fetchPayloadDraftLayout(collection, slug) {
    if (!ALLOWED_COLLECTIONS.has(collection)) {
        throw new Error(`Unsupported preview collection: ${collection}`);
    }
    const response = await payloadGet(`/api/${collection}`, {
        'where[slug][equals]': slug,
        draft: 'true',
        depth: 2,
        limit: 1,
    });

    const doc = response.data?.docs?.[0];
    const payloadLayout = doc?.layout || [];
    if (!payloadLayout.length) {
        logger.warn('No draft layout found in Payload', { collection, slug });
        return [];
    }

    const strapiLayout = toStrapiLayout(payloadLayout);
    const productIds = collectProductIds(strapiLayout);
    const productsMap = await fetchProductsFromSaleor(
        productIds,
        CHANNEL || 'default-channel',
    );
    return enrichLayout(strapiLayout, productsMap);
}
