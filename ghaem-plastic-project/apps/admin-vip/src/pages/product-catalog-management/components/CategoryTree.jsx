import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const CategoryTree = ({ 
  isLoading,
  categories,
  totalProductCount,
  selectedCategory, 
  onCategorySelect,
}) => {
  const [expandedCategories, setExpandedCategories] = useState(['root']);

  const toggleExpanded = (categoryId) => {
    setExpandedCategories(prev => 
      prev.includes(categoryId)
        ? prev.filter(id => id !== categoryId)
        : [...prev, categoryId]
    );
  };

  const renderCategory = (category, level = 0) => {
    const isExpanded = expandedCategories.includes(category.id);
    const isSelected = selectedCategory === category.id;
    const hasChildren = category.children && category.children.length > 0;

    return (
      <div key={category.id} className="space-y-1">
        <div
          className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors duration-200 ${
            isSelected 
              ? 'bg-primary text-primary-foreground' 
              : 'text-text-secondary hover:text-text-primary hover:bg-surface-700'
          }`}
          style={{ paddingLeft: `${(level + 1) * 0.75}rem` }}
        >
          <div 
            className="flex items-center space-x-2 rtl:space-x-reverse flex-1"
            onClick={() => onCategorySelect(category.id)}
          >
            {hasChildren && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  toggleExpanded(category.id);
                }}
                className="p-0.5 hover:bg-surface-600 rounded"
              >
                <Icon 
                  name={isExpanded ? 'ChevronDown' : 'ChevronRight'} 
                  size={14} 
                  color="currentColor"
                />
              </button>
            )}
            {!hasChildren && <div className="w-5"></div>}
            
            <span className="text-sm font-medium">{category.name}</span>
          </div>
          
          {category.count > 0 && (
            <span className={`text-xs px-2 py-1 rounded-full ${
              isSelected 
                ? 'bg-primary-foreground bg-opacity-20 text-primary-foreground' 
                : 'bg-surface-600 text-text-muted'
            }`}>
              {category.count}
            </span>
          )}
        </div>

        {hasChildren && isExpanded && (
          <div className="space-y-1">
            {category.children.map(child => renderCategory(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-surface rounded-lg border border-border p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-semibold text-text-primary">Categories</h3>
        {selectedCategory && (
          <button
            onClick={() => onCategorySelect('')}
            className="text-xs text-text-secondary hover:text-text-primary"
          >
            Clear
          </button>
        )}
      </div>

      {/* All Products */}
      <div
        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors duration-200 mb-2 ${
          selectedCategory === '' ?'bg-primary text-primary-foreground' :'text-text-secondary hover:text-text-primary hover:bg-surface-700'
        }`}
        onClick={() => onCategorySelect('')}
      >
        <div className="flex items-center space-x-2 rtl:space-x-reverse">
          <Icon name="Package" size={14} color="currentColor" />
          <span className="text-sm font-medium">All Products</span>
        </div>
        <span className={`text-xs px-2 py-1 rounded-full ${
          selectedCategory === '' ?'bg-primary-foreground bg-opacity-20 text-primary-foreground' :'bg-surface-600 text-text-muted'
        }`}>
          {totalProductCount}
        </span>
      </div>

      <div className="border-b border-border mb-4"></div>

      {/* Category Tree */}
      {isLoading ? (
        <div className="text-center text-sm text-text-muted py-4">Loading categories...</div>
      ) : (
        <div className="space-y-1 max-h-96 overflow-y-auto">
          {categories.map(category => renderCategory(category))}
        </div>
      )}
    </div>
  );
};

export default CategoryTree;
