// File: src/api/filters.controller.js

import * as filterService from '../services/filters.service.js'; // Make sure the service path is correct

export const getFiltersMetadata = async (req, res, next) => {
  try {
    const metadata = await filterService.fetchFiltersMetadata(req.body?.currentFilters || {});
    // Even if `dynamicAttributes` is empty, return a consistent metadata shape
    res.status(200).json({ 
      success: true, 
      data: metadata || { categories: [], priceRange: { min: 0, max: 0 }, dynamicAttributes: {} }
    });
  } catch (error) {
    // Forward the error to the global error handler
    next(error);
  }
};