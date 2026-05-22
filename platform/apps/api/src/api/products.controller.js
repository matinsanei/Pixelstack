// src/api/products.controller.js
import { searchProducts } from '../services/productsSearch.service.js';
import { fetchProductDetails } from '../services/products.service.js'; // سرویس قدیمی برای جزئیات

export const getProducts = async (req, res, next) => {
  try {
    const params = req.body;
    const result = await searchProducts(params);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export const getProductBySlug = async (req, res, next) => {
  try {
    const { slug } = req.params;
    const { channel } = req.query;
    const product = await fetchProductDetails(slug, channel);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.status(200).json(product);
  } catch (error) {
    next(error);
  }
};