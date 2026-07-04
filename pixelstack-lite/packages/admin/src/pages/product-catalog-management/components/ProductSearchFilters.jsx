import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const ProductSearchFilters = ({ 
  searchQuery,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  stockFilter,
  onStockFilterChange,
  statusFilter,
  onStatusFilterChange,
  onClearFilters,
  onExport
}) => {
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  const categories = [
    { value: '', label: 'All Categories' },
    { value: 'electronics', label: 'Electronics' },
    { value: 'clothing', label: 'Clothing' },
    { value: 'home-garden', label: 'Home & Garden' },
    { value: 'sports', label: 'Sports' },
    { value: 'books', label: 'Books' },
    { value: 'toys', label: 'Toys' },
    { value: 'beauty', label: 'Beauty' },
    { value: 'automotive', label: 'Automotive' }
  ];

  const stockFilters = [
    { value: '', label: 'All Stock Levels' },
    { value: 'in-stock', label: 'In Stock' },
    { value: 'low-stock', label: 'Low Stock' },
    { value: 'out-of-stock', label: 'Out of Stock' }
  ];

  const statusFilters = [
    { value: '', label: 'All Status' },
    { value: 'published', label: 'Published' },
    { value: 'draft', label: 'Draft' }
  ];

  const hasActiveFilters = selectedCategory || stockFilter || statusFilter;

  return (
    <div className="bg-surface rounded-lg border border-border p-6 space-y-4">
      {/* Primary Search Bar */}
      <div className="flex items-center space-x-4 rtl:space-x-reverse">
        <div className="flex-1 relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <Icon name="Search" size={18} color="#A0AEC0" />
          </div>
          <Input
            type="text"
            placeholder="Search products by name or SKU..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-10 pr-4 py-3 w-full"
          />
        </div>
        
        <Button
          variant="secondary"
          onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
          className="flex items-center space-x-2 rtl:space-x-reverse"
        >
          <Icon name="Filter" size={16} />
          <span>Filters</span>
          {hasActiveFilters && (
            <span className="w-2 h-2 bg-primary rounded-full"></span>
          )}
        </Button>

        <Button
          variant="secondary"
          onClick={onExport}
          className="flex items-center space-x-2 rtl:space-x-reverse"
        >
          <Icon name="Download" size={16} />
          <span>Export</span>
        </Button>
      </div>

      {/* Quick Filter Chips */}
      <div className="flex items-center flex-wrap gap-2">
        <span className="text-sm text-text-secondary">Quick filters:</span>
        
        <button
          onClick={() => onStockFilterChange('low-stock')}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors duration-200 ${
            stockFilter === 'low-stock' ?'bg-warning text-primary-foreground' :'bg-surface-700 text-text-secondary hover:bg-surface-600 hover:text-text-primary'
          }`}
        >
          Low Stock
        </button>
        
        <button
          onClick={() => onStockFilterChange('out-of-stock')}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors duration-200 ${
            stockFilter === 'out-of-stock' ?'bg-error text-primary-foreground' :'bg-surface-700 text-text-secondary hover:bg-surface-600 hover:text-text-primary'
          }`}
        >
          Out of Stock
        </button>
        
        <button
          onClick={() => onStatusFilterChange('draft')}
          className={`px-3 py-1 rounded-full text-xs font-medium transition-colors duration-200 ${
            statusFilter === 'draft' ?'bg-warning text-primary-foreground' :'bg-surface-700 text-text-secondary hover:bg-surface-600 hover:text-text-primary'
          }`}
        >
          Drafts
        </button>

        {hasActiveFilters && (
          <button
            onClick={onClearFilters}
            className="px-3 py-1 rounded-full text-xs font-medium bg-surface-700 text-text-secondary hover:bg-surface-600 hover:text-text-primary flex items-center space-x-1 rtl:space-x-reverse"
          >
            <Icon name="X" size={12} />
            <span>Clear All</span>
          </button>
        )}
      </div>

      {/* Advanced Filters */}
      {isAdvancedOpen && (
        <div className="border-t border-border pt-4 space-y-4 animate-fade-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Category Filter */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => onCategoryChange(e.target.value)}
                className="w-full bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {categories.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Stock Level Filter */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Stock Level
              </label>
              <select
                value={stockFilter}
                onChange={(e) => onStockFilterChange(e.target.value)}
                className="w-full bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {stockFilters.map((filter) => (
                  <option key={filter.value} value={filter.value}>
                    {filter.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Publication Status Filter */}
            <div>
              <label className="block text-sm font-medium text-text-secondary mb-2">
                Publication Status
              </label>
              <select
                value={statusFilter}
                onChange={(e) => onStatusFilterChange(e.target.value)}
                className="w-full bg-surface-700 text-text-primary border border-border rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                {statusFilters.map((filter) => (
                  <option key={filter.value} value={filter.value}>
                    {filter.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductSearchFilters;