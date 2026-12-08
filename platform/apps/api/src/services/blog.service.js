// Blog service — Payload CMS (tenant-scoped), enriched + cached.
//
// Reads posts from the shop's Payload tenant via the service account.
// No per-shop tokens. Drafts are preview-only (signed preview token,
// tenant bound by signature).

import sanitizeHtml from 'sanitize-html';
import { logger } from '../utils/logger.js';
import { mediaBaseUrl } from '../config/shop-settings.js';
import { payloadCircuitBreaker } from './circuit-breaker.service.js';
import { redisClient as sharedRedisClient } from './cache.service.js';
import { RequestContextStore } from '../core/request-context.js';
import {
  currentTenantId,
  fetchPayloadPost,
  listPayloadPosts,
} from './payload-cms.service.js';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const mediaBase = () => mediaBaseUrl();

const SANITIZE_OPTIONS = {
  allowedTags: sanitizeHtml.defaults.allowedTags.concat(['img', 'style']),
  allowVulnerableTags: true,
  allowedAttributes: {
    ...sanitizeHtml.defaults.allowedAttributes,
    img: ['src', 'alt', 'width', 'height', 'class', 'style', 'id', 'align'],
    div: ['class', 'style', 'id', 'align'],
    span: ['class', 'style', 'id'],
    p: ['class', 'style', 'id', 'align'],
    h1: ['class', 'style', 'id', 'align'],
    h2: ['class', 'style', 'id', 'align'],
    h3: ['class', 'style', 'id', 'align'],
    h4: ['class', 'style', 'id', 'align'],
    h5: ['class', 'style', 'id', 'align'],
    h6: ['class', 'style', 'id', 'align'],
    a: ['href', 'class', 'style', 'target', 'rel'],
    code: ['class'],
    pre: ['class', 'style'],
    table: ['class', 'style', 'width', 'border'],
    td: ['class', 'style', 'colspan', 'rowspan'],
    th: ['class', 'style', 'colspan', 'rowspan'],
  },
  allowedStyles: {
    '*': {
      color: [/.*/],
      'background-color': [/.*/],
      'text-align': [/.*/],
      'font-size': [/.*/],
      'font-weight': [/.*/],
      'font-family': [/.*/],
      'line-height': [/.*/],
      width: [/.*/],
      height: [/.*/],
      margin: [/.*/],
      padding: [/.*/],
      border: [/.*/],
    },
  },
  allowedSchemes: ['http', 'https', 'data'],
  allowedSchemesByTag: {
    img: ['http', 'https', 'data'],
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const absolutizeUrl = (url) => {
  if (!url) return url;
  return url.startsWith('/') ? `${mediaBase()}${url}` : url;
};

const absolutizeMedia = (media) => {
  if (!media) return media;
  media.url = absolutizeUrl(media.url);
  if (media.formats) {
    Object.keys(media.formats).forEach((key) => {
      if (media.formats[key]?.url) {
        media.formats[key].url = absolutizeUrl(media.formats[key].url);
      }
    });
  }
  return media;
};

/**
 * Enrich a Payload post doc:
 *  1. Flatten coverImage (array of {image} → single media object).
 *  2. Absolutize media URLs.
 *  3. Sanitize HTML content when it is a string (XSS strip).
 * Payload richText (Lexical JSON) passes through — the storefront renders it.
 */
const enrichPost = (rawPost) => {
  if (!rawPost) return null;
  const post = { ...rawPost };

  const cover = Array.isArray(post.coverImage) ? post.coverImage[0] : post.coverImage;
  post.coverImage = absolutizeMedia(cover?.image || cover || null);

  if (typeof post.content === 'string') {
    const withAbsoluteImages = post.content.replace(
      /(<img[^>]+src=["'])(\/[^"']+)(["'][^>]*>)/gi,
      (match, p1, p2, p3) => `${p1}${mediaBase()}${p2}${p3}`
    );
    post.content = sanitizeHtml(withAbsoluteImages, SANITIZE_OPTIONS);
  }

  return post;
};

const shopPrefix = () => RequestContextStore.get().shopId || 'default';

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Return all blog posts for the current shop, enriched and cached.
 */
export async function fetchBlogPosts() {
  const cacheKey = `blog:${shopPrefix()}:all-posts:enriched`;
  try {
    const cached = await sharedRedisClient.get(cacheKey);
    if (cached) {
      logger.info('[BLOG_SERVICE] Cache HIT for all posts.');
      return JSON.parse(cached);
    }
  } catch { /* miss is fine */ }

  const tenantId = await currentTenantId();
  const { posts } = await payloadCircuitBreaker.execute(() =>
    listPayloadPosts(tenantId, { limit: 50 }),
  );
  const enrichedPosts = posts.map(enrichPost).filter(Boolean);

  try {
    await sharedRedisClient.setex(cacheKey, 3600, JSON.stringify(enrichedPosts));
  } catch { /* best effort */ }
  return enrichedPosts;
}

/**
 * Return a single post by slug for the current shop, enriched and cached.
 */
export async function fetchPostBySlug(slug) {
  const cacheKey = `blog:${shopPrefix()}:post:${slug}:enriched`;
  try {
    const cached = await sharedRedisClient.get(cacheKey);
    if (cached) {
      logger.info(`[BLOG_SERVICE] Cache HIT for slug: ${slug}`);
      return JSON.parse(cached);
    }
  } catch { /* miss is fine */ }

  const tenantId = await currentTenantId();
  const rawPost = await payloadCircuitBreaker.execute(() =>
    fetchPayloadPost(slug, tenantId),
  );

  if (!rawPost) {
    logger.warn(`[BLOG_SERVICE] Post with slug "${slug}" not found.`);
    return null;
  }

  const enriched = enrichPost(rawPost);
  try {
    await sharedRedisClient.setex(cacheKey, 3600, JSON.stringify(enriched));
  } catch { /* best effort */ }
  return enriched;
}

/**
 * Fetches a DRAFT blog post by slug, bypassing cache.
 * Preview only — tenantId comes from the VERIFIED preview signature.
 */
export async function fetchDraftPostBySlug(slug, tenantId) {
  if (!tenantId) throw new Error('fetchDraftPostBySlug: tenantId required (signed preview only)');
  const rawPost = await payloadCircuitBreaker.execute(() =>
    fetchPayloadPost(slug, tenantId, { draft: true }),
  );
  if (!rawPost) return null;
  return enrichPost(rawPost);
}
