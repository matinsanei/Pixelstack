// مسیر: src/api/filters.controller.js

import * as filterService from '../services/filters.service.js'; // مسیر سرویس را چک کنید

export const getFiltersMetadata = async (req, res, next) => {
  try {
    const metadata = await filterService.fetchFiltersMetadata(req.body?.currentFilters || {});
    // حتی اگر dynamicAttributes خالی باشد، metadata را برمی‌گردانیم
    res.status(200).json({ 
      success: true, 
      data: metadata || { categories: [], priceRange: { min: 0, max: 0 }, dynamicAttributes: {} }
    });
  } catch (error) {
    // خطا را به errorHandler عمومی ارسال می‌کند
    next(error);
  }
};