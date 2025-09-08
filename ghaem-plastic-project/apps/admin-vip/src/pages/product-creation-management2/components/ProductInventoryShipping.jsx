import React from 'react';
import Input from '../../../components/ui/Input';

const ProductInventoryShipping = ({ 
  sku, 
  onSkuChange, 
  stock, 
  onStockChange, 
  trackInventory, 
  onTrackInventoryChange,
  weight,
  onWeightChange,
  dimensions,
  onDimensionsChange
}) => {
  const generateSKU = () => {
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.random().toString(36).substring(2, 5).toUpperCase();
    return `PRD-${timestamp}-${random}`;
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-6">
      <div className="flex items-center space-x-3 rtl:space-x-reverse mb-6">
        <div className="w-8 h-8 bg-error bg-opacity-20 rounded-lg flex items-center justify-center">
          <span className="text-sm font-bold text-error">4</span>
        </div>
        <div>
          <h3 className="text-lg font-semibold text-text-primary">Inventory & Shipping</h3>
          <p className="text-sm text-text-secondary">Manage stock levels and shipping specifications</p>
        </div>
      </div>

      <div className="space-y-6">
        {/* SKU Section */}
        <div>
          <label className="block text-sm font-medium text-text-secondary mb-2">
            SKU (Stock Keeping Unit) *
          </label>
          <div className="flex space-x-2 rtl:space-x-reverse">
            <Input
              type="text"
              value={sku}
              onChange={(e) => onSkuChange(e.target.value)}
              placeholder="Enter unique SKU..."
              className="flex-1"
              required
            />
            <button
              type="button"
              onClick={() => onSkuChange(generateSKU())}
              className="px-3 py-2 bg-surface-700 text-text-secondary border border-border rounded-md hover:bg-surface-600 hover:text-text-primary transition-colors duration-200"
            >
              Generate
            </button>
          </div>
          <p className="text-xs text-text-muted mt-1">
            Unique identifier for inventory tracking and management
          </p>
        </div>

        {/* Inventory Management */}
        <div className="space-y-4">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <input
              type="checkbox"
              id="trackInventory"
              checked={trackInventory}
              onChange={(e) => onTrackInventoryChange(e.target.checked)}
              className="w-4 h-4 text-primary bg-surface border-border rounded focus:ring-primary-500"
            />
            <label htmlFor="trackInventory" className="text-sm font-medium text-text-secondary">
              Track inventory for this product
            </label>
          </div>

          {trackInventory && (
            <div className="bg-surface-700 rounded-lg p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-text-secondary mb-2">
                  Current Stock Level
                </label>
                <Input
                  type="number"
                  value={stock}
                  onChange={(e) => onStockChange(parseInt(e.target.value) || 0)}
                  placeholder="0"
                  className="w-32"
                  min="0"
                />
                <p className="text-xs text-text-muted mt-1">
                  Number of units currently in stock
                </p>
              </div>

              {/* Stock Status Indicator */}
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  <div className={`w-3 h-3 rounded-full ${
                    stock === 0 ? 'bg-error' : stock <= 10 ? 'bg-warning' : 'bg-success'
                  }`}></div>
                  <span className="text-sm text-text-secondary">
                    {stock === 0 ? 'Out of Stock' : stock <= 10 ? 'Low Stock' : 'In Stock'}
                  </span>
                </div>
                <span className="text-xs text-text-muted">
                  Stock value: {new Intl.NumberFormat('fa-IR').format(stock)} units
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Shipping Information */}
        <div>
          <h4 className="text-sm font-semibold text-text-primary mb-4">Shipping Information</h4>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Weight */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Weight (kg)
              </label>
              <Input
                type="number"
                value={weight}
                onChange={(e) => onWeightChange(parseFloat(e.target.value) || 0)}
                placeholder="0.0"
                step="0.1"
                min="0"
                className="w-full"
              />
              <p className="text-xs text-text-muted mt-1">
                Product weight for shipping calculations
              </p>
            </div>

            {/* Dimensions */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Dimensions (cm)
              </label>
              <div className="grid grid-cols-3 gap-2">
                <Input
                  type="number"
                  value={dimensions?.length || ''}
                  onChange={(e) => onDimensionsChange({
                    ...dimensions,
                    length: parseFloat(e.target.value) || 0
                  })}
                  placeholder="Length"
                  min="0"
                  step="0.1"
                />
                <Input
                  type="number"
                  value={dimensions?.width || ''}
                  onChange={(e) => onDimensionsChange({
                    ...dimensions,
                    width: parseFloat(e.target.value) || 0
                  })}
                  placeholder="Width"
                  min="0"
                  step="0.1"
                />
                <Input
                  type="number"
                  value={dimensions?.height || ''}
                  onChange={(e) => onDimensionsChange({
                    ...dimensions,
                    height: parseFloat(e.target.value) || 0
                  })}
                  placeholder="Height"
                  min="0"
                  step="0.1"
                />
              </div>
              <p className="text-xs text-text-muted mt-1">
                Length × Width × Height for shipping box calculations
              </p>
            </div>
          </div>

          {/* Shipping Preview */}
          {(weight > 0 || (dimensions?.length && dimensions?.width && dimensions?.height)) && (
            <div className="mt-4 bg-surface-700 rounded-lg p-4">
              <h5 className="text-sm font-medium text-text-primary mb-2">Shipping Preview</h5>
              <div className="grid grid-cols-2 gap-4 text-xs">
                {weight > 0 && (
                  <div>
                    <span className="text-text-secondary">Weight:</span>
                    <span className="text-text-primary ml-2 rtl:ml-0 rtl:mr-2">{weight} kg</span>
                  </div>
                )}
                {dimensions?.length && dimensions?.width && dimensions?.height && (
                  <div>
                    <span className="text-text-secondary">Volume:</span>
                    <span className="text-text-primary ml-2 rtl:ml-0 rtl:mr-2">
                      {(dimensions.length * dimensions.width * dimensions.height / 1000).toFixed(2)} L
                    </span>
                  </div>
                )}
              </div>
              <p className="text-xs text-text-muted mt-2">
                These specifications will be used for accurate shipping cost calculation
              </p>
            </div>
          )}
        </div>

        {/* Inventory Guidelines */}
        <div className="bg-surface-700 rounded-lg p-4">
          <h4 className="text-sm font-medium text-text-primary mb-2">Inventory Best Practices</h4>
          <ul className="text-xs text-text-muted space-y-1">
            <li>• Use consistent SKU naming conventions for easy identification</li>
            <li>• Enable inventory tracking for physical products</li>
            <li>• Set low stock alerts to prevent stockouts</li>
            <li>• Accurate weight and dimensions ensure correct shipping costs</li>
            <li>• Regular stock audits help maintain accurate inventory levels</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default ProductInventoryShipping;