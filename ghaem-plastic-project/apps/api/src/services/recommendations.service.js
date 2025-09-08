import { executeGraphQL } from './saleor.client.js';
import { logger } from '../utils/logger.js';

// ۱. تعریف یک فرگمنت برای جلوگیری از تکرار کد و رفع باگ‌ها
const ProductCardFragment = `
  fragment ProductCardFragment on Product {
    id
    name
    slug
    isAvailable
    rating
    category { name, slug }
    pricing {
      priceRange {
        start { gross { amount } }
        stop { gross { amount } }
      }
    }
    thumbnail(size: 256) { # ۲. استفاده از thumbnail به جای media
      url
      alt
    }
    variants {
      quantityAvailable
    }
  }
`;

const transformProduct = (productNode) => {
  if (!productNode) return null;
  const totalStock = productNode.variants?.reduce((total, v) => total + (v.quantityAvailable ?? 0), 0) ?? 0;
  return {
    id: productNode.id,
    name: productNode.name,
    slug: productNode.slug,
    price: productNode.pricing?.priceRange?.start?.gross?.amount,
    originalPrice: productNode.pricing?.priceRange?.stop?.gross?.amount,
    image: productNode.thumbnail?.url, // ۳. اصلاح فیلد تصویر
    stock: totalStock,
    isAvailable: productNode.isAvailable && totalStock > 0,
    category: productNode.category?.name,
    rating: productNode.rating || 4.5,
    reviewCount: 20, // Mock for now
  };
};

// ۴. کوئری‌ها با استفاده از فرگمنت اصلاح شدند
const GET_PRODUCT_CATEGORY_QUERY = `
  query GetProductCategory($productId: ID!, $channel: String!) {
    product(id: $productId, channel: $channel) {
      category {
        id
      }
    }
  }
`;

const GET_RELATED_PRODUCTS_QUERY = `
  ${ProductCardFragment}
  query GetRelatedProducts($categoryId: ID!, $channel: String!) {
    products(
      first: 10,
      channel: $channel,
      filter: { categories: [$categoryId], stockAvailability: IN_STOCK, isPublished: true }
    ) {
      edges {
        node {
          ...ProductCardFragment
        }
      }
    }
  }
`;

const GET_SUGGESTED_PRODUCTS_QUERY = `
  ${ProductCardFragment}
  query GetSuggestedProducts($channel: String!) {
    products(
      first: 10,
      channel: $channel,
      sortBy: { field: DATE, direction: DESC },
      filter: { stockAvailability: IN_STOCK, isPublished: true }
    ) {
      edges {
        node {
          ...ProductCardFragment
        }
      }
    }
  }
`;

// ۵. منطق fetchRelatedProducts کاملا داینامیک شد
export const fetchRelatedProducts = async (productId) => {
  const channel = 'default-channel';
  // مرحله اول: پیدا کردن دسته‌بندی محصول فعلی
  const categoryResponse = await executeGraphQL(GET_PRODUCT_CATEGORY_QUERY, { productId, channel });
  const categoryId = categoryResponse.data?.product?.category?.id;

  if (!categoryId) {
    logger.warn(`Could not find a category for product ID: ${productId}. Returning empty array.`);
    return [];
  }

  // مرحله دوم: پیدا کردن محصولات دیگر در همان دسته‌بندی
  const relatedResponse = await executeGraphQL(GET_RELATED_PRODUCTS_QUERY, { categoryId, channel });

  return relatedResponse.data.products.edges
    .map(edge => transformProduct(edge.node))
    .filter(p => p.id !== productId); // ۶. محصول فعلی از لیست نهایی حذف می‌شود
};

export const fetchSuggestedProducts = async () => {
  const response = await executeGraphQL(GET_SUGGESTED_PRODUCTS_QUERY, { channel: 'default-channel' });
  return response.data.products.edges.map(edge => transformProduct(edge.node));
};