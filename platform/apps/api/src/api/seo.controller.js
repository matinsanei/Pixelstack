// src/api/seo.controller.js
import { getProductForSeo } from '../services/seo.service.js'; // Replaces GraphQL
import { logger } from '../utils/logger.js';
import redisClient from '../config/redis.js';
import { NotFoundError, BadRequestError } from '../utils/ApiError.js';
import { paymentUrls, companyInfo } from '../config/shop-settings.js';

// Fleet: brand + storefront base resolve per request's shop.
const shopFrontend = () =>
  paymentUrls().frontendUrl || `https://${process.env.DOMAIN_NAME || ''}`;
const shopCompany = () => companyInfo();

export const handleGetStructuredData = async (req, res, next) => {
  try {
    const { type, id } = req.query;

    // 1. Check the cache
    const cacheKey = `structured-data:${type}:${id || 'org'}`;
    const cachedData = await redisClient.get(cacheKey);
    if (cachedData) {
      logger.info(`[SEO] Cache hit for ${cacheKey}`);
      return res.status(200).json({ success: true, data: JSON.parse(cachedData) });
    }

    let item;
    let structuredData;

    switch (type) {
      case 'product':
        if (!id) throw new BadRequestError('ID is required for product structured data');
        item = await getProductForSeo(id); // Reads from the materialized view
        if (!item) throw new NotFoundError('Product not found');
        structuredData = {
          '@context': 'https://schema.org/',
          '@type': 'Product',
          name: item.name,
          image: item.imageUrl,
          description: item.description,
          brand: { '@type': 'Brand', name: 'PixelStack' },
          offers: item.price ? {
            '@type': 'Offer',
            url: `${shopFrontend()}/product/${item.slug}`,
            priceCurrency: item.currency,
            price: item.price,
            availability: 'https://schema.org/InStock',
            itemCondition: 'https://schema.org/NewCondition',
          } : undefined,
        };
        break;

      case 'organization':
        structuredData = {
          '@context': 'https://schema.org/',
          '@type': 'Organization',
          name: shopCompany().name || 'PixelStack',
          url: shopCompany().url || `${shopFrontend()}`,
          logo: shopCompany().logoUrl || `${shopFrontend()}/logo.png`,
          description: shopCompany().description || 'PixelStack Enterprise DXP Platform',
          contactPoint: {
            '@type': 'ContactPoint',
            contactType: 'customer service',
            availableLanguage: ['fa', 'en'],
          },
        };
        break;

      default:
        throw new BadRequestError('Unsupported structured data type');
    }

    // Strip undefined
    structuredData = JSON.parse(JSON.stringify(structuredData));

    await redisClient.set(cacheKey, JSON.stringify(structuredData), { EX: 3600 });
    logger.info(`[SEO] Generated structured data for ${cacheKey}`);
    res.status(200).json({ success: true, data: structuredData });

  } catch (error) {
    next(error);
  }
};
