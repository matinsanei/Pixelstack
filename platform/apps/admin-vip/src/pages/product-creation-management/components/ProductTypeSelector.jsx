import React from 'react';

const ProductTypeSelector = ({ productTypes, selectedProductTypeId, onProductTypeChange }) => (
  <div className="bg-surface rounded-lg p-6 shadow-md">
    <h2 className="text-lg font-semibold text-text-primary mb-4">Select Product Type</h2>
    <div className="flex items-center space-x-4">
      <label htmlFor="product-type-select" className="text-text-secondary">Product Type:</label>
      <select
        id="product-type-select"
        value={selectedProductTypeId || ''}
        onChange={(e) => onProductTypeChange(e.target.value)}
        className="flex-1 p-2 border border-border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-primary"
      >
        <option value="">-- Select a type --</option>
        {productTypes.map(type => (
          <option key={type.id} value={type.id}>{type.name}</option>
        ))}
      </select>
    </div>
  </div>
);

export default ProductTypeSelector;