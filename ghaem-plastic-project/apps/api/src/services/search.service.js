import Fuse from 'fuse.js';
import { executeGraphQL } from './saleor.client.js';
import { logger } from '../utils/logger.js';

// Global Fuse instance to hold the search index in memory
let fuse;

// GraphQL query to fetch products for the search index with pagination support
const PRODUCT_SEARCH_INDEX_QUERY = `
  query GetProductSearchIndex($channel: String!, $first: Int!, $after: String) {
    products(first: $first, after: $after, channel: $channel) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          name
          slug
          variants { sku }
        }
      }
    }
  }
`;

// GraphQL query to fetch categories for the search index
const CATEGORY_SEARCH_INDEX_QUERY = `
  query GetCategorySearchIndex($first: Int!, $after: String) {
    categories(first: $first, after: $after) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          name
          slug
        }
      }
    }
  }
`;

// GraphQL query to fetch detailed product information for search suggestions
const GET_SUGGESTIONS_BY_IDS_QUERY = `
  query GetSuggestionsByIds($ids: [ID!]!, $channel: String!) {
    products(first: 10, channel: $channel, filter: { ids: $ids }) {
      edges {
        node {
          id
          name
          slug
          thumbnail(size: 128) { url }
          pricing { priceRange { start { gross { amount } } } }
        }
      }
    }
  }
`;

/**
 * Initializes the search index by fetching products and categories from Saleor,
 * combining them into a single searchable list, and creating a Fuse.js index.
 * Uses pagination to handle large datasets efficiently.
 * @returns {Promise<void>}
 */
export const initializeSearchIndex = async () => {
  logger.info('[Search] Initializing combined search index for products and categories...');
  try {
    // Fetch products and categories concurrently
    const [allProducts, allCategories] = await Promise.all([
      fetchAllProducts(),
      fetchAllCategories()
    ]);

    // Add type metadata to distinguish between products and categories
    const products = allProducts.map(product => ({
      ...product,
      type: 'product'
    }));
    const categories = allCategories.map(category => ({
      ...category,
      type: 'category'
    }));

    // Combine products and categories into a single searchable list
    const searchableList = [...products, ...categories];

    // Configure Fuse.js options for fuzzy search
    const options = {
      keys: [
        { name: 'name', weight: 0.7 }, // Higher weight for name to prioritize matches
        { name: 'slug', weight: 0.3 }, // Lower weight for slug
        { name: 'variants.sku', weight: 0.1 } // Minimal weight for SKU (only for products)
      ],
      includeScore: true, // Include match score for ranking
      threshold: 0.4, // Search sensitivity (0 = exact, 1 = loose)
      minMatchCharLength: 2 // Minimum query length for matching
    };

    // Initialize Fuse.js index
    fuse = new Fuse(searchableList, options);
    logger.info(`[Search] Index initialized successfully with ${products.length} products and ${categories.length} categories.`);
  } catch (error) {
    logger.error('[Search] Failed to initialize search index:', error.message);
    throw error; // Re-throw to allow calling code to handle errors
  }
};

/**
 * Fetches all products using pagination to handle large datasets.
 * @returns {Promise<Array>} Array of product nodes
 */
const fetchAllProducts = async () => {
  logger.info('[Search] Fetching all products with pagination...');
  let allProducts = [];
  let hasNextPage = true;
  let afterCursor = null;

  while (hasNextPage) {
    const response = await executeGraphQL(PRODUCT_SEARCH_INDEX_QUERY, {
      channel: 'default-channel',
      first: 100, // Fetch 100 products per page
      after: afterCursor
    });

    if (response.errors || !response.data?.products) {
      logger.error('[Search] Failed to fetch products:', response.errors || 'No product data');
      throw new Error(JSON.stringify(response.errors) || 'Failed to fetch products for index.');
    }

    const products = response.data.products.edges.map(edge => edge.node);
    allProducts = [...allProducts, ...products];

    hasNextPage = response.data.products.pageInfo.hasNextPage;
    afterCursor = response.data.products.pageInfo.endCursor;
    logger.debug(`[Search] Fetched ${products.length} products. Total: ${allProducts.length}. Has more: ${hasNextPage}`);
  }

  return allProducts;
};

