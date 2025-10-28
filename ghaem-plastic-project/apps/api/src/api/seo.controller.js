// ✅ ایمپورت کردن سرویس‌های لازم
// دیگر از مدل‌های محلی استفاده نمی‌کنیم، بلکه از سرویس Saleor برای گرفتن داده استفاده می‌کنیم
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

    // ۱. ابتدا کش را چک می‌کنیم تا از درخواست‌های تکراری به دیتابیس یا Saleor جلوگیری کنیم
    const cacheKey = `structured-data:${type}:${id}`;
    const cachedData = await redisClient.get(cacheKey);
    if (cachedData) {
      logger.info(`Serving cached structured data for ${cacheKey}`);
      // داده‌های کش شده به صورت رشته هستند، پس باید آن‌ها را به JSON تبدیل کنیم
      return res.status(200).json({ success: true, data: JSON.parse(cachedData) });
    }

    let item;
    // ۲. بر اساس نوع درخواست، داده‌ها را از سرویس مربوطه واکشی می‌کنیم
    switch (type) {
      case 'product':
        item = await getProductByIdForSeo(id);
        if (!item) throw new NotFoundError('Product not found in the external service (Saleor)');
        break;
      
      case 'article':
        // این بخش برای آینده آماده است
        // item = await getArticleBySlugForSeo(id);
        // if (!item) throw new NotFoundError('Article not found');
        // break;
        throw new BadRequestError('Article type is not yet implemented.');

      default:
        throw new BadRequestError('Unsupported structured data type');
    }

    let structuredData;
    // ۳. آبجکت JSON-LD را بر اساس نوع و داده‌های واکشی شده می‌سازیم
    if (type === 'product') {
      structuredData = {
        '@context': 'https://schema.org/',
        '@type': 'Product',
        name: item.name,
        image: item.imageUrl,
        description: item.description,
        brand: {
          '@type': 'Brand',
          name: 'IgniteStack', // نام برند شما
        },
        // فقط در صورتی که محصول قیمت داشته باشد، بخش offers را اضافه می‌کنیم
        offers: item.price ? {
          '@type': 'Offer',
          url: `https://yoursite.com/product/${item.slug}`, // آدرس کامل صفحه محصول
          priceCurrency: item.currency || 'IRR',
          price: item.price,
          availability: 'https://schema.org/InStock', // این را باید از Saleor بگیری
          itemCondition: 'https://schema.org/NewCondition',
        } : undefined, // اگر قیمت نبود، این فیلد کلا حذف می‌شود
      };
    }
    // ... می‌توانید منطق ساخت داده برای 'article' را در اینجا اضافه کنید

    // ۴. با این تکنیک، تمام فیلدهایی که مقدارشان undefined است، از آبجکت نهایی حذف می‌شوند
    // این کار برای داشتن یک JSON-LD کاملاً معتبر و تمیز ضروری است
    structuredData = JSON.parse(JSON.stringify(structuredData));

    // ۵. نتیجه نهایی را در Redis برای ۱ ساعت (۳۶۰۰ ثانیه) کش می‌کنیم
    await redisClient.set(cacheKey, JSON.stringify(structuredData), {
      EX: 3600,
    });

    logger.info(`Generated and cached new structured data for ${cacheKey}`);
    res.status(200).json({ success: true, data: structuredData });

  } catch (error) {
    // ۶. تمام خطاها به صورت متمرکز به errorHandler شما ارسال می‌شوند
    logger.error(`Error generating structured data: ${error.message}`);
    next(error);
  }
};