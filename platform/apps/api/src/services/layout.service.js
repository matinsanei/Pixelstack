import { createClient } from 'redis';
import axios from 'axios';
import { logger } from '../utils/logger.js';
import { STRAPI_API_URL, STRAPI_API_TOKEN, SALEOR_API_URL, SALEOR_ADMIN_AUTH_TOKEN, CHANNEL } from '../config/index.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// =================================================================================
// INITIALIZATION AND CONFIG
// =================================================================================
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const configPath = process.env.COMPONENT_POPULATE_CONFIG_PATH || path.join(__dirname, '../../../../../component-populate-config.json');
const COMPONENT_POPULATE_CONFIG = JSON.parse(fs.readFileSync(configPath, 'utf8'));

const DEFAULT_SALEOR_CHANNEL = CHANNEL || 'default-channel';
const CACHE_TTL = parseInt(process.env.LAYOUT_CACHE_TTL) || 600; // 10 minutes default

// =================================================================================
// REDIS CLIENT SETUP
// =================================================================================
const redisClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
redisClient.on('error', (err) => logger.error('Redis Client Error', err));
redisClient.connect().catch((err) => logger.error('Failed to connect to Redis', err));

if (process.env.NODE_ENV !== 'production') {
  redisClient.flushAll()
    .then(() => logger.info('[DEV] Redis cache cleared on server restart'))
    .catch((err) => logger.error('[DEV] Failed to clear Redis cache', err));
}

// =================================================================================
// API CLIENTS
// =================================================================================
const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  headers: { 'Authorization': `Bearer ${STRAPI_API_TOKEN}` },
  timeout: 5000,
});

const saleorClient = axios.create({
  baseURL: SALEOR_API_URL,
  timeout: 5000,
  headers: {
    'Content-Type': 'application/json',
    'Authorization': SALEOR_ADMIN_AUTH_TOKEN ? `Bearer ${SALEOR_ADMIN_AUTH_TOKEN}` : undefined,
    'Saleor-Channel': DEFAULT_SALEOR_CHANNEL
  }
});

// =================================================================================
// COMPONENT PROCESSORS
// =================================================================================
const componentProcessors = {
  'blocks.featured-products': {
    getProductIds: (block) => block.prod_id?.map(p => p.saleor_id).filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.prod_id)) {
        enrichedBlock.products = enrichedBlock.prod_id
          .map(p => productsMap[p.saleor_id])
          .filter(Boolean);
      }
      return enrichedBlock;
    }
  },
  
  'blocks.new-products': {
    getProductIds: (block) => block.products?.map(p => p.saleor_id).filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.products)) {
        enrichedBlock.enrichedProducts = enrichedBlock.products
          .map(p => productsMap[p.saleor_id])
          .filter(Boolean);
      }
      return enrichedBlock;
    }
  },
  
  'blocks.daily-deal': {
    getProductIds: (block) => block.product?.map(p => p.saleor_id).filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.product)) {
        enrichedBlock.deals = enrichedBlock.product.map((p, index) => ({
          id: `${block.id}-${index}`,
          rank_text: `#${index + 1}`,
          product: [p],
          enrichedProduct: productsMap[p.saleor_id] || null
        }));
      }
      return enrichedBlock;
    }
  },

  'blocks.hot-deals': {
    getProductIds: (block) => block.deals?.map(deal => deal.product?.[0]?.saleor_id).filter(Boolean) || [],
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.deals)) {
        enrichedBlock.deals = enrichedBlock.deals.map(deal => {
          const saleorId = deal.product?.[0]?.saleor_id;
          if (saleorId) {
            return {
              ...deal,
              enrichedProduct: productsMap[saleorId] || null
            };
          }
          return deal;
        });
      }
      return enrichedBlock;
    }
  }
};

// =================================================================================
// HELPER FUNCTIONS
// =================================================================================
async function withRetry(fn, retries = 3, delay = 1000, context = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      const errorMessage = error.response ? JSON.stringify(error.response.data) : error.message;
      logger.warn(`Attempt ${attempt} failed for ${context.function || 'unknown'}`, { ...context, error: errorMessage });
      if (attempt === retries) {
        logger.error(`All ${retries} attempts failed`, { ...context, error: errorMessage });
        throw new Error(`Failed after ${retries} attempts: ${errorMessage}`);
      }
      await new Promise((resolve) => setTimeout(resolve, delay * attempt));
    }
  }
}

// =================================================================================
// DATA FETCHING
// =================================================================================
async function fetchLayoutFromStrapi(slug) {
  const context = { slug, function: 'fetchLayoutFromStrapi' };
  
  const dynamicPopulate = {
    layout: {
      on: { ...COMPONENT_POPULATE_CONFIG }
    }
  };

  const requestParams = {
    'filters[slug][$eq]': slug,
    'populate': dynamicPopulate,
  };

  const response = await withRetry(() => strapiClient.get('/api/pages', { params: requestParams }), 3, 1000, context);
  const layout = response.data?.data?.[0]?.layout || [];

  if (layout.length === 0) {
    logger.warn('No layout components found in Strapi', { slug });
  }
  
  return layout;
}

