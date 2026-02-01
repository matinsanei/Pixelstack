import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const NodeToolbar = ({ 
  onSave, 
  onLoad, 
  onExport, 
  onUndo, 
  onRedo, 
  canUndo = false, 
  canRedo = false,
  onValidate,
  className = "" 
}) => {
  const [isValidating, setIsValidating] = useState(false);
  const [validationStatus, setValidationStatus] = useState(null);

  const handleValidate = async () => {
    setIsValidating(true);
    try {
      if (onValidate) {
        const result = await onValidate();
        setValidationStatus(result);
        setTimeout(() => setValidationStatus(null), 3000);
      }
    } catch (error) {
      setValidationStatus({ success: false, message: 'Validation failed' });
    } finally {
      setIsValidating(false);
    }
  };

  const toolbarSections = [
    {
      label: 'File Operations',
      actions: [
        { id: 'save', label: 'Save', icon: 'Save', onClick: onSave, shortcut: 'Ctrl+S' },
        { id: 'load', label: 'Load', icon: 'FolderOpen', onClick: onLoad, shortcut: 'Ctrl+O' },
        { id: 'export', label: 'Export', icon: 'Download', onClick: onExport, shortcut: 'Ctrl+E' }
      ]
    },
    {
      label: 'Edit Operations',
      actions: [
        { id: 'undo', label: 'Undo', icon: 'Undo2', onClick: onUndo, disabled: !canUndo, shortcut: 'Ctrl+Z' },
        { id: 'redo', label: 'Redo', icon: 'Redo2', onClick: onRedo, disabled: !canRedo, shortcut: 'Ctrl+Y' }
      ]
    },
    {
      label: 'Validation',
      actions: [
        { 
          id: 'validate', 
          label: 'Validate', 
          icon: 'CheckCircle', 
          onClick: handleValidate, 
          loading: isValidating,
          shortcut: 'Ctrl+T'
        }
      ]
    }
  ];

  return (
    <div className={`bg-workspace-surface border-b border-workspace-border px-4 py-2 ${className}`}>
      <div className="flex items-center justify-between">
        {/* Left Section - Main Actions */}
        <div className="flex items-center space-x-1">
          {toolbarSections?.map((section, sectionIndex) => (
            <React.Fragment key={section?.label}>
              {sectionIndex > 0 && (
                <div className="w-px h-6 bg-workspace-border mx-2" />
              )}
              <div className="flex items-center space-x-1">
                {section?.actions?.map((action) => (
                  <Button
                    key={action?.id}
                    variant="ghost"
                    size="sm"
                    onClick={action?.onClick}
                    disabled={action?.disabled}
                    loading={action?.loading}
                    iconName={action?.icon}
                    iconSize={16}
                    className="h-8 px-2"
                    title={`${action?.label} (${action?.shortcut})`}
                  />
                ))}
              </div>
            </React.Fragment>
          ))}
        </div>

        {/* Center Section - Validation Status */}
        {validationStatus && (
          <div className={`
            flex items-center space-x-2 px-3 py-1 rounded-md text-sm
            ${validationStatus?.success 
              ? 'bg-success/10 text-success border border-success/20' :'bg-error/10 text-error border border-error/20'
            }
          `}>
            <Icon 
              name={validationStatus?.success ? 'CheckCircle' : 'AlertCircle'} 
              size={14} 
            />
            <span>{validationStatus?.message || (validationStatus?.success ? 'Logic flow is valid' : 'Validation errors found')}</span>
          </div>
        )}

        {/* Right Section - View Controls */}
        <div className="flex items-center space-x-2">
          {/* Zoom Controls */}
          <div className="flex items-center space-x-1 bg-workspace-panel border border-workspace-border rounded-md p-1">
            <Button
              variant="ghost"
              size="sm"
              iconName="ZoomOut"
              iconSize={14}
              className="h-6 w-6 p-0"
              title="Zoom Out (-)"
            />
            <span className="text-xs text-muted-foreground px-2 min-w-12 text-center">100%</span>
            <Button
              variant="ghost"
              size="sm"
              iconName="ZoomIn"
              iconSize={14}
              className="h-6 w-6 p-0"
              title="Zoom In (+)"
            />
          </div>

          {/* View Options */}
          <Button
            variant="ghost"
            size="sm"
            iconName="Grid3x3"
            iconSize={16}
            className="h-8 px-2"
            title="Toggle Grid"
          />
          
          <Button
            variant="ghost"
            size="sm"
            iconName="Maximize2"
            iconSize={16}
            className="h-8 px-2"
            title="Fit to Screen"
          />
        </div>
      </div>
      {/* Quick Actions Bar */}
      <div className="flex items-center justify-between mt-2 pt-2 border-t border-workspace-border">
        {/* Node Statistics */}
        <div className="flex items-center space-x-4 text-xs text-muted-foreground">
          <div className="flex items-center space-x-1">
            <Icon name="Box" size={12} />
            <span>12 Nodes</span>
          </div>
          <div className="flex items-center space-x-1">
            <Icon name="ArrowRight" size={12} />
            <span>8 Connections</span>
          </div>
          <div className="flex items-center space-x-1">
            <Icon name="AlertTriangle" size={12} />
            <span>0 Errors</span>
          </div>
        </div>

        {/* Quick Templates */}
        <div className="flex items-center space-x-1">
          <span className="text-xs text-muted-foreground mr-2">Quick Start:</span>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
          >
            API Flow
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
          >
            Form Handler
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="h-6 px-2 text-xs"
          >
            Data Filter
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NodeToolbar;