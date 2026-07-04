import React, { useState, useEffect, useRef } from 'react';
import Icon from '../AppIcon';
import Button from './Button';
import Input from './Input';
import Select from './Select';

const ContextualActionPanel = ({
  selectedElement = null,
  position = { x: 0, y: 0 },
  visible = false,
  onClose,
  onPropertyChange,
  onAction,
  className = ""
}) => {
  const [panelPosition, setPanelPosition] = useState(position);
  const [activeTab, setActiveTab] = useState('properties');
  const [properties, setProperties] = useState({});
  const panelRef = useRef(null);

  useEffect(() => {
    if (visible && selectedElement) {
      // Calculate optimal panel position
      const calculatePosition = () => {
        const viewport = {
          width: window.innerWidth,
          height: window.innerHeight
        };

        const panelWidth = 320;
        const panelHeight = 400;
        const margin = 16;

        let x = position?.x + 20;
        let y = position?.y;

        // Adjust horizontal position
        if (x + panelWidth > viewport?.width - margin) {
          x = position?.x - panelWidth - 20;
        }

        // Adjust vertical position
        if (y + panelHeight > viewport?.height - margin) {
          y = viewport?.height - panelHeight - margin;
        }

        // Ensure minimum margins
        x = Math.max(margin, x);
        y = Math.max(margin, y);

        setPanelPosition({ x, y });
      };

      calculatePosition();
      
      // Initialize properties from selected element
      if (selectedElement?.properties) {
        setProperties(selectedElement?.properties);
      }
    }
  }, [visible, selectedElement, position]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (panelRef?.current && !panelRef?.current?.contains(event?.target)) {
        if (onClose) onClose();
      }
    };

    const handleEscape = (event) => {
      if (event?.key === 'Escape' && onClose) {
        onClose();
      }
    };

    if (visible) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleEscape);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [visible, onClose]);

  const handlePropertyUpdate = (key, value) => {
    const updatedProperties = { ...properties, [key]: value };
    setProperties(updatedProperties);
    
    if (onPropertyChange) {
      onPropertyChange(key, value, updatedProperties);
    }
  };

  const handleAction = (actionType, data = {}) => {
    if (onAction) {
      onAction(actionType, { ...data, elementId: selectedElement?.id });
    }
  };

  const getElementIcon = (type) => {
    const iconMap = {
      'text': 'Type',
      'button': 'MousePointer',
      'image': 'Image',
      'container': 'Box',
      'input': 'Edit3',
      'select': 'ChevronDown',
      'checkbox': 'CheckSquare',
      'default': 'Square'
    };
    return iconMap?.[type] || iconMap?.default;
  };

  const renderPropertiesTab = () => {
    if (!selectedElement) return null;

    const commonProperties = [
      { key: 'width', label: 'Width', type: 'text', placeholder: 'auto, 100px, 50%' },
      { key: 'height', label: 'Height', type: 'text', placeholder: 'auto, 100px, 50%' },
      { key: 'margin', label: 'Margin', type: 'text', placeholder: '0, 10px, 1rem' },
      { key: 'padding', label: 'Padding', type: 'text', placeholder: '0, 10px, 1rem' }
    ];

    const alignmentOptions = [
      { value: 'left', label: 'Left' },
      { value: 'center', label: 'Center' },
      { value: 'right', label: 'Right' },
      { value: 'justify', label: 'Justify' }
    ];

    return (
      <div className="space-y-4">
        {/* Element Info */}
        <div className="flex items-center space-x-2 p-3 bg-workspace-panel rounded-md">
          <Icon name={getElementIcon(selectedElement?.type)} size={16} className="text-primary" />
          <div>
            <p className="text-sm font-medium text-foreground">{selectedElement?.name || selectedElement?.type}</p>
            <p className="text-xs text-muted-foreground">ID: {selectedElement?.id}</p>
          </div>
        </div>
        {/* Common Properties */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Layout</h4>
          {commonProperties?.map((prop) => (
            <Input
              key={prop?.key}
              label={prop?.label}
              type={prop?.type}
              placeholder={prop?.placeholder}
              value={properties?.[prop?.key] || ''}
              onChange={(e) => handlePropertyUpdate(prop?.key, e?.target?.value)}
              className="text-xs"
            />
          ))}
        </div>
        {/* Text Properties */}
        {selectedElement?.type === 'text' && (
          <div className="space-y-3">
            <h4 className="text-sm font-medium text-foreground">Typography</h4>
            <Input
              label="Font Size"
              type="text"
              placeholder="16px, 1rem, large"
              value={properties?.fontSize || ''}
              onChange={(e) => handlePropertyUpdate('fontSize', e?.target?.value)}
            />
            <Select
              label="Text Align"
              options={alignmentOptions}
              value={properties?.textAlign || 'left'}
              onChange={(value) => handlePropertyUpdate('textAlign', value)}
            />
            <Input
              label="Color"
              type="text"
              placeholder="#000000, rgb(0,0,0)"
              value={properties?.color || ''}
              onChange={(e) => handlePropertyUpdate('color', e?.target?.value)}
            />
          </div>
        )}
        {/* Background Properties */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Background</h4>
          <Input
            label="Background Color"
            type="text"
            placeholder="transparent, #ffffff"
            value={properties?.backgroundColor || ''}
            onChange={(e) => handlePropertyUpdate('backgroundColor', e?.target?.value)}
          />
        </div>
      </div>
    );
  };

  const renderActionsTab = () => {
    const actions = [
      { id: 'duplicate', label: 'Duplicate', icon: 'Copy', description: 'Create a copy' },
      { id: 'delete', label: 'Delete', icon: 'Trash2', description: 'Remove element', variant: 'destructive' },
      { id: 'moveUp', label: 'Move Up', icon: 'ArrowUp', description: 'Move layer up' },
      { id: 'moveDown', label: 'Move Down', icon: 'ArrowDown', description: 'Move layer down' },
      { id: 'group', label: 'Group', icon: 'Group', description: 'Group with others' },
      { id: 'ungroup', label: 'Ungroup', icon: 'Ungroup', description: 'Ungroup elements' }
    ];

    return (
      <div className="space-y-2">
        {actions?.map((action) => (
          <Button
            key={action?.id}
            variant={action?.variant || "ghost"}
            size="sm"
            onClick={() => handleAction(action?.id)}
            iconName={action?.icon}
            iconPosition="left"
            iconSize={16}
            fullWidth
            className="justify-start h-10"
          >
            <div className="flex flex-col items-start ml-2">
              <span className="text-sm">{action?.label}</span>
              <span className="text-xs opacity-70">{action?.description}</span>
            </div>
          </Button>
        ))}
      </div>
    );
  };

  if (!visible || !selectedElement) return null;

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 z-200 pointer-events-none" />
      {/* Panel */}
      <div
        ref={panelRef}
        className={`
          fixed z-300 w-80 bg-workspace-surface border border-workspace-border 
          rounded-lg shadow-floating animate-scale-in ${className}
        `}
        style={{
          left: `${panelPosition?.x}px`,
          top: `${panelPosition?.y}px`,
          maxHeight: '70vh'
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-workspace-border">
          <div className="flex items-center space-x-2">
            <Icon name={getElementIcon(selectedElement?.type)} size={16} className="text-primary" />
            <h3 className="text-sm font-medium text-foreground">Element Properties</h3>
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

        {/* Tabs */}
        <div className="flex border-b border-workspace-border">
          <button
            onClick={() => setActiveTab('properties')}
            className={`
              flex-1 px-4 py-2 text-sm font-medium transition-colors
              ${activeTab === 'properties' ?'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
              }
            `}
          >
            Properties
          </button>
          <button
            onClick={() => setActiveTab('actions')}
            className={`
              flex-1 px-4 py-2 text-sm font-medium transition-colors
              ${activeTab === 'actions' ?'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
              }
            `}
          >
            Actions
          </button>
        </div>

        {/* Content */}
        <div className="p-4 max-h-96 overflow-y-auto">
          {activeTab === 'properties' && renderPropertiesTab()}
          {activeTab === 'actions' && renderActionsTab()}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-workspace-border bg-workspace-panel">
          <div className="text-xs text-muted-foreground">
            Press <kbd className="px-1 py-0.5 bg-muted rounded">Esc</kbd> to close
          </div>
          <Button
            variant="default"
            size="sm"
            onClick={() => handleAction('apply')}
            iconName="Check"
            iconPosition="left"
            iconSize={14}
          >
            Apply
          </Button>
        </div>
      </div>
    </>
  );
};

export default ContextualActionPanel;