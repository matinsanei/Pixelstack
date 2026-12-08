import React from 'react';
import Input from '../../../components/ui/Input';

const ProductGeneralInfo = ({ 
  productName, 
  onProductNameChange, 
  description, 
  onDescriptionChange 
}) => {
  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-primary bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-primary">1</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">General Information</h3>
          <p className="text-sm text-text-secondary">Basic product details and description</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* Product Name */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Product Name *
          </label>
          <Input
            type="text"
            value={productName}
            onChange={(e) => onProductNameChange(e.target.value)}
            placeholder="Enter product name..."
            className="w-full"
            required
          />
          <p className="text-xs text-text-muted mt-1">
            This will be displayed as the main product title
          </p>
        </div>

        {/* Product Description */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            Product Description
          </label>
          <div className="relative">
            <textarea
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder="Describe your product in detail..."
              rows={6}
              className="w-full bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500 resize-vertical"
            />
            <div className="absolute bottom-2 right-2 text-xs text-text-muted">
              {description?.length || 0} characters
            </div>
          </div>
          <p className="text-xs text-text-muted mt-1">
            Provide detailed information about features, benefits, and specifications
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProductGeneralInfo;