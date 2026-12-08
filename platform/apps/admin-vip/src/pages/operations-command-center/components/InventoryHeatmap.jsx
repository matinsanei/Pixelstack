import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

const InventoryHeatmap = ({ inventoryData, onCategoryClick, onReorderClick }) => {
  if (!inventoryData || inventoryData.length === 0) {
    return (
      <div className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-8 shadow-xl">
        <div className="text-center text-text-secondary py-8">
          <p>No inventory data available</p>
        </div>
      </div>
    );
  }

  const [selectedCategory, setSelectedCategory] = useState(null);
  const [viewMode, setViewMode] = useState('heatmap'); // 'heatmap' or 'list'

  const getStockLevelColor = (level) => {
    if (level >= 80) return 'bg-success';
    if (level >= 50) return 'bg-warning';
    if (level >= 20) return 'bg-error';
    return 'bg-error-600';
  };

  const getStockLevelText = (level) => {
    if (level >= 80) return 'Healthy';
    if (level >= 50) return 'Moderate';
    if (level >= 20) return 'Low';
    return 'Critical';
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat('en-US').format(num);
  };

  const getCategoryIcon = (category) => {
    const icons = {
      'Electronics': 'Smartphone',
      'Clothing': 'Shirt',
      'Home & Garden': 'Home',
      'Sports': 'Dumbbell',
      'Books': 'Book',
      'Toys': 'Gamepad2',
      'Beauty': 'Sparkles',
      'Automotive': 'Car'
    };
    return icons[category] || 'Package';
  };

  const handleCategoryClick = (category) => {
    setSelectedCategory(selectedCategory === category.name ? null : category.name);
    onCategoryClick(category);
  };

  const sortedCategories = [...(inventoryData || [])].sort((a, b) => a.stockLevel - b.stockLevel);
  const criticalCategories = (inventoryData || []).filter(cat => cat.stockLevel < 20);
  const reorderRecommendations = (inventoryData || []).filter(cat => cat.needsReorder);

  return (
    <div className="bg-gradient-to-br from-white to-slate-50 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-8 shadow-xl">
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          <div className="w-14 h-14 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center shadow-lg">
            <Icon name="Package" size={28} color="#FFFFFF" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-text-primary bg-gradient-to-r from-green-600 to-green-700 bg-clip-text text-transparent">
              Inventory Heatmap
            </h2>
            <p className="text-sm text-text-secondary">
              Stock levels across {inventoryData.length} categories
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-4 rtl:space-x-reverse">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-700 rounded-lg p-1 shadow-sm">
            <button
              onClick={() => setViewMode('heatmap')}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                viewMode === 'heatmap' ?'bg-white dark:bg-slate-800 text-primary shadow-md' :'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Icon name="Grid3x3" size={16} className="mr-2" />
              Heatmap
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded text-xs transition-colors ${
                viewMode === 'list' ?'bg-primary text-primary-foreground' :'text-text-secondary hover:text-text-primary'
              }`}
            >
              <Icon name="List" size={14} className="mr-1" />
              List
            </button>
          </div>

          {/* Legend */}
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <div className="flex items-center space-x-1 rtl:space-x-reverse">
              <div className="w-3 h-3 bg-success rounded"></div>
              <span className="text-xs text-text-muted">Healthy</span>
            </div>
            <div className="flex items-center space-x-1 rtl:space-x-reverse">
              <div className="w-3 h-3 bg-warning rounded"></div>
              <span className="text-xs text-text-muted">Moderate</span>
            </div>
            <div className="flex items-center space-x-1 rtl:space-x-reverse">
              <div className="w-3 h-3 bg-error rounded"></div>
              <span className="text-xs text-text-muted">Low</span>
            </div>
          </div>
        </div>
      </div>

      {/* Critical Alerts Banner */}
      {criticalCategories.length > 0 && (
        <div className="mb-6 p-4 bg-error bg-opacity-10 border border-error border-opacity-30 rounded-lg">
          <div className="flex items-center space-x-3 rtl:space-x-reverse">
            <Icon name="AlertTriangle" size={20} color="var(--color-error)" />
            <div className="flex-1">
              <h3 className="text-sm font-medium text-error">Critical Stock Levels</h3>
              <p className="text-xs text-text-secondary mt-1">
                {criticalCategories.length} categories require immediate attention
              </p>
            </div>
            <button 
              onClick={() => onReorderClick(criticalCategories)}
              className="px-3 py-1 bg-error text-error-foreground rounded text-xs hover:bg-error-600 transition-colors"
            >
              Bulk Reorder
            </button>
          </div>
        </div>
      )}

      {/* Heatmap View */}
      {viewMode === 'heatmap' && (
        <>
          {inventoryData && inventoryData.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
              {inventoryData.map((category, index) => (
            <div
              key={`${category.name}-${index}`}
              className={`
                relative p-4 rounded-lg border cursor-pointer transition-all duration-200
                hover:shadow-md hover:scale-105
                ${selectedCategory === category.name 
                  ? 'ring-2 ring-primary ring-opacity-50 border-primary' :'border-slate-200 dark:border-slate-700 hover:border-primary-500'
                }
              `}
              onClick={() => handleCategoryClick(category)}
            >
              {/* Stock Level Indicator */}
              <div className={`absolute top-2 right-2 w-3 h-3 rounded-full ${getStockLevelColor(category.stockLevel)}`}></div>
              
              {/* Reorder Badge */}
              {category.needsReorder && (
                <div className="absolute -top-1 -left-1 w-4 h-4 bg-warning rounded-full flex items-center justify-center">
                  <Icon name="RefreshCw" size={10} color="#FFFFFF" />
                </div>
              )}

              <div className="flex items-center space-x-3 rtl:space-x-reverse mb-3">
                <div className="w-8 h-8 bg-surface-700 rounded-lg flex items-center justify-center">
                  <Icon name={getCategoryIcon(category.name)} size={16} color="#A0AEC0" />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-medium text-text-primary truncate">
                    {category.name}
                  </h3>
                  <p className="text-xs text-text-muted">
                    {formatNumber(category.totalProducts)} items
                  </p>
                </div>
              </div>

              {/* Stock Level Bar */}
              <div className="mb-3">
                <div className="flex justify-between items-center mb-1">
                  <span className="text-xs text-text-muted">Stock Level</span>
                  <span className="text-xs font-data text-text-primary">
                    {category.stockLevel}%
                  </span>
                </div>
                <div className="w-full h-2 bg-surface-700 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-500 ${getStockLevelColor(category.stockLevel)}`}
                    style={{ width: `${category.stockLevel}%` }}
                  ></div>
                </div>
                <div className="mt-1 text-xs text-text-muted">
                  {getStockLevelText(category.stockLevel)}
                </div>
              </div>

              {/* Quick Stats */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">In Stock:</span>
                  <span className="text-text-primary font-data">
                    {formatNumber(category.inStock)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-text-muted">Reserved:</span>
                  <span className="text-text-primary font-data">
                    {formatNumber(category.reserved)}
                  </span>
                </div>
                {category.lowStockItems > 0 && (
                  <div className="flex justify-between text-xs">
                    <span className="text-error">Low Stock:</span>
                    <span className="text-error font-data">
                      {formatNumber(category.lowStockItems)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
          ) : (
            <div className="text-center py-12">
              <Icon name="Package" size={48} color="#A0AEC0" className="mx-auto mb-4" />
              <h3 className="text-lg font-medium text-text-primary mb-2">No Inventory Data</h3>
              <p className="text-text-secondary">Inventory data is not available at the moment.</p>
            </div>
          )}
        </>
      )}

      {/* List View */}
      {viewMode === 'list' && (
        <>
          {inventoryData && inventoryData.length > 0 ? (
            <div className="space-y-3 mb-6">
              {sortedCategories.map((category, index) => (
            <div
              key={`${category.name}-list-${index}`}
              className={`
                flex items-center justify-between p-4 rounded-lg border cursor-pointer
                transition-all duration-200 hover:bg-surface-700
                ${selectedCategory === category.name 
                  ? 'ring-2 ring-primary ring-opacity-50 border-primary bg-surface-700' :'border-slate-200 dark:border-slate-700 hover:border-primary-500'
                }
              `}
              onClick={() => handleCategoryClick(category)}
            >
              <div className="flex items-center space-x-4 rtl:space-x-reverse">
                <div className="w-10 h-10 bg-surface-800 rounded-lg flex items-center justify-center">
                  <Icon name={getCategoryIcon(category.name)} size={20} color="#A0AEC0" />
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-text-primary">{category.name}</h3>
                  <p className="text-xs text-text-muted">
                    {formatNumber(category.totalProducts)} total items • {formatNumber(category.inStock)} in stock
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-6 rtl:space-x-reverse">
                <div className="text-right">
                  <div className="text-sm font-data text-text-primary">
                    {category.stockLevel}%
                  </div>
                  <div className={`text-xs ${
                    category.stockLevel >= 50 ? 'text-success' : 
                    category.stockLevel >= 20 ? 'text-warning' : 'text-error'
                  }`}>
                    {getStockLevelText(category.stockLevel)}
                  </div>
                </div>

                <div className="w-20 h-2 bg-surface-700 rounded-full overflow-hidden">
                  <div 
                    className={`h-full transition-all duration-500 ${getStockLevelColor(category.stockLevel)}`}
                    style={{ width: `${category.stockLevel}%` }}
                  ></div>
                </div>

                <div className="flex items-center space-x-2 rtl:space-x-reverse">
                  {category.needsReorder && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onReorderClick([category]);
                      }}
                      className="px-2 py-1 bg-warning text-warning-foreground rounded text-xs hover:bg-warning-600 transition-colors"
                    >
                      Reorder
                    </button>
                  )}
                  <Icon name="ChevronRight" size={16} color="#718096" />
                </div>
              </div>
            </div>
          ))}
        </div>
          ) : (
            <div className="text-center py-12">
              <Icon name="Package" size={48} color="#A0AEC0" className="mx-auto mb-4" />
              <h3 className="text-lg font-medium text-text-primary mb-2">No Inventory Data</h3>
              <p className="text-text-secondary">Inventory data is not available at the moment.</p>
            </div>
          )}
        </>
      )}

      {/* Reorder Recommendations */}
      {reorderRecommendations.length > 0 && (
        <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-medium text-text-primary">
              Reorder Recommendations ({reorderRecommendations.length})
            </h3>
            <button 
              onClick={() => onReorderClick(reorderRecommendations)}
              className="px-3 py-1 bg-accent text-accent-foreground rounded text-xs hover:bg-accent-600 transition-colors"
            >
              Process All
            </button>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {reorderRecommendations.slice(0, 4).map((category, index) => (
              <div key={`${category.name}-reorder-${index}`} className="flex items-center justify-between p-3 bg-surface-700 rounded-lg">
                <div className="flex items-center space-x-3 rtl:space-x-reverse">
                  <Icon name={getCategoryIcon(category.name)} size={16} color="#A0AEC0" />
                  <div>
                    <span className="text-sm text-text-primary">{category.name}</span>
                    <p className="text-xs text-text-muted">
                      Suggested: {formatNumber(category.suggestedReorderQty)} units
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => onReorderClick([category])}
                  className="px-2 py-1 bg-primary text-primary-foreground rounded text-xs hover:bg-primary-600 transition-colors"
                >
                  Order
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default InventoryHeatmap;