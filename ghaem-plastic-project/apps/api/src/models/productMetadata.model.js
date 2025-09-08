// مسیر: apps/api/src/models/productMetadata.model.js

import mongoose from 'mongoose';

const productMetadataSchema = new mongoose.Schema({
  saleorId: {
    type: String,
    required: true,
    unique: true, // هر محصول در Saleor فقط یک رکورد متادیتا در اینجا دارد
    index: true,
  },
  attributes: {
    type: mongoose.Schema.Types.Mixed, // ✅ این فیلد هر نوع ساختار JSON را می‌پذیرد
    default: {},
  },
}, { timestamps: true });

export default mongoose.models.ProductMetadata || mongoose.model('ProductMetadata', productMetadataSchema);