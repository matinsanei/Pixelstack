// مسیر: apps/api/src/services/products.service.js

import { cacheService } from './cache.service.js';
import { logger } from '../utils/logger.js';
import { executeGraphQL } from './saleor.client.js';
import { productMetadataRepository } from '../repositories/productMetadata.repository.js';

// ============================================================================
// 1. GraphQL Queries
// ============================================================================

const PRODUCTS_QUERY = `
  query GetProducts(
    $first: Int!
    $after: String
    $sortBy: ProductOrder
    $filter: ProductFilterInput
    $channel: String!
  ) {
    products(first: $first, after: $after, sortBy: $sortBy, filter: $filter, channel: $channel) {
      pageInfo {
        endCursor
        hasNextPage
      }
      edges {
        cursor
        node {
          id
          name
          slug
          rating
          isAvailable
          pricing {
            priceRange {
              start { gross { amount } }
              stop { gross { amount } }
            }
          }
          images {
            url
            alt
          }
          thumbnail {
            url
            alt
          }
          variants {
            quantityAvailable
          }
        }
      }
    }
  }
`;

const PRODUCT_DETAILS_QUERY = `
  query GetProductBySlug($slug: String!, $channel: String!) {
    product(slug: $slug, channel: $channel) {
      id
      name
      slug
      description
      seoTitle
      seoDescription
      rating
      isAvailable
      attributes {
        attribute { name }
        values { name }
      }
      pricing {
        priceRange {
          start {
            gross {
              amount
              currency
            }
          }
          stop {
             gross { amount }
          }
        }
      }
      media {
        url
        alt
        type
      }
      thumbnail {
        url
        alt
      }
      variants {
        id
        name
        quantityAvailable
        pricing {
          price {
             gross { amount currency }
          }
        }
      }
      category {
        id
        name
        slug
      }
    }
  }
`;

// ============================================================================
// 2. Data Transformers (Enterprise-Safe)
// ============================================================================

// آدرس عکس پیش‌فرض در صورت نبود هیچ تصویری
const PLACEHOLDER_IMAGE_URL = 'https://media.pixelstack.cloud/static/placeholder-product.jpg';

/**
 * استخراج امن URL تصویر اصلی
 * راهبرد: همیشه از Thumbnail پروکسی Saleor استفاده کن (امن و پایدار)
 * اگر Thumbnail نبود، از اولین تصویر images استفاده کن
 * اگر هیچکدام نبود، placeholder برگردون
 */
const extractSafeImageUrl = (productNode) => {
  // اولویت ۱: Thumbnail پروکسی Saleor (همیشه معتبر و Lazy-generation)
  if (productNode?.thumbnail?.url) {
    return productNode.thumbnail.url;
  }

  // اولویت ۲: اولین تصویر از آرایه images (امکان دارد مستقیم از MinIO باشد)
  if (productNode?.images?.[0]?.url) {
    logger.warn(`[IMAGE FALLBACK] Product ${productNode.id} missing thumbnail, using first image.`);
    return productNode.images[0].url;
  }

  // اولویت ۳: هیچ تصویری موجود نیست
  logger.error(`[IMAGE MISSING] Product ${productNode.id} has no thumbnail or images.`);
  return PLACEHOLDER_IMAGE_URL;
};

/**
 * استخراج امن آبجکت Thumbnail (برای پاسخ‌های API)
 */
const extractSafeThumbnailObject = (productNode) => {
  if (productNode?.thumbnail?.url) {
    return {
      url: productNode.thumbnail.url,
      alt: productNode.thumbnail.alt || productNode.name || 'Product thumbnail',
    };
  }
  if (productNode?.images?.[0]) {
    return {
      url: productNode.images[0].url,
      alt: productNode.images[0].alt || productNode.name || 'Product image',
    };
  }
  return null;
};

/**
 * تبدیل‌کننده محصول برای لیست
 */
const transformProduct = (productNode, cursor) => {
  if (!productNode) return null;

  const totalStock = productNode.variants?.reduce(
    (total, v) => total + (v.quantityAvailable ?? 0),
    0,
  ) ?? 0;

  const isActuallyAvailable = productNode.isAvailable && totalStock > 0;

  const imageUrl = extractSafeImageUrl(productNode);
  const thumbnail = extractSafeThumbnailObject(productNode);

  return {
    id: productNode.id,
    name: productNode.name,
    slug: productNode.slug,
    rating: productNode.rating,
    price: productNode.pricing?.priceRange?.start?.gross?.amount ?? 0,
    originalPrice: productNode.pricing?.priceRange?.stop?.gross?.amount ?? 0,
    image: imageUrl,
    thumbnail,
    stock: totalStock,
    isAvailable: isActuallyAvailable,
    cursor,
  };
};

