import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';

const ComponentLibrary = ({
  onComponentDrag,
  onClose,
  className = ""
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [activeCategory, setActiveCategory] = useState('basic');

  const componentCategories = {
    basic: {
      label: 'Basic Elements',
      icon: 'Square',
      components: [
        { id: 'text', name: 'Text', icon: 'Type', description: 'Text content element' },
        { id: 'heading', name: 'Heading', icon: 'Heading', description: 'Page heading element' },
        { id: 'button', name: 'Button', icon: 'MousePointer', description: 'Interactive button' },
        { id: 'image', name: 'Image', icon: 'Image', description: 'Image display element' },
        { id: 'link', name: 'Link', icon: 'Link', description: 'Hyperlink element' },
        { id: 'divider', name: 'Divider', icon: 'Minus', description: 'Section divider line' }
      ]
    },
    layout: {
      label: 'Layout',
      icon: 'Layout',
      components: [
        { id: 'container', name: 'Container', icon: 'Box', description: 'Content container' },
        { id: 'section', name: 'Section', icon: 'Square', description: 'Page section wrapper' },
        { id: 'grid', name: 'Grid', icon: 'Grid3X3', description: 'Grid layout system' },
        { id: 'flexbox', name: 'Flexbox', icon: 'AlignJustify', description: 'Flexible box layout' },
        { id: 'sidebar', name: 'Sidebar', icon: 'PanelLeft', description: 'Side navigation panel' },
        { id: 'header', name: 'Header', icon: 'PanelTop', description: 'Page header section' }
      ]
    },
    forms: {
      label: 'Form Elements',
      icon: 'FileText',
      components: [
        { id: 'input', name: 'Input Field', icon: 'Edit3', description: 'Text input field' },
        { id: 'textarea', name: 'Text Area', icon: 'FileText', description: 'Multi-line text input' },
        { id: 'select', name: 'Select', icon: 'ChevronDown', description: 'Dropdown selection' },
        { id: 'checkbox', name: 'Checkbox', icon: 'CheckSquare', description: 'Checkbox input' },
        { id: 'radio', name: 'Radio Button', icon: 'Circle', description: 'Radio button input' },
        { id: 'form', name: 'Form', icon: 'FileText', description: 'Form container' }
      ]
    },
    media: {
      label: 'Media',
      icon: 'Play',
      components: [
        { id: 'video', name: 'Video', icon: 'Play', description: 'Video player element' },
        { id: 'audio', name: 'Audio', icon: 'Volume2', description: 'Audio player element' },
        { id: 'gallery', name: 'Gallery', icon: 'Images', description: 'Image gallery' },
        { id: 'carousel', name: 'Carousel', icon: 'RotateCw', description: 'Image carousel slider' },
        { id: 'iframe', name: 'Embed', icon: 'Monitor', description: 'Embedded content frame' }
      ]
    },
    navigation: {
      label: 'Navigation',
      icon: 'Menu',
      components: [
        { id: 'navbar', name: 'Navigation Bar', icon: 'Menu', description: 'Main navigation menu' },
        { id: 'breadcrumb', name: 'Breadcrumb', icon: 'ChevronRight', description: 'Navigation breadcrumb' },
        { id: 'pagination', name: 'Pagination', icon: 'MoreHorizontal', description: 'Page navigation' },
        { id: 'tabs', name: 'Tabs', icon: 'Tabs', description: 'Tabbed content navigation' },
        { id: 'accordion', name: 'Accordion', icon: 'ChevronDown', description: 'Collapsible content sections' }
      ]
    }
  };

  const handleDragStart = (e, component) => {
    e?.dataTransfer?.setData('application/json', JSON.stringify({
      type: component?.id,
      name: component?.name,
      icon: component?.icon
    }));
    
    if (onComponentDrag) {
      onComponentDrag(component);
    }
  };

  const filteredComponents = Object.entries(componentCategories)?.reduce((acc, [categoryKey, category]) => {
    const filtered = category?.components?.filter(component =>
      component?.name?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
      component?.description?.toLowerCase()?.includes(searchTerm?.toLowerCase())
    );
    
    if (filtered?.length > 0) {
      acc[categoryKey] = { ...category, components: filtered };
    }
    
    return acc;
  }, {});

  return (
    <div className={`w-80 bg-workspace-panel border-r border-workspace-border flex flex-col transition-transform duration-300 ease-in-out ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2">
          <Icon name="Package" size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Components</h3>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          iconName="X"
          iconSize={16}
          className="h-6 w-6 p-0"
        />
      </div>
      {/* Search */}
      <div className="p-4 border-b border-workspace-border">
        <Input
          type="search"
          placeholder="Search components..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e?.target?.value)}
          className="w-full"
        />
      </div>
      {/* Categories */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Category Tabs */}
        <div className="flex overflow-x-auto border-b border-workspace-border">
          {Object.entries(componentCategories)?.map(([key, category]) => (
            <button
              key={key}
              onClick={() => setActiveCategory(key)}
              className={`
                flex items-center space-x-1 px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors
                ${activeCategory === key
                  ? 'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
                }
              `}
            >
              <Icon name={category?.icon} size={14} />
              <span>{category?.label}</span>
            </button>
          ))}
        </div>

        {/* Components List */}
        <div className="flex-1 overflow-y-auto p-4">
          {searchTerm ? (
            // Search Results
            (<div className="space-y-4">
              {Object.entries(filteredComponents)?.map(([categoryKey, category]) => (
                <div key={categoryKey}>
                  <h4 className="text-xs font-medium text-muted-foreground mb-2 uppercase tracking-wide">
                    {category?.label}
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    {category?.components?.map((component) => (
                      <div
                        key={component?.id}
                        draggable
                        onDragStart={(e) => handleDragStart(e, component)}
                        className="p-3 bg-workspace-surface border border-workspace-border rounded-md cursor-grab hover:border-primary/50 hover:shadow-sm transition-all duration-150 active:cursor-grabbing"
                      >
                        <div className="flex flex-col items-center text-center space-y-2">
                          <Icon name={component?.icon} size={20} className="text-primary" />
                          <div>
                            <p className="text-xs font-medium text-foreground">{component?.name}</p>
                            <p className="text-xs text-muted-foreground">{component?.description}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {Object.keys(filteredComponents)?.length === 0 && (
                <div className="text-center py-8">
                  <Icon name="Search" size={32} className="text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">No components found</p>
                </div>
              )}
            </div>)
          ) : (
            // Category View
            (<div className="space-y-2">
              {componentCategories?.[activeCategory]?.components?.map((component) => (
                <div
                  key={component?.id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, component)}
                  className="p-3 bg-workspace-surface border border-workspace-border rounded-md cursor-grab hover:border-primary/50 hover:shadow-sm transition-all duration-150 active:cursor-grabbing"
                >
                  <div className="flex items-center space-x-3">
                    <Icon name={component?.icon} size={20} className="text-primary" />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">{component?.name}</p>
                      <p className="text-xs text-muted-foreground">{component?.description}</p>
                    </div>
                    <Icon name="GripVertical" size={16} className="text-muted-foreground" />
                  </div>
                </div>
              ))}
            </div>)
          )}
        </div>
      </div>
      {/* Footer */}
      <div className="p-4 border-t border-workspace-border bg-workspace-surface">
        <div className="text-xs text-muted-foreground text-center">
          Drag components to the canvas to add them to your design
        </div>
      </div>
    </div>
  );
};

export default ComponentLibrary;