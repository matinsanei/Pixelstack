import NodeCache from 'node-cache';
import { logger } from '../utils/logger.js';
import { executeGraphQL } from './saleor.client.js';
import { SALEOR_MEDIA_URL } from '../config/index.js'; // ۱. ایمپورت آدرس پایه

const ALWAYS_ARRAY_SLUGS = ['linked_buttons', 'featured_products'];
const layoutCache = new NodeCache({ stdTTL: 600 });

// کوئری‌های GraphQL
const GET_STRUCTURE_QUERY = `
  query GetStructureByMenuSlug($slug: String!) {
    menu(slug: $slug) {
      items {
        id
        page {
          id
          pageType { name }
          attributes {
            attribute { slug }
            values { name reference file { url } value plainText }
          }
        }
      }
    }
  }
`;
const GET_REFERENCED_DATA_QUERY = `
  query GetReferencedData($productIds: [ID!], $pageIds: [ID!]) {
    products(first: 25, filter: { ids: $productIds }) {
      edges { node { __typename id name slug thumbnail { url alt } pricing { priceRange { start { gross { amount currency } } } } } }
    }
    pages(first: 25, filter: { ids: $pageIds }) {
      edges { node { __typename id slug attributes { attribute { slug } values { name value plainText } } } }
    }
  }
`;

const parseGid = (gid) => {
  try {
    if (typeof gid !== 'string' || gid.trim() === '') return null;
    const decoded = Buffer.from(gid, 'base64').toString('utf-8');
    const parts = decoded.split(':');
    if (parts.length < 2) return null;
    return { type: parts[0], id: gid };
  } catch (e) {
    logger.error(`[ERROR] Could not parse GID: "${gid}"`, e);
    return null;
  }
};

const transformAttributesAndCollectRefs = (attributes, refCollector) => {
  const data = {};
  if (!attributes) return data;
  attributes.forEach(attr => {
    const slug = attr.attribute.slug;
    const values = attr.values.map(valueNode => {
      // ==================== ۲. تغییر اصلی اینجاست ====================
      // اگر مقدار یک فایل بود، آدرس کامل آن را بساز
      if (valueNode.file && valueNode.file.url) {
        // Saleor گاهی اوقات /media/ را در url قرار می‌دهد، پس چک می‌کنیم
        const finalUrl = valueNode.file.url.startsWith('http') 
          ? valueNode.file.url 
          : `${SALEOR_MEDIA_URL}${valueNode.file.url.replace('/media/', '')}`;
        return finalUrl;
      }
      // =============================================================
      if (valueNode.reference) {
        refCollector.add(valueNode.reference);
        return valueNode.reference;
      }
      return valueNode.plainText ?? valueNode.name;
    });
    data[slug] = values.length === 1 ? values[0] : values;
  });
  return data;
};

const fetchAllReferencedData = async (references) => {
  if (references.size === 0) return {};

  const groupedIds = { productIds: [], pageIds: [] };
  references.forEach(gid => {
    const parsed = parseGid(gid);
    if (parsed) {
      if (parsed.type === 'Product') groupedIds.productIds.push(parsed.id);
      if (parsed.type === 'Page') groupedIds.pageIds.push(parsed.id);
    }
  });

  if (groupedIds.productIds.length === 0 && groupedIds.pageIds.length === 0) return {};

  const response = await executeGraphQL(GET_REFERENCED_DATA_QUERY, groupedIds);
  const resolvedDataMap = {};

  response.data?.products?.edges?.forEach(edge => {
    const product = edge.node;
    resolvedDataMap[product.id] = {
      id: product.id,
      name: product.name,
      slug: product.slug,
      thumbnail: product.thumbnail?.url,
      price: product.pricing?.priceRange?.start?.gross?.amount
    };
  });

  response.data?.pages?.edges?.forEach(edge => {
    const page = edge.node;
    const attrs = transformAttributesAndCollectRefs(page.attributes, new Set());
    resolvedDataMap[page.id] = {
      text: attrs.cta_text || page.name,
      link: attrs.cta_link || page.slug
    };
  });

  return resolvedDataMap;
};

const stitchData = (layout, resolvedDataMap) => {
  return layout.map(section => {
    const stitchedData = { ...section.data };
    for (const key in stitchedData) {
      const value = stitchedData[key];
      if (Array.isArray(value)) {
        stitchedData[key] = value.map(gid => resolvedDataMap[gid] || { text: gid, link: '#' });
      } else if (typeof value === 'string' && (value.startsWith('UHJvZHVjd') || value.startsWith('UGFnZ'))) {
        stitchedData[key] = resolvedDataMap[value] || null;
      }
    }
    return { ...section, data: stitchedData };
  });
};

const flattenLayoutData = (layout) => {
  return layout.map(section => {
    const flattenedData = { ...section.data };
    for (const key in flattenedData) {
      const value = flattenedData[key];
      if (key === 'linked_buttons' && Array.isArray(value)) {
        flattenedData[key] = value.map(button => ({
          text: button.text,
          link: button.link
        }));
      } else if (key === 'featured_products') {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          flattenedData[key] = [{
            id: value.id,
            name: value.name,
            slug: value.slug,
            thumbnail: value.thumbnail,
            price: value.price || null
          }];
        } else if (Array.isArray(value)) {
          flattenedData[key] = value.map(item => ({
            id: item.id,
            name: item.name,
            slug: item.slug,
            thumbnail: item.thumbnail,
            price: item.price || null
          }));
        } else {
          flattenedData[key] = [];
        }
      }
    }
    return { ...section, data: flattenedData };
  });
};

export const fetchPageLayout = async (pageSlug) => {
  const cacheKey = `layout_v_debug_final_${pageSlug}`;
  const cachedLayout = layoutCache.get(cacheKey);
  if (cachedLayout) return cachedLayout.layout;

  try {
    const structureResponse = await executeGraphQL(GET_STRUCTURE_QUERY, { slug: pageSlug });
    const menuItems = structureResponse.data?.menu?.items;
    if (!menuItems) throw new Error(`Menu with slug "${pageSlug}" not found.`);

    const allReferences = new Set();
    const initialLayout = menuItems.map(item => {
      if (!item.page) return null;

      const data = transformAttributesAndCollectRefs(item.page.attributes, allReferences);
      const componentKey = data.component_key || 'UnknownComponent';

      return {
        id: item.page.id,
        component: componentKey,
        data: data,
      };
    }).filter(Boolean);

    const resolvedDataMap = await fetchAllReferencedData(allReferences);
    const stitchedLayout = stitchData(initialLayout, resolvedDataMap);
    const finalLayout = flattenLayoutData(stitchedLayout);

    layoutCache.set(cacheKey, { success: true, layout: finalLayout });
    return finalLayout;
  } catch (error) {
    logger.error(`[FATAL ERROR] An unexpected error occurred in fetchPageLayout for slug "${pageSlug}":`, error);
    throw new Error('An internal server error occurred.');
  }
};