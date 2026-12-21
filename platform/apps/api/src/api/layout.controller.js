// Controller for page layout endpoints

// Note: Ensure `layout.service.js` is available and exported correctly
import { fetchPageLayout, fetchProductLayout, fetchAnimatedBadge, fetchPageMeta, listPageSlugs } from '../services/layout.service.js';
import { fetchPayloadDraftLayout } from '../services/payload-cms.service.js';
import { logger } from '../utils/logger.js';

// Asset-like slugs (sw.js, favicon.ico, manifest.webmanifest…) are browsers
// probing well-known files, not CMS pages. 404 instantly without a CMS
// roundtrip, cache stampede, or ERROR log spam. Real page slugs never carry
// a file extension.
const ASSET_SLUG_RE = /\.[a-z0-9]{1,5}$/i;
function isAssetSlug(slug) {
  return typeof slug === "string" && ASSET_SLUG_RE.test(slug.trim());
}

function logLayoutError(where, slug, error) {
  // CMS host unreachable (not deployed / DNS down) is a deployment state,
  // not an app bug: one warn line, no stack. Real failures keep error+stack.
  if (error?.code === "LAYOUT_SOURCE_UNREACHABLE") {
    logger.warn(`${where} for slug: ${slug} (CMS unreachable, serving fallback)`);
    return;
  }
  logger.error(`${where} for slug: ${slug}`, {
    message: error.message,
    stack: error.stack,
  });
}

export const getPageLayout = async (req, res, next) => {
  try {
    const { slug } = req.params;
    if (isAssetSlug(slug)) {
      return res.status(404).json({ success: false, error: "Not a page." });
    }
    const layout = await fetchPageLayout(slug);
    res.status(200).json(layout);
  } catch (error) {
    logLayoutError("Error in getPageLayout", req.params.slug, error);
    next(error);
  }
};

export const getProductLayout = async (req, res, next) => {
  try {
    const { productSlug } = req.params;
    const layout = await fetchProductLayout(productSlug);
    res.status(200).json(layout);
  } catch (error) {
    logger.error(`Error in getProductLayout for productSlug: ${req.params.productSlug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};

export const getAnimatedBadge = async (req, res, next) => {
  try {
    const { cardSlug } = req.params;
    const badge = await fetchAnimatedBadge(cardSlug);
    res.status(200).json(badge);
  } catch (error) {
    logger.error(`Error in getAnimatedBadge for cardSlug: ${req.params.cardSlug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};

export const getDraftPayloadLayout = async (req, res, next) => {
  try {
    // Tenant comes ONLY from the verified preview signature (middleware).
    // The URL slug/collection are informational — the signature binds them.
    const tenantId = req.preview?.tenantId;
    if (!tenantId) return res.status(401).json({ error: 'Unauthorized preview request' });
    const { collection, slug } = req.params;
    const layout = await fetchPayloadDraftLayout(collection, slug, tenantId);
    res.status(200).json(layout);
  } catch (error) {
    logger.error(`Error in getDraftPayloadLayout for ${req.params.collection}/${req.params.slug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};

export const getArCmsDraftPageLayout = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const documentId = String(req.query?.documentId || '').trim();
    if (!documentId || isAssetSlug(slug)) {
      return res.status(404).json({ error: 'Not found' });
    }
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    const layout = await fetchPayloadDraftLayout('pages', slug, null, documentId);
    if (layout === null) return res.status(404).json({ error: 'Not found' });
    res.status(200).json(layout);
  } catch (error) {
    logLayoutError("Error in getArCmsDraftPageLayout", req.params.slug, error);
    next(error);
  }
};

export const getPageMetadata = async (req, res, next) => {
  try {
    const { slug } = req.params;
    if (isAssetSlug(slug)) {
      return res.status(404).json({ error: 'Page not found' });
    }
    const meta = await fetchPageMeta(slug);
    if (!meta) return res.status(404).json({ error: 'Page not found' });
    res.status(200).json(meta);
  } catch (error) {
    logLayoutError("Error in getPageMetadata", req.params.slug, error);
    next(error);
  }
};

/**
 * GET /api/layout — list all published CMS page slugs (for sitemap).
 * Lightweight: slug + updatedAt only, cached for 1h.
 */
export const getPageSlugs = async (req, res, next) => {
  try {
    const pages = await listPageSlugs();
    res.status(200).json({ success: true, data: pages });
  } catch (error) {
    logger.error('Error in getPageSlugs:', {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};