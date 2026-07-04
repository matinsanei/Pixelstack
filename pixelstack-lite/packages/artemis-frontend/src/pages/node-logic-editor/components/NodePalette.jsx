import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const NodePalette = ({ onNodeDrag, className = "" }) => {
  const [activeCategory, setActiveCategory] = useState('data');
  const [searchTerm, setSearchTerm] = useState('');

  const nodeCategories = {
    data: {
      label: 'Data Sources',
      icon: 'Database',
      color: 'bg-blue-500',
      nodes: [
        { id: 'api-get', label: 'API GET', icon: 'Download', description: 'Fetch data from API endpoint' },
        { id: 'api-post', label: 'API POST', icon: 'Upload', description: 'Send data to API endpoint' },
        { id: 'database', label: 'Database', icon: 'Database', description: 'Connect to database' },
        { id: 'local-storage', label: 'Local Storage', icon: 'HardDrive', description: 'Browser local storage' },
        { id: 'form-data', label: 'Form Data', icon: 'FileText', description: 'Capture form input data' }
      ]
    },
    logic: {
      label: 'Logic Operations',
      icon: 'GitBranch',
      color: 'bg-green-500',
      nodes: [
        { id: 'condition', label: 'Condition', icon: 'GitBranch', description: 'If/else logic branch' },
        { id: 'loop', label: 'Loop', icon: 'RotateCcw', description: 'Repeat operations' },
        { id: 'filter', label: 'Filter', icon: 'Filter', description: 'Filter data array' },
        { id: 'map', label: 'Map', icon: 'Map', description: 'Transform data array' },
        { id: 'sort', label: 'Sort', icon: 'ArrowUpDown', description: 'Sort data collection' }
      ]
    },
    ui: {
      label: 'UI Interactions',
      icon: 'MousePointer',
      color: 'bg-purple-500',
      nodes: [
        { id: 'button-click', label: 'Button Click', icon: 'MousePointer', description: 'Handle button clicks' },
        { id: 'form-submit', label: 'Form Submit', icon: 'Send', description: 'Handle form submission' },
        { id: 'page-load', label: 'Page Load', icon: 'RefreshCw', description: 'Trigger on page load' },
        { id: 'scroll-event', label: 'Scroll Event', icon: 'ArrowDown', description: 'Handle scroll events' },
        { id: 'modal-open', label: 'Modal Open', icon: 'Square', description: 'Open modal dialog' }
      ]
    },
    functions: {
      label: 'Custom Functions',
      icon: 'Code',
      color: 'bg-orange-500',
      nodes: [
        { id: 'javascript', label: 'JavaScript', icon: 'Code', description: 'Custom JavaScript code' },
        { id: 'validation', label: 'Validation', icon: 'CheckCircle', description: 'Data validation rules' },
        { id: 'formatter', label: 'Formatter', icon: 'Type', description: 'Format text/numbers' },
        { id: 'calculator', label: 'Calculator', icon: 'Calculator', description: 'Mathematical operations' },
        { id: 'timer', label: 'Timer', icon: 'Clock', description: 'Delay or schedule actions' }
      ]
    }
  };

  const handleDragStart = (event, nodeType, nodeData) => {
    event?.dataTransfer?.setData('application/reactflow', JSON.stringify({
      type: nodeType,
      ...nodeData
    }));
    event.dataTransfer.effectAllowed = 'move';
  };

  const filteredNodes = Object.entries(nodeCategories)?.reduce((acc, [key, category]) => {
    const filtered = category?.nodes?.filter(node =>
      node?.label?.toLowerCase()?.includes(searchTerm?.toLowerCase()) ||
      node?.description?.toLowerCase()?.includes(searchTerm?.toLowerCase())
    );
    if (filtered?.length > 0) {
      acc[key] = { ...category, nodes: filtered };
    }
    return acc;
  }, {});

  return (
    <div className={`bg-workspace-surface border-r border-workspace-border h-full flex flex-col ${className}`}>
      {/* Header */}
      <div className="p-4 border-b border-workspace-border">
        <h2 className="text-lg font-semibold text-foreground mb-3">Node Palette</h2>
        
        {/* Search */}
        <div className="relative">
          <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search nodes..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e?.target?.value)}
            className="w-full pl-9 pr-3 py-2 text-sm bg-workspace-panel border border-workspace-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>
      {/* Categories */}
      <div className="flex-1 overflow-hidden flex flex-col">
        {/* Category Tabs */}
        <div className="flex border-b border-workspace-border">
          {Object.entries(nodeCategories)?.map(([key, category]) => (
            <button
              key={key}
              onClick={() => setActiveCategory(key)}
              className={`
                flex-1 flex items-center justify-center space-x-1 px-2 py-3 text-xs font-medium transition-colors
                ${activeCategory === key
                  ? 'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
                }
              `}
            >
              <Icon name={category?.icon} size={14} />
              <span className="hidden sm:inline">{category?.label?.split(' ')?.[0]}</span>
            </button>
          ))}
        </div>

        {/* Node List */}
        <div className="flex-1 overflow-y-auto p-2">
          {Object.entries(filteredNodes)?.map(([categoryKey, category]) => (
            <div key={categoryKey} className={activeCategory === categoryKey ? 'block' : 'hidden'}>
              <div className="space-y-2">
                {category?.nodes?.map((node) => (
                  <div
                    key={node?.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, node?.id, node)}
                    className="group p-3 bg-workspace-panel border border-workspace-border rounded-md cursor-grab active:cursor-grabbing hover:bg-workspace-hover hover:border-primary/50 transition-all duration-200"
                  >
                    <div className="flex items-start space-x-2">
                      <div className={`w-8 h-8 ${category?.color} rounded-md flex items-center justify-center flex-shrink-0`}>
                        <Icon name={node?.icon} size={16} color="white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h4 className="text-sm font-medium text-foreground group-hover:text-primary transition-colors">
                          {node?.label}
                        </h4>
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                          {node?.description}
                        </p>
                      </div>
                    </div>
                    
                    {/* Drag Indicator */}
                    <div className="mt-2 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="flex space-x-1">
                        <div className="w-1 h-1 bg-muted-foreground rounded-full"></div>
                        <div className="w-1 h-1 bg-muted-foreground rounded-full"></div>
                        <div className="w-1 h-1 bg-muted-foreground rounded-full"></div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Quick Actions */}
      <div className="p-4 border-t border-workspace-border">
        <div className="space-y-2">
          <Button
            variant="outline"
            size="sm"
            fullWidth
            iconName="Plus"
            iconPosition="left"
            iconSize={14}
          >
            Custom Node
          </Button>
          <Button
            variant="ghost"
            size="sm"
            fullWidth
            iconName="Download"
            iconPosition="left"
            iconSize={14}
          >
            Import Nodes
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NodePalette;