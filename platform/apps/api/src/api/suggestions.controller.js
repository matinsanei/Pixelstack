// src/api/suggestions.controller.js
import { getSuggestionsForUser } from '../services/personalization.service.js'; // 👈 جدید
import * as productSuggestions from '../services/recommendations.service.js'; // همان سرویس قدیمی محصولات
import { logger } from '../utils/logger.js';

export const handleGetPersonalizedSuggestions = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    logger.info(`[Suggestions] Orchestrator started for user: ${userId}`);

    const suggestionPlan = await getSuggestionsForUser(userId);
    
    let products = [];

    switch (suggestionPlan.type) {
      case 'newest_products':
        logger.info(`[Suggestions] Plan is 'newest_products'. Fetching from Saleor.`);
        products = await productSuggestions.fetchSuggestedProducts();
        break;
      
      default:
        logger.warn(`[Suggestions] Unknown plan type: ${suggestionPlan.type}. Falling back to newest products.`);
        products = await productSuggestions.fetchSuggestedProducts();
    }

    res.status(200).json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};