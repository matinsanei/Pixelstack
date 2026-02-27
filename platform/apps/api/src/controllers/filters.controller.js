// Filters controller (file: src/api/filters.controller.js)

import * as filterService from '../services/filters.service.js'; // Check the service import path

export const getFiltersMetadata = async (req, res, next) => {
  try {
    // Change: send `req.body.currentFilters` to the service
    const metadata = await filterService.fetchFiltersMetadata(req.body.currentFilters || {});
    res.status(200).json({ success: true, data: metadata });
  } catch (error) {
    // Forward the error to the central error handler
    next(error);
  }
};