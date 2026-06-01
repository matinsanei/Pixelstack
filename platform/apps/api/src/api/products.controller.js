// src/api/products.controller.js
import { searchProducts } from '../services/productsSearch.service.js';
import { fetchProductDetails } from '../services/productDetails.service.js';
import { compareProductsService } from '../services/compareProducts.service.js';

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


export const compareProducts = async (req, res, next) => {
  try {
    const idsParam = req.query.ids;
    if (!idsParam) {
      return res.status(400).json({
        success: false,
        message: 'Query parameter "ids" is required (comma-separated).',
      });
    }

    const ids = idsParam.split(',').map(id => id.trim()).filter(Boolean);
    const result = await compareProductsService(ids);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};