// مسیر: apps/api/src/services/products.service.js

import NodeCache from 'node-cache';
import { logger } from '../utils/logger.js';
import { executeGraphQL } from './saleor.client.js';
import { productMetadataRepository } from '../repositories/productMetadata.repository.js';

const productCache = new NodeCache({ stdTTL: 300 }); // کش ۵ دقیقه‌ای

// ============================================================================
//  GraphQL Queries
// ============================================================================

// 1. کوئری لیست محصولات (قدیمی - برای لیست و فیلتر)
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
          variants {
            quantityAvailable
          }
        }
      }
    }
  }
`;

// 2. کوئری جزئیات محصول تکی (جدید - برای صفحه محصول) 👇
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
//  Data Transformers
// ============================================================================

// تبدیل کننده دیتای لیست محصولات
const transformProduct = (productNode, cursor) => {
  if (!productNode) return null;
  const totalStock = productNode.variants?.reduce((total, v) => total + (v.quantityAvailable ?? 0), 0) ?? 0;
  const isActuallyAvailable = productNode.isAvailable && totalStock > 0;
  
  // استفاده از تصویر اصلی با کیفیت بالا (بجای thumbnail_256)
  const firstImage = productNode.images?.[0];
  let imageUrl = firstImage?.url || null;
  
  // تبدیل thumbnail_256 به تصویر اصلی برای کیفیت بالاتر
  if (imageUrl && imageUrl.includes('thumbnail_256')) {
    imageUrl = imageUrl.replace('/thumbnails/products/', '/products/').replace(/_thumbnail_256/, '');
  }

  return {
    id: productNode.id,
    name: productNode.name,
    slug: productNode.slug,
    rating: productNode.rating,
    price: productNode.pricing?.priceRange?.start?.gross?.amount ?? 0,
    originalPrice: productNode.pricing?.priceRange?.stop?.gross?.amount ?? 0,
    image: imageUrl,
    thumbnail: firstImage ? { url: imageUrl, alt: firstImage.alt || productNode.name } : null,
    stock: totalStock,
    isAvailable: isActuallyAvailable,
    cursor, 
  };
};

// تبدیل کننده دیتای محصول تکی (برای صفحه محصول) 👇
const transformProductDetails = (product) => {
  if (!product) return null;

  const priceObj = product.pricing?.priceRange?.start?.gross;
  
  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description, // این معمولا جیسون رشته‌ایه
    seoTitle: product.seoTitle,
    seoDescription: product.seoDescription,
    rating: product.rating,
    isAvailable: product.isAvailable,
    
    // قیمت
    price: priceObj?.amount ?? 0,
    currency: priceObj?.currency || 'IRR',
    
    // تصاویر - از Saleor به صورت مستقیم
    thumbnail: product.thumbnail || { url: product.media?.[0]?.url },
    media: product.media || [],

    // ویژگی‌ها و متغیرها
    attributes: product.attributes?.map(a => ({
        name: a.attribute.name,
        value: a.values.map(v => v.name).join(', ')
    })) || [],
    variants: product.variants?.map(v => ({
        id: v.id,
        name: v.name,
        stock: v.quantityAvailable,
        price: v.pricing?.price?.gross?.amount
    })) || [],
    
    category: product.category ? {
        id: product.category.id,
        name: product.category.name,
        slug: product.category.slug
    } : null
  };
};

// ============================================================================
//  Services
// ============================================================================

/**
 * سرویس دریافت لیست محصولات با استراتژی ترکیبی (MangoDB Filter + Saleor)
 */
export const fetchProducts = async (params) => {
  const { filter = {}, sortBy = { field: 'CREATED_AT', direction: 'DESC' }, first = 20, after = null } = params;
  const cacheKey = `products_v2_${JSON.stringify(params)}`;
  
  const cachedResult = productCache.get(cacheKey);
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
    
    // دریافت تمام metadata و فیلتر کردن
    const allMetadata = await productMetadataRepository.findAll();
    const matchingMetadata = allMetadata.filter(item => {
      if (!item.attributes) return false;
      
      // بررسی تطابق همه فیلترها
      return Object.entries(postgresQuery).every(([key, value]) => {
        return item.attributes[key] === value;
      });
    });
    
    if (matchingMetadata.length === 0) {
      return { success: true, data: { products: [], pageInfo: { hasNextPage: false, endCursor: null } } };
    }
    saleorFilter.ids = matchingMetadata.map(meta => meta.saleorId);
  }

  // --- دریافت از سالوور ---
  try {
    const variables = { first, after, sortBy, filter: saleorFilter, channel: 'default-channel' };
    const response = await executeGraphQL(PRODUCTS_QUERY, variables);

    if (response.errors) {
      logger.error('[Service] GraphQL errors:', response.errors);
      throw new Error('Error fetching products from Saleor.');
    }

    const pageInfo = response.data.products.pageInfo;
    const products = response.data.products.edges.map(edge => transformProduct(edge.node, edge.cursor));
    
    const result = { success: true, data: { products, pageInfo } };
    productCache.set(cacheKey, result);
    return result;

  } catch (error) {
    logger.error(`[ERROR] fetchProducts service:`, error);
    throw new Error('Internal server error while fetching products.');
  }
};


/**
 * ✅ سرویس جدید: دریافت جزئیات یک محصول خاص بر اساس Slug
 */
export const fetchProductDetails = async (slug, channel = 'default-channel') => {
    // کش جداگانه برای هر محصول
    const cacheKey = `product_single_${slug}_${channel}`;
    const cached = productCache.get(cacheKey);
    
    if (cached) {
        logger.info(`[CACHE HIT] Serving single product: ${slug}`);
        return cached;
    }

    logger.info(`[FETCH] Fetching product details for: ${slug}`);

    try {
        const response = await executeGraphQL(PRODUCT_DETAILS_QUERY, { slug, channel });

        // بررسی اینکه محصول پیدا شده یا نه
        if (response.errors || !response.data || !response.data.product) {
            logger.warn(`[FETCH] Product not found in Saleor: ${slug}`);
            return null;
        }

        const product = transformProductDetails(response.data.product);
        
        // ذخیره در کش
        productCache.set(cacheKey, product);
        return product;

    } catch (error) {
        logger.error(`[ERROR] fetchProductDetails for ${slug}:`, error);
        throw error;
    }
};