/**
 * تبدیل‌کننده محصول برای صفحه جزئیات
 */
const transformProductDetails = (product) => {
  if (!product) return null;

  const priceObj = product.pricing?.priceRange?.start?.gross;

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    rating: product.rating,
    isAvailable: product.isAvailable,

    price: priceObj?.amount ?? 0,
    currency: priceObj?.currency || 'IRR',

    thumbnail: product.thumbnail || { url: product.media?.[0]?.url },
    media: product.media || [],

    attributes: product.attributes?.map((a) => ({
      name: a.attribute.name,
      value: a.values.map((v) => v.name).join(', '),
    })) || [],

    variants: product.variants?.map((v) => ({
      id: v.id,
      name: v.name,
      stock: v.quantityAvailable,
      price: v.pricing?.price?.gross?.amount,
    })) || [],

    category: product.category
      ? {
          id: product.category.id,
          name: product.category.name,
          slug: product.category.slug,
        }
      : null,
  };
};

// ============================================================================
// 3. Services (Cache-Aware, Enterprise-Ready)
// ============================================================================

/**
 * سرویس دریافت لیست محصولات با استراتژی ترکیبی
 */
export const fetchProducts = async (params) => {
  const {
    filter = {},
    sortBy = { field: 'CREATED_AT', direction: 'DESC' },
    first = 20,
    after = null,
  } = params;
  const cacheKey = `products_v2_${JSON.stringify(params)}`;

  const cachedResult = await cacheService.get(cacheKey);
  if (cachedResult) {
    logger.info(`[CACHE HIT] Serving products from cache.`);
    return cachedResult;
  }

  logger.info(`[FETCH] Fetching products list.`);

  // --- بخش PostgreSQL (فیلترینگ پیشرفته) ---
  const postgresQuery = {};
  const saleorFilter = { ...filter };

  if (saleorFilter.dynamicAttributes) {
    for (const [key, value] of Object.entries(saleorFilter.dynamicAttributes)) {
      if (value) postgresQuery[key] = value;
    }
    delete saleorFilter.dynamicAttributes;
  }

  if (Object.keys(postgresQuery).length > 0) {
    logger.info(`[POSTGRES FILTER] Querying metadata...`);

    const allMetadata = await productMetadataRepository.findAll();
    const matchingMetadata = allMetadata.filter((item) => {
      if (!item.attributes) return false;
      return Object.entries(postgresQuery).every(([key, value]) => {
        return item.attributes[key] === value;
      });
    });

    if (matchingMetadata.length === 0) {
      return {
        success: true,
        data: { products: [], pageInfo: { hasNextPage: false, endCursor: null } },
      };
    }
    saleorFilter.ids = matchingMetadata.map((meta) => meta.saleorId);
  }

  // --- دریافت از Saleor ---
  try {
    const variables = {
      first,
      after,
      sortBy,
      filter: saleorFilter,
      channel: 'default-channel',
    };
    const response = await executeGraphQL(PRODUCTS_QUERY, variables);

    if (response.errors) {
      logger.error('[Service] GraphQL errors:', response.errors);
      throw new Error('Error fetching products from Saleor.');
    }

    const pageInfo = response.data.products.pageInfo;
    const products = response.data.products.edges.map((edge) =>
      transformProduct(edge.node, edge.cursor),
    );

    const result = { success: true, data: { products, pageInfo } };
    await cacheService.set(cacheKey, result, 300); // 5 minutes TTL
    return result;
  } catch (error) {
    logger.error(`[ERROR] fetchProducts service:`, error);
    throw new Error('Internal server error while fetching products.');
  }
};

/**
 * سرویس دریافت جزئیات یک محصول خاص بر اساس Slug
 */
export const fetchProductDetails = async (slug, channel = 'default-channel') => {
  const cacheKey = `product_single_${slug}_${channel}`;
  const cached = await cacheService.get(cacheKey);

  if (cached) {
    logger.info(`[CACHE HIT] Serving single product: ${slug}`);
    return cached;
  }

  logger.info(`[FETCH] Fetching product details for: ${slug}`);

  try {
    const response = await executeGraphQL(PRODUCT_DETAILS_QUERY, {
      slug,
      channel,
    });

    if (response.errors || !response.data || !response.data.product) {
      logger.warn(`[FETCH] Product not found in Saleor: ${slug}`);
      return null;
    }

    const product = transformProductDetails(response.data.product);
    await cacheService.set(cacheKey, product, 300); // 5 minutes TTL
    return product;
  } catch (error) {
    logger.error(`[ERROR] fetchProductDetails for ${slug}:`, error);
    throw error;
  }
};