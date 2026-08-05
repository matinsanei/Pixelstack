// src/api/seo.controller.js
import { getProductForSeo } from '../services/seo.service.js'; // جایگزین GraphQL
import { logger } from '../utils/logger.js';
import redisClient from '../config/redis.js';
import { NotFoundError, BadRequestError } from '../utils/ApiError.js';

export const handleGetStructuredData = async (req, res, next) => {
  try {
    const { type, id } = req.query;

    // ۱. بررسی کش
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
        item = await getProductForSeo(id); // 👈 از View می‌خوانیم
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
            url: `https://${process.env.DOMAIN_NAME || ''}/product/${item.slug}`,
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
          name: process.env.COMPANY_NAME || 'PixelStack',
          url: process.env.COMPANY_URL || (process.env.DOMAIN_NAME ? `https://${process.env.DOMAIN_NAME}` : ''),
          logo: process.env.COMPANY_LOGO_URL || (process.env.DOMAIN_NAME ? `https://${process.env.DOMAIN_NAME}/logo.png` : ''),
          description: process.env.COMPANY_DESCRIPTION || 'PixelStack Enterprise DXP Platform',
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

    // حذف undefined
    structuredData = JSON.parse(JSON.stringify(structuredData));

    await redisClient.set(cacheKey, JSON.stringify(structuredData), { EX: 3600 });
    logger.info(`[SEO] Generated structured data for ${cacheKey}`);
    res.status(200).json({ success: true, data: structuredData });

  } catch (error) {
    next(error);
  }
};