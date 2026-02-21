// File: apps/api/src/api/suggestions.controller.js

// Both recommendation services are imported here: the new personalization service
// and the legacy product-based recommendations service.
import { getSuggestionsForUser } from '@ghaem-plastic/identity-logic/core/recommendation.service.js';
import * as productSuggestions from '../services/recommendations.service.js'; // legacy product suggestion service
import { logger } from '../utils/logger.js';

export const handleGetPersonalizedSuggestions = async (req, res, next) => {
  try {
    const userId = req.user.userId;
    logger.info(`[Suggestions] Orchestrator started for user: ${userId}`);

    // Step 1: ask the personalization service for a suggestion plan
    const suggestionPlan = await getSuggestionsForUser(userId);
    
    let products = [];

    // Step 2: based on the plan, call the appropriate product service to fetch real products
    switch (suggestionPlan.type) {
      case 'newest_products':
        logger.info(`[Suggestions] Plan is 'newest_products'. Fetching from Saleor.`);
        products = await productSuggestions.fetchSuggestedProducts();
        break;
      
      // Add other plan types here in the future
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