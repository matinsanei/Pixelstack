import React, { useState } from 'react';

import Button from '../../../components/ui/Button';

const CanvasToolbar = ({
  onUndo,
  onRedo,
  onSave,
  onPreview,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  canUndo = false,
  canRedo = false,
  hasUnsavedChanges = false,
  zoomLevel = 100,
  className = ""
}) => {
  const [isGridVisible, setIsGridVisible] = useState(true);
  const [isSnapEnabled, setIsSnapEnabled] = useState(true);

  const handleGridToggle = () => {
    setIsGridVisible(!isGridVisible);
  };

  const handleSnapToggle = () => {
    setIsSnapEnabled(!isSnapEnabled);
  };

  return (
    <div className={`flex items-center justify-between bg-workspace-surface border-b border-workspace-border px-4 py-2 ${className}`}>
      {/* Left Section - History Controls */}
      <div className="flex items-center space-x-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onUndo}
          disabled={!canUndo}
          iconName="Undo2"
          iconSize={16}
          className="h-8 px-2"
          title="Undo (Ctrl+Z)"
        />
        <Button
          variant="ghost"
          size="sm"
          onClick={onRedo}
          disabled={!canRedo}
          iconName="Redo2"
          iconSize={16}
          className="h-8 px-2"
          title="Redo (Ctrl+Y)"
        />
        
        <div className="w-px h-6 bg-border mx-2" />
        
        {/* Grid and Snap Controls */}
        <Button
          variant={isGridVisible ? "default" : "ghost"}
          size="sm"
          onClick={handleGridToggle}
          iconName="Grid3X3"
          iconSize={16}
          className="h-8 px-2"
          title="Toggle Grid"
        />
        <Button
          variant={isSnapEnabled ? "default" : "ghost"}
          size="sm"
          onClick={handleSnapToggle}
          iconName="Magnet"
          iconSize={16}
          className="h-8 px-2"
          title="Toggle Snap to Grid"
        />
      </div>

      {/* Center Section - Zoom Controls */}
      <div className="flex items-center space-x-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={onZoomOut}
          iconName="ZoomOut"
          iconSize={16}
          className="h-8 px-2"
          title="Zoom Out"
        />
        
        <div className="flex items-center space-x-2 px-3 py-1 bg-workspace-panel border border-workspace-border rounded-md">
          <span className="text-sm font-medium text-foreground">{zoomLevel}%</span>
        </div>
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onZoomIn}
          iconName="ZoomIn"
          iconSize={16}
          className="h-8 px-2"
          title="Zoom In"
        />
        
        <Button
          variant="ghost"
          size="sm"
          onClick={onResetZoom}
          iconName="RotateCcw"
          iconSize={16}
          className="h-8 px-2"
          title="Reset Zoom"
        />
      </div>

      {/* Right Section - Actions */}
      <div className="flex items-center space-x-2">
        {hasUnsavedChanges && (
          <div className="flex items-center space-x-1 text-xs text-muted-foreground">
            <div className="w-2 h-2 bg-warning rounded-full" />
            <span>Unsaved</span>
          </div>
        )}
        
        <Button
          variant={hasUnsavedChanges ? "default" : "ghost"}
          size="sm"
          onClick={onSave}
          iconName="Save"
          iconPosition="left"
          iconSize={16}
          className="h-8"
        >
          Save
        </Button>
        
        <Button
          variant="outline"
          size="sm"
          onClick={onPreview}
          iconName="Eye"
          iconPosition="left"
          iconSize={16}
          className="h-8"
        >
          Preview
        </Button>
      </div>
    </div>
  );
};

export default CanvasToolbar;