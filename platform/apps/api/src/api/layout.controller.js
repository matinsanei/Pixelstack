// Controller for page layout endpoints

// Note: Ensure `layout.service.js` is available and exported correctly
import { fetchPageLayout, fetchProductLayout, fetchAnimatedBadge, fetchDraftPageLayout, fetchDraftProductLayout, fetchPageMeta } from '../services/layout.service.js';
import { logger } from '../utils/logger.js';

export const getPageLayout = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const layout = await fetchPageLayout(slug);
    res.status(200).json(layout);
  } catch (error) {
    logger.error(`Error in getPageLayout for slug: ${req.params.slug}`, {
      message: error.message,
      stack: error.stack,
    });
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

export const getDraftPageLayout = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const layout = await fetchDraftPageLayout(slug);
    res.status(200).json(layout);
  } catch (error) {
    logger.error(`Error in getDraftPageLayout for slug: ${req.params.slug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};

export const getDraftProductLayout = async (req, res, next) => {
  try {
    const { productSlug } = req.params;
    const layout = await fetchDraftProductLayout(productSlug);
    res.status(200).json(layout);
  } catch (error) {
    logger.error(`Error in getDraftProductLayout for productSlug: ${req.params.productSlug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};

export const getPageMetadata = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const meta = await fetchPageMeta(slug);
    if (!meta) return res.status(404).json({ error: 'Page not found' });
    res.status(200).json(meta);
  } catch (error) {
    logger.error(`Error in getPageMetadata for slug: ${req.params.slug}`, {
      message: error.message,
      stack: error.stack,
    });
    next(error);
  }
};