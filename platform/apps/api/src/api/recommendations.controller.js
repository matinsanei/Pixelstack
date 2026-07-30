import * as recommendationService from '../services/recommendations.service.js';

export const getRelatedProducts = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const products = await recommendationService.fetchRelatedProducts(productId);
    res.status(200).json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};

export const getBundleProducts = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const products = await recommendationService.fetchBundleProducts(productId);
    res.status(200).json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};

export const getSuggestedProducts = async (req, res, next) => {
  try {
    const products = await recommendationService.fetchSuggestedProducts();
    res.status(200).json({ success: true, data: products });
  } catch (error) {
    next(error);
  }
};
