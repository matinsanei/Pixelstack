import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Image from '../../../components/AppImage';

const ComponentCard = ({ 
  component, 
  onDragStart, 
  onSelect, 
  isSelected = false,
  showUsageCount = false 
}) => {
  const [isHovered, setIsHovered] = useState(false);

  const handleDragStart = (e) => {
    e?.dataTransfer?.setData('application/json', JSON.stringify(component));
    if (onDragStart) {
      onDragStart(component);
    }
  };

  const handleClick = () => {
    if (onSelect) {
      onSelect(component);
    }
  };

  const getComplexityColor = (complexity) => {
    switch (complexity) {
      case 'basic': return 'text-success';
      case 'intermediate': return 'text-warning';
      case 'advanced': return 'text-error';
      default: return 'text-muted-foreground';
    }
  };

  const getCompatibilityIcon = (responsive) => {
    return responsive ? 'Smartphone' : 'Monitor';
  };

  return (
    <div
      className={`
        relative group cursor-pointer border rounded-lg transition-all duration-200
        ${isSelected 
          ? 'border-primary bg-primary/5 shadow-md' 
          : 'border-workspace-border bg-workspace-surface hover:border-primary/50 hover:shadow-sm'
        }
      `}
      draggable
      onDragStart={handleDragStart}
      onClick={handleClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Preview Image */}
      <div className="relative h-24 bg-workspace-panel rounded-t-lg overflow-hidden">
        <Image
          src={component?.preview}
          alt={component?.previewAlt}
          className="w-full h-full object-cover"
        />
        
        {/* Overlay on hover */}
        {isHovered && (
          <div className="absolute inset-0 bg-primary/10 flex items-center justify-center animate-fade-in">
            <Icon name="Plus" size={20} className="text-primary" />
          </div>
        )}

        {/* Favorite indicator */}
        {component?.isFavorite && (
          <div className="absolute top-2 right-2">
            <Icon name="Star" size={14} className="text-warning fill-current" />
          </div>
        )}

        {/* Complexity badge */}
        <div className="absolute top-2 left-2">
          <div className={`
            px-2 py-1 rounded-full text-xs font-medium bg-workspace-surface/90 backdrop-blur-sm
            ${getComplexityColor(component?.complexity)}
          `}>
            {component?.complexity}
          </div>
        </div>
      </div>
      {/* Content */}
      <div className="p-3">
        <div className="flex items-start justify-between mb-2">
          <h4 className="text-sm font-medium text-foreground truncate flex-1">
            {component?.name}
          </h4>
          <div className="flex items-center space-x-1 ml-2">
            <Icon 
              name={getCompatibilityIcon(component?.responsive)} 
              size={12} 
              className="text-muted-foreground" 
            />
            {component?.hasLogic && (
              <Icon name="Zap" size={12} className="text-accent" />
            )}
          </div>
        </div>

        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
          {component?.description}
        </p>

        {/* Tags */}
        <div className="flex flex-wrap gap-1 mb-2">
          {component?.tags?.slice(0, 2)?.map((tag, index) => (
            <span
              key={index}
              className="px-2 py-1 text-xs bg-workspace-panel text-muted-foreground rounded-md"
            >
              {tag}
            </span>
          ))}
          {component?.tags?.length > 2 && (
            <span className="text-xs text-muted-foreground">
              +{component?.tags?.length - 2}
            </span>
          )}
        </div>

        {/* Usage count */}
        {showUsageCount && (
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Used {component?.usageCount} times</span>
            <span>{component?.lastUsed}</span>
          </div>
        )}
      </div>
      {/* Drag indicator */}
      <div className={`
        absolute inset-0 border-2 border-dashed border-primary rounded-lg opacity-0 pointer-events-none
        ${isHovered ? 'opacity-50' : ''}
      `} />
    </div>
  );
};

export default ComponentCard;