// ProductMetadata model (file: apps/api/src/models/productMetadata.model.js)

import mongoose from 'mongoose';

const productMetadataSchema = new mongoose.Schema({
  saleorId: {
    type: String,
    required: true,
    unique: true, // Each Saleor product should have a single metadata record here
    index: true,
  },
  attributes: {
    type: mongoose.Schema.Types.Mixed, // This field accepts any JSON structure
    default: {},
  },
}, { timestamps: true });

export default mongoose.models.ProductMetadata || mongoose.model('ProductMetadata', productMetadataSchema);