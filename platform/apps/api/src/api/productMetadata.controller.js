// File: apps/api/src/api/productMetadata.controller.js

import * as metadataService from '../services/productMetadata.service.js';

/**
 * Update metadata for a single product identified by its Saleor ID.
 *
 * Accepts new attribute values in the request body and returns the updated metadata.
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
 * Kick off a full product synchronization from Saleor.
 *
 * This triggers the background sync process and returns the sync result once finished.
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