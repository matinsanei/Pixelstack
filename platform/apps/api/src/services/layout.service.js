import { createClient } from 'redis';
import axios from 'axios';
import { logger } from '../utils/logger.js';
import { STRAPI_API_URL, STRAPI_API_TOKEN, SALEOR_API_URL, CHANNEL } from '../config/index.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// =================================================================================
// SECTION 0: INITIALIZATION AND CONFIG CONSTANTS
// =================================================================================
// Load COMPONENT_POPULATE_CONFIG from external JSON file
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const configPath = process.env.COMPONENT_POPULATE_CONFIG_PATH || path.join(__dirname, '../../../../../component-populate-config.json');
const COMPONENT_POPULATE_CONFIG = JSON.parse(fs.readFileSync(configPath, 'utf8'));
logger.info('[LAYOUT_DEBUG] COMPONENT_POPULATE_CONFIG loaded from:', configPath);

// Define default Saleor channel ID here for easy configuration
const DEFAULT_SALEOR_CHANNEL = CHANNEL || 'default-channel'; // Fallback to 'default-channel' if CHANNEL is undefined
logger.info('[LAYOUT_DEBUG] Service loaded. Initializing with config:');
logger.info(`[LAYOUT_DEBUG] STRAPI_API_URL: ${STRAPI_API_URL}`);
logger.info(`[LAYOUT_DEBUG] STRAPI_API_TOKEN: ${STRAPI_API_TOKEN ? 'Token is present (length: ' + STRAPI_API_TOKEN.length + ')' : 'Token is NOT present'}`);
logger.info(`[LAYOUT_DEBUG] SALEOR_API_URL: ${SALEOR_API_URL}`);
logger.info(`[LAYOUT_DEBUG] SALEOR_CHANNEL: ${DEFAULT_SALEOR_CHANNEL}`);

// =================================================================================
// SECTION 1: SETUP AND CONFIGURATION
// =================================================================================
const redisClient = createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
redisClient.on('error', (err) => logger.error('Redis Client Error', err));
redisClient.connect().catch((err) => logger.error('Failed to connect to Redis', err));

if (process.env.NODE_ENV !== 'production') {
  redisClient.flushAll()
    .then(() => logger.info('[DEV] Redis cache cleared on server restart.'))
    .catch((err) => logger.error('[DEV] Failed to clear Redis cache on restart', err));
}

const strapiClient = axios.create({
  baseURL: STRAPI_API_URL,
  headers: { 'Authorization': `Bearer ${STRAPI_API_TOKEN}` },
  timeout: 5000,
});
logger.info('[LAYOUT_DEBUG] Strapi client created.', { baseURL: strapiClient.defaults.baseURL, authHeader: strapiClient.defaults.headers['Authorization'] });

const saleorClient = axios.create({
  baseURL: SALEOR_API_URL,
  timeout: 5000,
  headers: {
    'Saleor-Channel': DEFAULT_SALEOR_CHANNEL // Use constant as fallback
  }
});
logger.info('[LAYOUT_DEBUG] Saleor client created.', { baseURL: saleorClient.defaults.baseURL, headers: saleorClient.defaults.headers });

// =================================================================================
// SECTION 2: DYNAMIC CONFIGURATION MAPS
// ⭐️⭐️⭐️ Add new components and their populate requirements here ⭐️⭐️⭐️
// =================================================================================
/**
 * Configuration map for populating Strapi components
 * Use `true` for components that don't require nested population
 * Loaded from external JSON file: ../../../../component-populate-config.json
 */

