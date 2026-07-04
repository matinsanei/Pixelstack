import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Image from '../../../components/AppImage';
import Button from '../../../components/ui/Button';

const ComponentPreview = ({ 
  component, 
  onClose, 
  onAddToFavorites, 
  onInsertComponent,
  onViewCode,
  visible = false 
}) => {
  const [activePreviewTab, setActivePreviewTab] = useState('desktop');

  if (!visible || !component) return null;

  const previewTabs = [
    { id: 'desktop', label: 'Desktop', icon: 'Monitor' },
    { id: 'tablet', label: 'Tablet', icon: 'Tablet' },
    { id: 'mobile', label: 'Mobile', icon: 'Smartphone' }
  ];

  const getPreviewDimensions = (tab) => {
    switch (tab) {
      case 'desktop': return 'w-full h-48';
      case 'tablet': return 'w-3/4 h-40 mx-auto';
      case 'mobile': return 'w-1/2 h-36 mx-auto';
      default: return 'w-full h-48';
    }
  };

  const handleInsert = () => {
    if (onInsertComponent) {
      onInsertComponent(component);
    }
    if (onClose) {
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-workspace-surface border border-workspace-border rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-hidden animate-scale-in">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-workspace-border">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <Icon name="Package" size={20} className="text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">{component?.name}</h2>
              <p className="text-sm text-muted-foreground">{component?.category} • {component?.complexity}</p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            iconName="X"
            iconSize={20}
            className="h-8 w-8 p-0"
          />
        </div>

        {/* Content */}
        <div className="flex flex-col lg:flex-row max-h-[calc(90vh-120px)]">
          {/* Preview Section */}
          <div className="flex-1 p-6">
            {/* Preview Tabs */}
            <div className="flex items-center space-x-1 mb-4 bg-workspace-panel rounded-lg p-1">
              {previewTabs?.map((tab) => (
                <button
                  key={tab?.id}
                  onClick={() => setActivePreviewTab(tab?.id)}
                  className={`
                    flex items-center space-x-2 px-3 py-2 rounded-md text-sm font-medium transition-colors
                    ${activePreviewTab === tab?.id
                      ? 'bg-workspace-surface text-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                    }
                  `}
                >
                  <Icon name={tab?.icon} size={14} />
                  <span>{tab?.label}</span>
                </button>
              ))}
            </div>

            {/* Preview Frame */}
            <div className="bg-workspace-panel rounded-lg p-4 mb-4">
              <div className={`${getPreviewDimensions(activePreviewTab)} bg-white rounded border transition-all duration-300`}>
                <Image
                  src={component?.preview}
                  alt={component?.previewAlt}
                  className="w-full h-full object-cover rounded"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-3">
              <h3 className="text-sm font-medium text-foreground">Description</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                {component?.description}
              </p>
            </div>
          </div>

          {/* Details Sidebar */}
          <div className="w-full lg:w-80 border-t lg:border-t-0 lg:border-l border-workspace-border bg-workspace-panel p-6 overflow-y-auto">
            {/* Properties */}
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Properties</h3>
              
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Complexity:</span>
                  <span className="text-foreground capitalize">{component?.complexity}</span>
                </div>
                
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Responsive:</span>
                  <span className="text-foreground">
                    {component?.responsive ? 'Yes' : 'No'}
                  </span>
                </div>
                
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Interactive:</span>
                  <span className="text-foreground">
                    {component?.hasLogic ? 'Yes' : 'No'}
                  </span>
                </div>
                
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Usage Count:</span>
                  <span className="text-foreground">{component?.usageCount}</span>
                </div>
              </div>
            </div>

            {/* Tags */}
            <div className="mt-6">
              <h3 className="text-sm font-medium text-foreground mb-3">Tags</h3>
              <div className="flex flex-wrap gap-2">
                {component?.tags?.map((tag, index) => (
                  <span
                    key={index}
                    className="px-2 py-1 text-xs bg-workspace-surface text-muted-foreground rounded-md"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>

            {/* Customization Options */}
            <div className="mt-6">
              <h3 className="text-sm font-medium text-foreground mb-3">Customization</h3>
              <div className="space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center space-x-2">
                  <Icon name="Palette" size={14} />
                  <span>Colors & Themes</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Icon name="Type" size={14} />
                  <span>Typography</span>
                </div>
                <div className="flex items-center space-x-2">
                  <Icon name="Layout" size={14} />
                  <span>Layout Options</span>
                </div>
                {component?.hasLogic && (
                  <div className="flex items-center space-x-2">
                    <Icon name="Zap" size={14} />
                    <span>Interactive Behaviors</span>
                  </div>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="mt-6 space-y-2">
              <Button
                variant="default"
                size="sm"
                onClick={handleInsert}
                iconName="Plus"
                iconPosition="left"
                iconSize={14}
                fullWidth
              >
                Insert Component
              </Button>
              
              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onAddToFavorites && onAddToFavorites(component)}
                  iconName={component?.isFavorite ? "Star" : "Star"}
                  iconSize={14}
                >
                  {component?.isFavorite ? 'Favorited' : 'Favorite'}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onViewCode && onViewCode(component)}
                  iconName="Code"
                  iconSize={14}
                >
                  View Code
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ComponentPreview;