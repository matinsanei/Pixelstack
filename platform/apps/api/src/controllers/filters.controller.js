// مسیر: src/api/filters.controller.js

import * as filterService from '../services/filters.service.js'; // مسیر سرویس را چک کنید

export const getFiltersMetadata = async (req, res, next) => {
  try {
    // >>>>>>> تغییر: ارسال req.body.currentFilters به سرویس <<<<<<<
    const metadata = await filterService.fetchFiltersMetadata(req.body.currentFilters || {});
    res.status(200).json({ success: true, data: metadata });
  } catch (error) {
    // خطا را به errorHandler عمومی ارسال می‌کند
    next(error);
  }
};