async function fetchProductsFromSaleor(productIds, channel = DEFAULT_SALEOR_CHANNEL) {
  if (!productIds || productIds.length === 0) {
    return {};
  }

  // Normalize IDs — handles:
  //   • Full URLs:  http://any.domain/dashboard/products/UHJvZHVjdDoxNTU%3D
  //   • URL-encoded: UHJvZHVjdDoxNTU%3D  → UHJvZHVjdDoxNTU=
  //   • Missing base64 padding: UHJvZHVjdDoxNjM  → UHJvZHVjdDoxNjM=
  //   • Already clean IDs: UHJvZHVjdDoxNTU=  → unchanged
  const normalizedIds = productIds.map(id => {
    if (!id) return id;
    // If it looks like a URL, grab the last non-empty path segment
    if (id.includes('://') || id.startsWith('/')) {
      try {
        const url = new URL(id.includes('://') ? id : `http://x${id}`);
        const segments = url.pathname.split('/').filter(Boolean);
        id = segments[segments.length - 1] || id;
      } catch {
        // not a valid URL — keep as-is
      }
    }
    // URL-decode (%3D → =, %2B → +, etc.)
    try { id = decodeURIComponent(id); } catch { /* already decoded */ }
    // Fix missing base64 padding
    const remainder = id.length % 4;
    if (remainder !== 0) id = id + '='.repeat(4 - remainder);
    return id;
  });

  const context = { productIdsCount: normalizedIds.length, channel, function: 'fetchProductsFromSaleor' };
  
  const query = `query GetProductsByIds($ids: [ID!]!, $channel: String) {
    products(first: 100, filter: {ids: $ids}, channel: $channel) {
      edges {
        node {
          id
          name
          slug
          thumbnail { url, alt }
          pricing {
            priceRange {
              start { gross { amount, currency } }
            }
          }
        }
      }
    }
  }`;
  
  const variables = { ids: normalizedIds };
  if (channel) {
    variables.channel = channel;
  }

  const response = await withRetry(() => saleorClient.post('', { query, variables }), 3, 1000, context);

  if (response.data?.errors) {
    logger.error('Saleor GraphQL errors', { errors: response.data.errors });
  }

  const products = response.data?.data?.products?.edges?.map((edge) => edge.node) || [];
  const productMap = products.reduce((map, product) => { 
    map[product.id] = product; 
    return map; 
  }, {});

  return productMap;
}

// =================================================================================
// DATA ENRICHMENT
// =================================================================================
async function loadArtemisBlocks(layout, visitorId) {
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';

  const artemisPromises = layout.map(async (block, index) => {
    if (block.__component === 'blocks.artemis-block' && block.project_id) {
      try {
        const urlOptions = visitorId ? `?visitorId=${visitorId}` : '';
        const response = await axios.get(`${artemisApiUrl}/api/plugins/instances/${block.project_id}${urlOptions}`, {
          timeout: 500
        });

        if (response.data?.success) {
          return { index, plugins: response.data.instances || [] };
        }
      } catch (error) {
        logger.warn(`Failed to fetch Artemis block (project: ${block.project_id})`, { error: error.message });
      }
      return { index, plugins: [] };
    }
    return null;
  });

  const results = await Promise.allSettled(artemisPromises);
  const enrichedLayout = [...layout];

  results.forEach(result => {
    if (result.status === 'fulfilled' && result.value !== null) {
      const { index, plugins } = result.value;
      enrichedLayout[index] = {
        ...enrichedLayout[index],
        artemisPlugins: plugins
      };
    }
  });

  return enrichedLayout;
}

function collectProductIds(layout) {
  const productIds = new Set();

  layout.forEach(block => {
    const processor = componentProcessors[block.__component];
    if (processor?.getProductIds) {
      const ids = processor.getProductIds(block);
      ids.forEach(id => productIds.add(id));
    }
  });

  return Array.from(productIds);
}

function enrichLayout(layout, productsMap) {
  return layout.map(block => {
    const processor = componentProcessors[block.__component];
    return processor?.enrich ? processor.enrich(block, productsMap) : block;
  });
}

// =================================================================================
// MAIN EXPORT
// =================================================================================
export async function fetchPageLayout(pageSlug, visitorId) {
  const context = { pageSlug, visitorId };

  if (typeof pageSlug !== 'string' || !pageSlug.trim()) {
    throw new Error('Invalid page slug provided');
  }

  const baseCacheKey = `layout:base:${pageSlug}`;
  let baseLayout = null;

  // Check cache
  try {
    const cachedLayout = await redisClient.get(baseCacheKey);
    if (cachedLayout) {
      baseLayout = JSON.parse(cachedLayout);
    }
  } catch (error) {
    logger.warn('Redis cache check failed', { ...context, error: error.message });
  }

  try {
    // Fetch and enrich if not cached
    if (!baseLayout) {
      const strapiLayout = await fetchLayoutFromStrapi(pageSlug);

      if (!strapiLayout || strapiLayout.length === 0) {
        return [];
      }

      const productIds = collectProductIds(strapiLayout);
      const productsMap = await fetchProductsFromSaleor(productIds, DEFAULT_SALEOR_CHANNEL);
      baseLayout = enrichLayout(strapiLayout, productsMap);

      // Cache result
      await redisClient.setEx(baseCacheKey, CACHE_TTL, JSON.stringify(baseLayout));
    }

    // Add Artemis blocks (not cached - visitor-specific)
    const finalLayout = await loadArtemisBlocks(baseLayout, visitorId);
    return finalLayout;

  } catch (error) {
    logger.error('Failed to fetch page layout', { error: error.message, stack: error.stack, ...context });
    throw new Error('Failed to fetch page layout');
  }
}

process.on('SIGTERM', async () => {
  if (redisClient.isOpen) {
    await redisClient.quit();
    logger.info('Redis client disconnected');
  }
});