import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const QuickActions = ({ 
  onCreateCustom, 
  onImportComponent, 
  onManageTemplates,
  recentComponents = [],
  favoriteComponents = []
}) => {
  const [activeTab, setActiveTab] = useState('recent');

  const tabs = [
    { id: 'recent', label: 'Recent', icon: 'Clock', count: recentComponents?.length },
    { id: 'favorites', label: 'Favorites', icon: 'Star', count: favoriteComponents?.length }
  ];

  const handleComponentClick = (component) => {
    // Trigger component selection or insertion
    console.log('Quick select component:', component);
  };

  const renderComponentList = (components) => {
    if (components?.length === 0) {
      return (
        <div className="text-center py-6 text-muted-foreground">
          <Icon name="Package" size={24} className="mx-auto mb-2 opacity-50" />
          <p className="text-sm">No components yet</p>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {components?.slice(0, 5)?.map((component) => (
          <button
            key={component?.id}
            onClick={() => handleComponentClick(component)}
            className="w-full flex items-center space-x-3 p-2 rounded-md hover:bg-workspace-hover transition-colors text-left"
          >
            <div className="w-8 h-8 bg-workspace-panel rounded border flex items-center justify-center flex-shrink-0">
              <Icon name={component?.icon || 'Square'} size={14} className="text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-foreground truncate">
                {component?.name}
              </p>
              <p className="text-xs text-muted-foreground truncate">
                {component?.category}
              </p>
            </div>
            <div className="text-xs text-muted-foreground">
              {activeTab === 'recent' ? component?.lastUsed : `${component?.usageCount}x`}
            </div>
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="border-b border-workspace-border bg-workspace-surface">
      {/* Action Buttons */}
      <div className="p-4 border-b border-workspace-border">
        <div className="grid grid-cols-1 gap-2">
          <Button
            variant="default"
            size="sm"
            onClick={onCreateCustom}
            iconName="Plus"
            iconPosition="left"
            iconSize={14}
            fullWidth
          >
            Create Custom Component
          </Button>
          
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onImportComponent}
              iconName="Upload"
              iconPosition="left"
              iconSize={14}
            >
              Import
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={onManageTemplates}
              iconName="Layout"
              iconPosition="left"
              iconSize={14}
            >
              Templates
            </Button>
          </div>
        </div>
      </div>
      {/* Quick Access Tabs */}
      <div className="p-4">
        <div className="flex border-b border-workspace-border mb-4">
          {tabs?.map((tab) => (
            <button
              key={tab?.id}
              onClick={() => setActiveTab(tab?.id)}
              className={`
                flex items-center space-x-2 px-3 py-2 text-sm font-medium border-b-2 transition-colors
                ${activeTab === tab?.id
                  ? 'border-primary text-primary' :'border-transparent text-muted-foreground hover:text-foreground'
                }
              `}
            >
              <Icon name={tab?.icon} size={14} />
              <span>{tab?.label}</span>
              {tab?.count > 0 && (
                <span className="px-1.5 py-0.5 text-xs bg-workspace-panel rounded-full">
                  {tab?.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Component Lists */}
        <div className="min-h-32">
          {activeTab === 'recent' && renderComponentList(recentComponents)}
          {activeTab === 'favorites' && renderComponentList(favoriteComponents)}
        </div>
      </div>
    </div>
  );
};

export default QuickActions;