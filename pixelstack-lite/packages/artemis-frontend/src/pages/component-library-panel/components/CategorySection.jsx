import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import ComponentCard from './ComponentCard';

const CategorySection = ({ 
  category, 
  components, 
  isExpanded = true, 
  onToggle, 
  onComponentSelect,
  onComponentDragStart,
  selectedComponent,
  searchTerm = ''
}) => {
  const [localExpanded, setLocalExpanded] = useState(isExpanded);

  const handleToggle = () => {
    const newState = !localExpanded;
    setLocalExpanded(newState);
    if (onToggle) {
      onToggle(category?.id, newState);
    }
  };

  const filteredComponents = components?.filter(component => {
    if (!searchTerm) return true;
    
    const searchLower = searchTerm?.toLowerCase();
    return (component?.name?.toLowerCase()?.includes(searchLower) ||
    component?.description?.toLowerCase()?.includes(searchLower) || component?.tags?.some(tag => tag?.toLowerCase()?.includes(searchLower)));
  });

  const getCategoryIcon = (categoryType) => {
    const iconMap = {
      'basic': 'Square',
      'forms': 'Edit3',
      'navigation': 'Menu',
      'media': 'Image',
      'layout': 'Layout',
      'advanced': 'Settings',
      'charts': 'BarChart3',
      'ecommerce': 'ShoppingCart',
      'social': 'Share2'
    };
    return iconMap?.[categoryType] || 'Package';
  };

  if (filteredComponents?.length === 0 && searchTerm) {
    return null;
  }

  return (
    <div className="border-b border-workspace-border last:border-b-0">
      {/* Category Header */}
      <button
        onClick={handleToggle}
        className="w-full flex items-center justify-between p-4 hover:bg-workspace-hover transition-colors"
      >
        <div className="flex items-center space-x-3">
          <Icon 
            name={getCategoryIcon(category?.type)} 
            size={18} 
            className="text-primary" 
          />
          <div className="text-left">
            <h3 className="text-sm font-medium text-foreground">
              {category?.name}
            </h3>
            <p className="text-xs text-muted-foreground">
              {filteredComponents?.length} component{filteredComponents?.length !== 1 ? 's' : ''}
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-2">
          {category?.isNew && (
            <span className="px-2 py-1 text-xs bg-primary text-primary-foreground rounded-full">
              New
            </span>
          )}
          <Icon 
            name={localExpanded ? "ChevronUp" : "ChevronDown"} 
            size={16} 
            className="text-muted-foreground" 
          />
        </div>
      </button>
      {/* Components Grid */}
      {localExpanded && (
        <div className="p-4 pt-0">
          {filteredComponents?.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-3">
              {filteredComponents?.map((component) => (
                <ComponentCard
                  key={component?.id}
                  component={component}
                  onSelect={onComponentSelect}
                  onDragStart={onComponentDragStart}
                  isSelected={selectedComponent?.id === component?.id}
                  showUsageCount={category?.type === 'recent'}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <Icon name="Package" size={32} className="mx-auto mb-2 opacity-50" />
              <p className="text-sm">No components in this category</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default CategorySection;