/**
 * Fetches all categories using pagination.
 * @returns {Promise<Array>} Array of category nodes
 */
const fetchAllCategories = async () => {
  logger.info('[Search] Fetching all categories with pagination...');
  let allCategories = [];
  let hasNextPage = true;
  let afterCursor = null;

  while (hasNextPage) {
    const response = await executeGraphQL(CATEGORY_SEARCH_INDEX_QUERY, {
      first: 100, // Fetch 100 categories per page
      after: afterCursor
    });

    if (response.errors || !response.data?.categories) {
      logger.error('[Search] Failed to fetch categories:', response.errors || 'No category data');
      throw new Error(JSON.stringify(response.errors) || 'Failed to fetch categories for index.');
    }

    const categories = response.data.categories.edges.map(edge => edge.node);
    allCategories = [...allCategories, ...categories];

    hasNextPage = response.data.categories.pageInfo.hasNextPage;
    afterCursor = response.data.categories.pageInfo.endCursor;
    logger.debug(`[Search] Fetched ${categories.length} categories. Total: ${allCategories.length}. Has more: ${hasNextPage}`);
  }

  return allCategories;
};

/**
 * Transforms a product node into a suggestion object for the search results.
 * @param {Object} node - The product node from Saleor
 * @returns {Object} Formatted suggestion object
 */
const transformSuggestion = (node) => ({
  id: node.id,
  name: node.name,
  slug: node.slug,
  image: node.thumbnail?.url,
  price: node.pricing?.priceRange?.start?.gross?.amount ?? 0,
  type: 'product'
});

/**
 * Fetches search suggestions for a given query, combining product and category results.
 * Uses Fuse.js for fuzzy search and Saleor for detailed product data.
 * @param {string} query - The search query
 * @returns {Promise<Array>} Array of formatted suggestions (products and categories)
 */
export const fetchSearchSuggestions = async (query) => {
  if (!fuse || !query || query.trim().length < 2) {
    logger.debug('[Search] Invalid search conditions: fuse not initialized or query too short');
    return [];
  }

  const searchTerm = query.trim();
  logger.info(`[Search] Performing combined fuzzy search for: "${searchTerm}"`);

  // Perform fuzzy search using Fuse.js
  const fuseResults = fuse.search(searchTerm, { limit: 10 });

  // Separate results into products and categories
  const productIds = fuseResults
    .filter(result => result.item.type === 'product')
    .map(result => result.item.id);

  const categoryResults = fuseResults
    .filter(result => result.item.type === 'category')
    .map(result => result.item);

  // If no products found, return only category results
  if (productIds.length === 0) {
    logger.debug('[Search] No product matches found, returning categories only');
    return categoryResults;
  }

  // Fetch detailed product information from Saleor
  const response = await executeGraphQL(GET_SUGGESTIONS_BY_IDS_QUERY, {
    ids: productIds,
    channel: 'default-channel'
  });

  if (response.errors || !response.data?.products) {
    logger.error('[Search] Failed to fetch product details:', response.errors || 'No product data');
    return categoryResults; // Fallback to categories if product fetch fails
  }

  // Transform and sort product results based on Fuse.js order
  const productResults = response.data.products.edges.map(edge => transformSuggestion(edge.node));
  productResults.sort((a, b) => productIds.indexOf(a.id) - productIds.indexOf(b.id));

  // Combine category and product results
  const finalResults = [...categoryResults, ...productResults];
  logger.info(`[Search] Search completed with ${categoryResults.length} categories and ${productResults.length} products`);
  return finalResults;
};