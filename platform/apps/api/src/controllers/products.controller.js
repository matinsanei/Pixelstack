import { searchProducts } from '../services/productsSearch.service.js';

export const getProducts = async (req, res, next) => {
  try {
    const params = req.body;
    const result = await searchProducts(params);
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};