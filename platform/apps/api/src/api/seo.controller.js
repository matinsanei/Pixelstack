// Import required services. We fetch data from Saleor rather than local models.
import { getProductByIdForSeo, getArticleBySlugForSeo } from '../services/saleor.client.js';
import { logger } from '../utils/logger.js';
import redisClient from '../config/redis.js';
import { NotFoundError, BadRequestError } from '../utils/customErrors.js';

/**
 * @description Generates and returns structured data (JSON-LD) for SEO purposes.
 * @route GET /api/seo/structured-data?type=product&id=...
 */
export const handleGetStructuredData = async (req, res, next) => {
  try {
    const { type, id } = req.query;

    // 1) Check cache first to avoid duplicate requests to Saleor or the DB
    const cacheKey = `structured-data:${type}:${id}`;
    const cachedData = await redisClient.get(cacheKey);
    if (cachedData) {
      logger.info(`Serving cached structured data for ${cacheKey}`);
      // Cached data is stored as a string, so parse it before returning
      return res.status(200).json({ success: true, data: JSON.parse(cachedData) });
    }

    let item;
    // 2) Fetch the underlying item from the appropriate external service
    switch (type) {
      case 'product':
        item = await getProductByIdForSeo(id);
        if (!item) throw new NotFoundError('Product not found in the external service (Saleor)');
        break;
      
      case 'article':
        // Not implemented yet — placeholder for fetching article structured data
        // item = await getArticleBySlugForSeo(id);
        // if (!item) throw new NotFoundError('Article not found');
        // break;
        throw new BadRequestError('Article type is not yet implemented.');

      default:
        throw new BadRequestError('Unsupported structured data type');
    }

    let structuredData;
    // 3) Build the JSON-LD object based on the fetched data and requested type
    if (type === 'product') {
      structuredData = {
        '@context': 'https://schema.org/',
        '@type': 'Product',
        name: item.name,
        image: item.imageUrl,
        description: item.description,
        brand: {
          '@type': 'Brand',
          name: 'PixelStack', // Your brand name
        },
        // Only add `offers` if the product has a price
        offers: item.price ? {
          '@type': 'Offer',
          url: `https://yoursite.com/product/${item.slug}`, // canonical product page URL
          priceCurrency: item.currency || 'IRR',
          price: item.price,
          availability: 'https://schema.org/InStock', // This should come from Saleor
          itemCondition: 'https://schema.org/NewCondition',
        } : undefined, // if no price, omit the offers block entirely
      };
    }
    // ... you can add 'article' logic here in the future

    // 4) Remove `undefined` fields by serializing/deserializing — keeps JSON-LD clean
    structuredData = JSON.parse(JSON.stringify(structuredData));

    // 5) Cache the generated JSON-LD in Redis for 1 hour to speed up subsequent requests
    await redisClient.set(cacheKey, JSON.stringify(structuredData), {
      EX: 3600,
    });

    logger.info(`Generated and cached new structured data for ${cacheKey}`);
    res.status(200).json({ success: true, data: structuredData });

  } catch (error) {
    // 6) Forward all errors to the centralized error handler
    logger.error(`Error generating structured data: ${error.message}`);
    next(error);
  }
};