import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const ProjectTree = ({ onItemSelect, onContextMenu, className = "" }) => {
  const [expandedItems, setExpandedItems] = useState(new Set(['pages', 'components', 'assets']));
  const [selectedItem, setSelectedItem] = useState(null);

  const projectStructure = [
    {
      id: 'pages',
      name: 'Pages',
      type: 'folder',
      icon: 'FileText',
      children: [
        {
          id: 'home',
          name: 'Home',
          type: 'page',
          icon: 'Home',
          status: 'modified',
          connections: 3
        },
        {
          id: 'about',
          name: 'About',
          type: 'page',
          icon: 'Info',
          status: 'clean',
          connections: 1
        },
        {
          id: 'contact',
          name: 'Contact',
          type: 'page',
          icon: 'Mail',
          status: 'modified',
          connections: 2
        },
        {
          id: 'products',
          name: 'Products',
          type: 'page',
          icon: 'Package',
          status: 'clean',
          connections: 5
        }
      ]
    },
    {
      id: 'components',
      name: 'Components',
      type: 'folder',
      icon: 'Box',
      children: [
        {
          id: 'header',
          name: 'Header',
          type: 'component',
          icon: 'Layout',
          status: 'clean',
          connections: 4
        },
        {
          id: 'footer',
          name: 'Footer',
          type: 'component',
          icon: 'Layout',
          status: 'clean',
          connections: 4
        },
        {
          id: 'navigation',
          name: 'Navigation',
          type: 'component',
          icon: 'Menu',
          status: 'modified',
          connections: 6
        },
        {
          id: 'product-card',
          name: 'Product Card',
          type: 'component',
          icon: 'CreditCard',
          status: 'clean',
          connections: 2
        }
      ]
    },
    {
      id: 'assets',
      name: 'Assets',
      type: 'folder',
      icon: 'FolderOpen',
      children: [
        {
          id: 'images',
          name: 'Images',
          type: 'folder',
          icon: 'Image',
          children: [
            {
              id: 'hero-bg',
              name: 'hero-background.jpg',
              type: 'image',
              icon: 'Image',
              size: '2.4 MB',
              status: 'clean'
            },
            {
              id: 'product-1',
              name: 'product-showcase.png',
              type: 'image',
              icon: 'Image',
              size: '856 KB',
              status: 'clean'
            }
          ]
        },
        {
          id: 'styles',
          name: 'Styles',
          type: 'folder',
          icon: 'Palette',
          children: [
            {
              id: 'main-css',
              name: 'main.css',
              type: 'style',
              icon: 'FileText',
              size: '12 KB',
              status: 'modified'
            }
          ]
        }
      ]
    },
    {
      id: 'logic',
      name: 'Logic Flows',
      type: 'folder',
      icon: 'GitBranch',
      children: [
        {
          id: 'contact-form',
          name: 'Contact Form Handler',
          type: 'logic',
          icon: 'Zap',
          status: 'clean',
          connections: 1
        },
        {
          id: 'api-integration',
          name: 'Product API',
          type: 'logic',
          icon: 'Database',
          status: 'modified',
          connections: 3
        }
      ]
    }
  ];

  const toggleExpanded = (itemId) => {
    const newExpanded = new Set(expandedItems);
    if (newExpanded?.has(itemId)) {
      newExpanded?.delete(itemId);
    } else {
      newExpanded?.add(itemId);
    }
    setExpandedItems(newExpanded);
  };

  const handleItemClick = (item) => {
    setSelectedItem(item?.id);
    if (onItemSelect) {
      onItemSelect(item);
    }
  };

  const handleContextMenu = (e, item) => {
    e?.preventDefault();
    if (onContextMenu) {
      onContextMenu(e, item);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'modified': return 'text-warning';
      case 'clean': return 'text-success';
      case 'error': return 'text-error';
      default: return 'text-muted-foreground';
    }
  };

  const renderTreeItem = (item, level = 0) => {
    const isExpanded = expandedItems?.has(item?.id);
    const isSelected = selectedItem === item?.id;
    const hasChildren = item?.children && item?.children?.length > 0;

    return (
      <div key={item?.id}>
        <div
          className={`
            group flex items-center py-1 px-2 rounded-md cursor-pointer transition-colors
            ${isSelected ? 'bg-primary/10 text-primary' : 'hover:bg-workspace-hover'}
          `}
          style={{ paddingLeft: `${level * 16 + 8}px` }}
          onClick={() => handleItemClick(item)}
          onContextMenu={(e) => handleContextMenu(e, item)}
        >
          {/* Expand/Collapse Button */}
          {hasChildren ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e?.stopPropagation();
                toggleExpanded(item?.id);
              }}
              iconName={isExpanded ? "ChevronDown" : "ChevronRight"}
              iconSize={12}
              className="h-4 w-4 p-0 mr-1"
            />
          ) : (
            <div className="w-5" />
          )}

          {/* Item Icon */}
          <Icon 
            name={item?.icon} 
            size={14} 
            className={`mr-2 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`} 
          />

          {/* Item Name */}
          <span className={`text-sm flex-1 ${isSelected ? 'text-primary font-medium' : 'text-foreground'}`}>
            {item?.name}
          </span>

          {/* Status Indicators */}
          <div className="flex items-center space-x-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {item?.status && (
              <div className={`w-2 h-2 rounded-full ${getStatusColor(item?.status)}`} />
            )}
            {item?.connections && (
              <span className="text-xs text-muted-foreground bg-workspace-panel px-1 rounded">
                {item?.connections}
              </span>
            )}
            {item?.size && (
              <span className="text-xs text-muted-foreground">
                {item?.size}
              </span>
            )}
          </div>
        </div>
        {/* Children */}
        {hasChildren && isExpanded && (
          <div>
            {item?.children?.map(child => renderTreeItem(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={`bg-workspace-surface border border-workspace-border rounded-lg ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2">
          <Icon name="FolderTree" size={16} className="text-primary" />
          <h3 className="text-sm font-medium text-foreground">Project Structure</h3>
        </div>
        <div className="flex items-center space-x-1">
          <Button
            variant="ghost"
            size="sm"
            iconName="FolderPlus"
            iconSize={14}
            className="h-6 w-6 p-0"
            title="New Folder"
          />
          <Button
            variant="ghost"
            size="sm"
            iconName="FilePlus"
            iconSize={14}
            className="h-6 w-6 p-0"
            title="New File"
          />
        </div>
      </div>
      {/* Tree Content */}
      <div className="p-2 max-h-96 overflow-y-auto">
        {projectStructure?.map(item => renderTreeItem(item))}
      </div>
      {/* Footer Stats */}
      <div className="p-3 border-t border-workspace-border bg-workspace-panel">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>12 files, 4 folders</span>
          <span>Last sync: 2 min ago</span>
        </div>
      </div>
    </div>
  );
};

export default ProjectTree;