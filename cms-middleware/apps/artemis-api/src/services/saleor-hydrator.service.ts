/**
 * @fileoverview Saleor Product Hydration Service
 * @module services/saleor-hydrator
 * 
 * Auto-hydrates Artemis elements marked as ProductSource with real Saleor data
 * Fetches Price, Stock, Images from Saleor GraphQL API and injects into {{product.X}} variables
 */

import { logger } from '../config/logger.js';

const SALEOR_API_URL = process.env.SALEOR_API_URL || 'http://api-saleor.pixelstack.cloud/graphql/';
const SALEOR_CHANNEL = process.env.SALEOR_CHANNEL || 'default-channel';

export interface ProductData {
  id: string;
  name: string;
  slug: string;
  description?: string;
  pricing: {
    price: number;
    currency: string;
    discountedPrice?: number;
  };
  thumbnail?: {
    url: string;
    alt: string;
  };
  images: Array<{
    url: string;
    alt: string;
  }>;
  availability: {
    available: boolean;
    quantityAvailable: number | null;
  };
  category?: {
    id: string;
    name: string;
    slug: string;
  };
  attributes: Array<{
    attribute: { name: string; slug: string };
    values: Array<{ name: string; slug: string }>;
  }>;
}

export interface HydrationMapping {
  elementId: string;
  productId?: string;
  productSlug?: string;
  categorySlug?: string;
  variables: string[]; // List of {{product.X}} variables to replace
}

class SaleorHydratorService {
  private cache: Map<string, { data: ProductData; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  /**
   * Fetch product data from Saleor GraphQL API
   */
  async fetchProduct(productId?: string, productSlug?: string): Promise<ProductData | null> {
    const cacheKey = productId || productSlug || '';
    
    // Check cache first
    const cached = this.cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      logger.debug({ cacheKey }, 'Product data cache hit');
      return cached.data;
    }

    try {
      const query = `
        query GetProduct($id: ID, $slug: String, $channel: String!) {
          product(id: $id, slug: $slug, channel: $channel) {
            id
            name
            slug
            description
            thumbnail {
              url
              alt
            }
            media {
              url
              alt
            }
            pricing {
              priceRange {
                start {
                  gross {
                    amount
                    currency
                  }
                }
              }
              discount {
                gross {
                  amount
                }
              }
            }
            defaultVariant {
              id
              quantityAvailable
            }
            category {
              id
              name
              slug
            }
            attributes {
              attribute {
                name
                slug
              }
              values {
                name
                slug
              }
            }
          }
        }
      `;

      const variables = {
        id: productId,
        slug: productSlug,
        channel: SALEOR_CHANNEL
      };

      const response = await fetch(SALEOR_API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query, variables }),
      });

      if (!response.ok) {
        throw new Error(`Saleor API error: ${response.statusText}`);
      }

      const result = await response.json();
      
      if (result.errors) {
        logger.error({ errors: result.errors }, 'Saleor GraphQL errors');
        return null;
      }

      const product = result.data?.product;
      if (!product) {
        logger.warn({ productId, productSlug }, 'Product not found in Saleor');
        return null;
      }

      // Transform to our format
      const productData: ProductData = {
        id: product.id,
        name: product.name,
        slug: product.slug,
        description: product.description,
        pricing: {
          price: product.pricing.priceRange.start.gross.amount,
          currency: product.pricing.priceRange.start.gross.currency,
          discountedPrice: product.pricing.discount?.gross.amount,
        },
        thumbnail: product.thumbnail ? {
          url: product.thumbnail.url,
          alt: product.thumbnail.alt || product.name,
        } : undefined,
        images: (product.media || []).map((m: any) => ({
          url: m.url,
          alt: m.alt || product.name,
        })),
        availability: {
          available: (product.defaultVariant?.quantityAvailable || 0) > 0,
          quantityAvailable: product.defaultVariant?.quantityAvailable || null,
        },
        category: product.category ? {
          id: product.category.id,
          name: product.category.name,
          slug: product.category.slug,
        } : undefined,
        attributes: product.attributes || [],
      };

      // Cache the result
      this.cache.set(cacheKey, {
        data: productData,
        timestamp: Date.now(),
      });

      logger.info({ 
        productId: productData.id, 
        name: productData.name,
        price: productData.pricing.price 
      }, 'Product data fetched from Saleor');

      return productData;
    } catch (error) {
      logger.error({ error, productId, productSlug }, 'Failed to fetch product from Saleor');
      return null;
    }
  }

  /**
   * Hydrate element with product data
   * Replaces {{product.X}} variables with real Saleor data
   */
  async hydrateElement(element: any, mapping: HydrationMapping): Promise<any> {
    const productData = await this.fetchProduct(mapping.productId, mapping.productSlug);
    
    if (!productData) {
      logger.warn({ 
        elementId: mapping.elementId,
        productId: mapping.productId,
        productSlug: mapping.productSlug 
      }, 'Product data not available for hydration');
      return element;
    }

    // Clone element to avoid mutation
    const hydratedElement = JSON.parse(JSON.stringify(element));

    // Replace variables in all string properties
    const replaceVariables = (obj: any): any => {
      if (typeof obj === 'string') {
        return obj.replace(/\{\{product\.(\w+)\}\}/g, (match, key) => {
          const value = this.getNestedValue(productData, key);
          return value !== undefined ? String(value) : match;
        });
      } else if (Array.isArray(obj)) {
        return obj.map(replaceVariables);
      } else if (obj && typeof obj === 'object') {
        const result: any = {};
        for (const [k, v] of Object.entries(obj)) {
          result[k] = replaceVariables(v);
        }
        return result;
      }
      return obj;
    };

    return replaceVariables(hydratedElement);
  }

  /**
   * Get nested value from object using dot notation
   */
  private getNestedValue(obj: any, path: string): any {
    const keys = path.split('.');
    let current = obj;
    
    for (const key of keys) {
      if (current === null || current === undefined) {
        return undefined;
      }
      current = current[key];
    }
    
    return current;
  }

  /**
   * Hydrate canvas state with product data
   * Processes all elements marked as ProductSource
   */
  async hydrateCanvasState(canvasState: any, mappings: HydrationMapping[]): Promise<any> {
    const hydratedState = JSON.parse(JSON.stringify(canvasState));
    
    // Process all mappings
    for (const mapping of mappings) {
      const element = this.findElementById(hydratedState.elements, mapping.elementId);
      if (element) {
        const hydratedElement = await this.hydrateElement(element, mapping);
        this.replaceElement(hydratedState.elements, mapping.elementId, hydratedElement);
      }
    }

    return hydratedState;
  }

  /**
   * Find element by ID in nested structure
   */
  private findElementById(elements: any[], id: string): any | null {
    for (const element of elements) {
      if (element.id === id) {
        return element;
      }
      if (element.children && Array.isArray(element.children)) {
        const found = this.findElementById(element.children, id);
        if (found) return found;
      }
    }
    return null;
  }

  /**
   * Replace element in nested structure
   */
  private replaceElement(elements: any[], id: string, newElement: any): boolean {
    for (let i = 0; i < elements.length; i++) {
      if (elements[i].id === id) {
        elements[i] = newElement;
        return true;
      }
      if (elements[i].children && Array.isArray(elements[i].children)) {
        if (this.replaceElement(elements[i].children, id, newElement)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Clear cache (useful for testing or manual refresh)
   */
  clearCache() {
    this.cache.clear();
    logger.info('Saleor hydrator cache cleared');
  }
}

export const saleorHydrator = new SaleorHydratorService();
