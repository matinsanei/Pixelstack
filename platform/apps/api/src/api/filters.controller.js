import { fetchFiltersFromView } from '../services/filters.service.js';

export const getFiltersMetadata = async (req, res, next) => {
  try {
    const result = await fetchFiltersFromView();
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};