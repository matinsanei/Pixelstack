// مسیر: apps/api/src/api/suggestions.controller.js

// ✅ هر دو سرویس اینجا ایمپورت می‌شوند
import { getSuggestionsForUser } from '@ghaem-plastic/identity-logic/core/recommendation.service.js';
import * as productSuggestions from '../services/recommendations.service.js'; // سرویس قدیمی
import { logger } from '../utils/logger.js';

export const handleGetPersonalizedSuggestions = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    logger.info(`[Suggestions] Orchestrator started for user: ${userId}`);

    // مرحله ۱: از سرویس شخصی‌سازی "برنامه" را بگیر
    const suggestionPlan = await getSuggestionsForUser(userId);
    
    let products = [];

    // مرحله ۲: بر اساس برنامه، سرویس مناسب را برای گرفتن محصولات واقعی صدا بزن
    switch (suggestionPlan.type) {
      case 'newest_products':
        logger.info(`[Suggestions] Plan is 'newest_products'. Fetching from Saleor.`);
        products = await productSuggestions.fetchSuggestedProducts();
        break;
      
      // در آینده می‌توانید case های دیگری اضافه کنید
      // case 'related_to_category':
      //   products = await productSuggestions.fetchRelatedProducts(suggestionPlan.productId);
      //   break;
        
      default:
        logger.warn(`[Suggestions] Unknown plan type: ${suggestionPlan.type}. Falling back to newest products.`);
        products = await productSuggestions.fetchSuggestedProducts();
    }

    res.status(200).json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};