/**
 * Processor map for enriching data with product information
 */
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
    getProductIds: (block) => {
      const ids = block.products?.map(p => p.saleor_id).filter(Boolean) || [];
      logger.info('[LAYOUT_DEBUG] new-products getProductIds:', { blockId: block.id, productIds: ids });
      return ids;
    },
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.products)) {
        enrichedBlock.enrichedProducts = enrichedBlock.products
          .map(p => productsMap[p.saleor_id])
          .filter(Boolean);
        logger.info('[LAYOUT_DEBUG] new-products enriched:', { blockId: block.id, enrichedProductCount: enrichedBlock.enrichedProducts?.length || 0 });
      }
      return enrichedBlock;
    }
  },
  'blocks.daily-deal': {
    getProductIds: (block) => {
      const ids = block.product?.saleor_id ? [block.product.saleor_id] : [];
      logger.info('[LAYOUT_DEBUG] daily-deal getProductIds:', { blockId: block.id, productIds: ids });
      return ids;
    },
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (block.product?.saleor_id) {
        enrichedBlock.enrichedProduct = productsMap[block.product.saleor_id] || null;
      }
      return enrichedBlock;
    }
  },

  // ✅ نسخه نهایی و اصلاح شده برای hot-deals
  'blocks.hot-deals': {
    // به داخل آرایه deals می‌رویم و از اولین آیتم آرایه product، شناسه را استخراج می‌کنیم
    getProductIds: (block) => block.deals?.map(deal => {
      // ✅ تغییر اصلی: از [0] برای دسترسی به اولین عضو آرایه استفاده می‌کنیم
      return deal.product?.[0]?.saleor_id;
    }).filter(Boolean) || [],

    // هر آیتم در آرایه deals را با اطلاعات کامل محصول غنی‌سازی می‌کنیم
    enrich: (block, productsMap) => {
      const enrichedBlock = { ...block };
      if (Array.isArray(enrichedBlock.deals)) {
        enrichedBlock.deals = enrichedBlock.deals.map(deal => {
          // ✅ تغییر اصلی: اینجا هم از [0] برای دسترسی به محصول استفاده می‌کنیم
          const saleorId = deal.product?.[0]?.saleor_id;
          if (saleorId) {
            return {
              ...deal, // اطلاعات خود آیتم (مثل rank_text) حفظ می‌شود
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
// SECTION 3: HELPER AND UTILITY FUNCTIONS
// =================================================================================
async function withRetry(fn, retries = 3, delay = 1000, context = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      logger.info(`[LAYOUT_DEBUG] withRetry: Attempt #${attempt} for ${context.function}`, context);
      const result = await fn();
      logger.info(`[LAYOUT_DEBUG] withRetry: Attempt #${attempt} for ${context.function} SUCCEEDED.`, context);
      return result;
    } catch (error) {
      const errorMessage = error.response ? JSON.stringify(error.response.data) : error.message;
      logger.warn(`Attempt ${attempt} failed for ${context.function || 'unknown function'}`, { ...context, error: errorMessage });
      if (attempt === retries) {
        logger.error(`All ${retries} attempts failed`, { ...context, error: errorMessage });
        throw new Error(`Failed after ${retries} attempts: ${errorMessage}`);
      }
      await new Promise((resolve) => setTimeout(resolve, delay * attempt));
    }
  }
}

// =================================================================================
// SECTION 4: CORE DATA FETCHING FUNCTIONS
// =================================================================================
async function fetchLayoutFromStrapi(slug) {
  const context = { slug, function: 'fetchLayoutFromStrapi' };
  logger.info('[LAYOUT_DEBUG] Entering fetchLayoutFromStrapi...', context);

  // Build dynamic populate object from config map
  const dynamicPopulate = {
    layout: {
      on: { ...COMPONENT_POPULATE_CONFIG }
    }
  };

  const requestParams = {
    'filters[slug][$eq]': slug,
    'populate': dynamicPopulate,
  };

  logger.info('[LAYOUT_DEBUG] Preparing to call Strapi with dynamic populate:', { requestUrl: `${strapiClient.defaults.baseURL}/api/pages`, requestParams: JSON.stringify(requestParams), headers: strapiClient.defaults.headers });

  const response = await withRetry(() => strapiClient.get('/api/pages', { params: requestParams }), 3, 1000, context);

  logger.info('[LAYOUT_DEBUG] Raw response received from Strapi.', { status: response.status });

  const layout = response.data?.data?.[0]?.layout || [];

  if (layout.length === 0) {
    logger.warn('[LAYOUT_DEBUG] No layout components found in Strapi response.', { context, responseData: JSON.stringify(response.data, null, 2) });
  } else {
    logger.info(`[LAYOUT_DEBUG] Successfully extracted ${layout.length} layout components from Strapi.`, context);
  }
  return layout;
}

async function fetchProductsFromSaleor(productIds, channel = DEFAULT_SALEOR_CHANNEL) {
  logger.info('[LAYOUT_DEBUG] Entering fetchProductsFromSaleor...', { productIds, channel });
  if (!productIds || productIds.length === 0) {
    logger.warn('[LAYOUT_DEBUG] No product IDs provided to fetchProductsFromSaleor. Skipping call.');
    return {};
  }

  const context = { productIdsCount: productIds.length, channel, function: 'fetchProductsFromSaleor' };
  // Use a variable for channel to make it optional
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
  const variables = { ids: productIds };
  if (channel) {
    variables.channel = channel;
  }

  logger.info('================ [SALEOR_DEBUG] START ================');
  logger.info('[SALEOR_DEBUG] Sending GraphQL request to Saleor with details:');
  logger.info(`[SALEOR_DEBUG] Query Body: ${query.replace(/\s\s+/g, ' ')}`);
  logger.info(`[SALEOR_DEBUG] Query Variables: ${JSON.stringify(variables)}`);

  const response = await withRetry(() => saleorClient.post('', { query, variables }), 3, 1000, context);

  logger.info(`[SALEOR_DEBUG] Raw response body from Saleor: ${JSON.stringify(response.data, null, 2)}`);

  if (response.data && response.data.errors) {
    logger.error('[SALEOR_DEBUG] GraphQL query returned errors!', { errors: response.data.errors });
  }

  let products = response.data?.data?.products?.edges?.map((edge) => edge.node) || [];

  // Fix image URLs before mapping
  products = products.map(p => ({
    ...p,
    thumbnail: p.thumbnail
  }));

  // Map to Object
  const productMap = products.reduce((map, product) => { map[product.id] = product; return map; }, {});

  logger.info(`[LAYOUT_DEBUG] Fetched ${products.length} products from Saleor.`, context);
  return productMap;
}

// =================================================================================
// SECTION 5: DATA PROCESSING AND ENRICHMENT
// =================================================================================

/**
 * Fetch dynamic content from Artemis API for Artemis blocks
 * @param {Array} layout - The parsed layout array from Strapi
 * @param {string} visitorId - The visitor session hash for A/B testing
 * @returns {Array} layout with injected Artemis plugin instances
 */
async function loadArtemisBlocks(layout, visitorId) {
  logger.info('[LAYOUT_DEBUG] Entering loadArtemisBlocks...', { visitorId });

  // Update proper default port to 3100 (Artemis API default)
  const artemisApiUrl = process.env.ARTEMIS_API_URL || 'http://localhost:3100';

  // Find all blocks that are Artemis blocks
  const artemisPromises = layout.map(async (block, index) => {
    // We assume the Strapi component name will be 'blocks.artemis-block'
    if (block.__component === 'blocks.artemis-block' && block.project_id) {
      try {
        const urlOptions = visitorId ? `?visitorId=${visitorId}` : '';
        // Fetch instances for this project with a 500ms timeout
        const response = await axios.get(`${artemisApiUrl}/api/plugins/instances/${block.project_id}${urlOptions}`, {
          timeout: 500 // Quick fail to prevent blocking the entire page render
        });

        if (response.data && response.data.success) {
          logger.info(`[LAYOUT_DEBUG] Successfully fetched Artemis plugins for project: ${block.project_id}`);
          return { index, plugins: response.data.instances || [] };
        }
      } catch (error) {
        logger.warn(`[LAYOUT_DEBUG] Failed to fetch Artemis block (project: ${block.project_id}). Proceeding with empty block. Error: ${error.message}`);
      }
      return { index, plugins: [] }; // Fallback to empty array on failure
    }
    return null;
  });

  // Execute all promises in parallel
  const results = await Promise.allSettled(artemisPromises);

  // Create a new layout array to avoid mutating the original directly initially
  const enrichedLayout = [...layout];

  // Inject the fetched plugins back into their respective blocks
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
  logger.info('[LAYOUT_DEBUG] Entering collectProductIds...');
  const productIds = new Set();

  layout.forEach(block => {
    const processor = componentProcessors[block.__component];
    if (processor?.getProductIds) {
      const ids = processor.getProductIds(block);
      logger.info('[LAYOUT_DEBUG] Collected IDs for component:', { component: block.__component, ids });
      ids.forEach(id => productIds.add(id));
    }
  });

  const finalIds = Array.from(productIds);
  logger.info(`[LAYOUT_DEBUG] Collected ${finalIds.length} unique product IDs.`, { ids: finalIds });
  return finalIds;
}

function enrichLayout(layout, productsMap) {
  logger.info('[LAYOUT_DEBUG] Entering enrichLayout...');
  const finalLayout = layout.map(block => {
    const processor = componentProcessors[block.__component];
    const enrichedBlock = processor?.enrich ? processor.enrich(block, productsMap) : block;
    logger.info('[LAYOUT_DEBUG] Enriched component:', { component: block.__component, hasEnrichedData: !!enrichedBlock.enrichedProducts || !!enrichedBlock.enrichedProduct });
    return enrichedBlock;
  });
  logger.info('[LAYOUT_DEBUG] Layout enrichment complete.');
  return finalLayout;
}

// =================================================================================
// SECTION 6: MAIN EXPORTED FUNCTION (ORCHESTRATOR)
// =================================================================================
// =================================================================================
// SECTION 6: MAIN EXPORTED FUNCTION (ORCHESTRATOR)
// =================================================================================
export async function fetchPageLayout(pageSlug, visitorId) {
  const context = { pageSlug, visitorId, function: 'fetchPageLayout' };
  logger.info(`[LAYOUT_DEBUG] Orchestrator started for slug: "${pageSlug}"`, context);

  if (typeof pageSlug !== 'string' || !pageSlug.trim()) {
    logger.error('[LAYOUT_DEBUG] Invalid page slug provided. Aborting.', context);
    throw new Error('Invalid page slug provided.');
  }

  // Phase 4 CRITICAL FIX: Base layout caching without Artemis blocks
  const baseCacheKey = `layout:base:${pageSlug}`;
  let baseLayout = null;
  const startTime = Date.now();

  // 1. Check Cache for BASE layout (Strapi + Saleor)
  try {
    const cachedLayout = await redisClient.get(baseCacheKey);
    if (cachedLayout) {
      logger.info(`[LAYOUT_DEBUG] Cache HIT for base layout: ${baseCacheKey}.`, context);
      baseLayout = JSON.parse(cachedLayout);
    } else {
      logger.info(`[LAYOUT_DEBUG] Cache MISS for base layout: ${baseCacheKey}.`, context);
    }
  } catch (error) {
    logger.warn('[LAYOUT_DEBUG] Redis cache check failed.', { ...context, error: error.message });
  }

  try {
    // If not in cache, fetch and enrich base layout
    if (!baseLayout) {
      // 2. Fetch Data (Parallel is better, but sequential is fine for now)
      const strapiLayout = await fetchLayoutFromStrapi(pageSlug);

      if (!strapiLayout || strapiLayout.length === 0) {
        logger.warn(`[LAYOUT_DEBUG] No layout found.`, context);
        return [];
      }

      const productIds = collectProductIds(strapiLayout);
      const productsMap = await fetchProductsFromSaleor(productIds, DEFAULT_SALEOR_CHANNEL);

      // 3. Enrich Layout with Product Data
      baseLayout = enrichLayout(strapiLayout, productsMap);

      // Cache the BASE result (without Artemis blocks)
      logger.info(`[LAYOUT_DEBUG] Caching base result for key: ${baseCacheKey}`, context);
      await redisClient.setEx(baseCacheKey, 600, JSON.stringify(baseLayout));
    }

    // 4. Fetch and Inject Artemis Blocks (A/B Testing - ALWAYS DYNAMIC)
    // This is purposefully not globally cached, as `visitorId` determines the variant.
    // Artemis API handles its own sub-caching via `plugin_instances:projectId:variant`.
    const finalLayout = await loadArtemisBlocks(baseLayout, visitorId);

    logger.info(`[LAYOUT_DEBUG] Finished in ${Date.now() - startTime}ms.`, context);
    return finalLayout;

  } catch (error) {
    logger.error('[LAYOUT_DEBUG] CRITICAL FAILURE.', { error: error.message, stack: error.stack, ...context });
    throw new Error(`Failed to fetch page layout.`);
  }
}

process.on('SIGTERM', async () => {
  if (redisClient.isOpen) {
    await redisClient.quit();
    logger.info('Redis client disconnected due to application termination.');
  }
});

export async function debugFetchFromStrapi(slug) {
  logger.info(`[DEBUG] Executing Strapi debug for slug: ${slug}`);
  const response = await strapiClient.get('/api/pages', {
    params: { 'filters[slug][$eq]': slug, 'populate': 'layout' }
  });
  console.log('[DEBUG] Full Strapi Response:', JSON.stringify(response.data, null, 2));
  return response.data;
}   