// مسیر: apps/api/src/api/productMetadata.controller.js

import * as metadataService from '../services/productMetadata.service.js';

/**
 * متادیتای یک محصول خاص را بر اساس saleorId آپدیت می‌کند.
 */
export const handleUpdateMetadata = async (req, res, next) => {
  try {
    const { saleorId } = req.params;
    const newAttributes = req.body;

    const result = await metadataService.updateMetadataForProduct(saleorId, newAttributes);
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    next(error);
  }
};

/**
 * فرآیند همگام‌سازی تمام محصولات از Saleor را آغاز می‌کند.
 */
export const handleSyncProducts = async (req, res, next) => {
  try {
    const result = await metadataService.syncProductsFromSaleor();
    res.status(200).json({ 
      success: true, 
      message: 'Synchronization completed successfully.',
      data: result 
    });
  } catch (error) {
    next(error);
  }
};