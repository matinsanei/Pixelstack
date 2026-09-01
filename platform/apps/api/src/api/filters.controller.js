import { fetchFiltersFromView } from '../services/filters.service.js';

export const getFiltersMetadata = async (req, res, next) => {
  try {
    const currentFilters = req.body?.currentFilters || req.body?.filters || {};
    // Normalize: frontend sends { categories: [{id, name}] } or { categories: ["Q..."] }
    const normalized = {
      categories: Array.isArray(currentFilters.categories)
        ? currentFilters.categories.map((c: any) => (typeof c === 'string' ? c : c.id || c))
        : [],
    };
    const result = await fetchFiltersFromView(normalized);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};