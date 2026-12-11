// src/api/products.controller.js
import { searchProducts } from '../services/productsSearch.service.js';
import { fetchProductDetails } from '../services/productDetails.service.js';
import { compareProductsService } from '../services/compareProducts.service.js';
import { fetchAnimatedBadgesMap } from '../services/layout.service.js';
import { LEGACY_ATTRIBUTE_ALIASES } from '../config/attribute-aliases.js';

/**
 * Normalize frontend filter payload into the flat format
 * expected by searchProducts service.
 *
 * Frontend sends:  { sortBy: { field, direction }, filter: { categories, price, search, brands, materials, features } }
 * Service expects: { sortBy, sortDir, categorySlug, minPrice, maxPrice, search, attributes }
 */
function normalizeProductParams(body) {
  const {
    first = 20,
    after = null,
    sortBy: sortByObj,
    sortDir: rawSortDir,
    filter = {},
    search: bodySearch,
    categorySlug: bodyCategorySlug,
    minPrice: bodyMinPrice,
    maxPrice: bodyMaxPrice,
    attributes: bodyAttributes,
    sortDir: bodySortDir,
    sortBy: bodySortBy,
  } = body;

  // Sort
  let sortBy = 'created_at';
  let sortDir = 'DESC';

  if (sortByObj && typeof sortByObj === 'object') {
    const fieldMap = {
      'CREATED_AT': 'created_at',
      'MINIMAL_PRICE': 'min_price',
      'RATING': 'rating',
      'NAME': 'name',
    };
    sortBy = fieldMap[sortByObj.field] || 'created_at';
    sortDir = sortByObj.direction === 'ASC' ? 'ASC' : 'DESC';
  } else if (typeof sortByObj === 'string') {
    sortBy = sortByObj;
    sortDir = rawSortDir || 'DESC';
  }

  // Category
  const categories = filter.categories || [];
  const categorySlug = bodyCategorySlug || (Array.isArray(categories) && categories.length > 0 ? categories[0] : null);

  // Price
  const priceFilter = filter.price || {};
  const minPrice = bodyMinPrice ?? priceFilter.gte ?? null;
  const maxPrice = bodyMaxPrice ?? priceFilter.lte ?? null;

  // Search
  const search = bodySearch || filter.search || '';

  // Attributes (fully dynamic — slug -> array of value names).
  // Two surfaces: the new generic `filter.attributes` object (slug keyed) and the
  // legacy `brands/materials/features` arrays which map to real slugs via config.
  const attributes = {};
  const genericAttrs = bodyAttributes || (filter && typeof filter === 'object' ? filter.attributes : null);
  if (genericAttrs && typeof genericAttrs === 'object' && !Array.isArray(genericAttrs)) {
    for (const [attrKey, attrValues] of Object.entries(genericAttrs)) {
      if (Array.isArray(attrValues) && attrValues.length > 0) {
        attributes[attrKey] = attrValues;
      }
    }
  }
  for (const [alias, slug] of Object.entries(LEGACY_ATTRIBUTE_ALIASES)) {
    const items = filter[alias];
    if (Array.isArray(items) && items.length > 0) {
      attributes[slug] = items;
    }
  }

  const parsedFirst = Number.parseInt(first, 10);
  const normalizedFirst = Number.isFinite(parsedFirst) ? parsedFirst : 20;
  const clampedFirst = Math.min(Math.max(normalizedFirst, 1), 100);

  return {
    first: clampedFirst,
    after,
    sortBy,
    sortDir,
    categorySlug,
    minPrice,
    maxPrice,
    search,
    attributes,
  };
}

export const getProducts = async (req, res, next) => {
  try {
    const params = normalizeProductParams(req.body);
    const result = await searchProducts(params);

    // Enrich products with animated badges (matched by slug)
    if (result.data?.products?.length) {
      const badgesMap = await fetchAnimatedBadgesMap();
      if (Object.keys(badgesMap).length > 0) {
        result.data.products = result.data.products.map(p => ({
          ...p,
          animatedBadge: badgesMap[p.slug] || null,
        }));
      }
    }

    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getProductBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { channel } = req.query;
    const product = await fetchProductDetails(slug, channel);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.status(200).json(product);
  } catch (error) {
    next(error);
  }
};


export const compareProducts = async (req, res, next) => {
  try {
    const idsParam = req.query.ids;
    if (!idsParam) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter "ids" is required (comma-separated).',
      });
    }

    const ids = idsParam.split(',').map(id => id.trim()).filter(Boolean);
    const result = await compareProductsService(ids);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};
