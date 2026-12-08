import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Select from '../../../components/ui/Select';

const PreviewControlBar = ({
  currentDevice = 'desktop',
  onDeviceChange,
  currentPage = 'home',
  onPageChange,
  pages = [],
  isLoading = false,
  onRefresh,
  onShare,
  customDimensions = { width: 1920, height: 1080 },
  onDimensionsChange,
  orientation = 'landscape',
  onOrientationChange
}) => {
  const [showCustomDimensions, setShowCustomDimensions] = useState(false);
  const [tempDimensions, setTempDimensions] = useState(customDimensions);

  const devicePresets = [
    { value: 'desktop', label: 'Desktop', icon: 'Monitor', width: 1920, height: 1080 },
    { value: 'laptop', label: 'Laptop', icon: 'Laptop', width: 1366, height: 768 },
    { value: 'tablet', label: 'Tablet', icon: 'Tablet', width: 768, height: 1024 },
    { value: 'mobile', label: 'Mobile', icon: 'Smartphone', width: 375, height: 667 },
    { value: 'custom', label: 'Custom', icon: 'Settings', width: 0, height: 0 }
  ];

  const pageOptions = pages?.map(page => ({
    value: page?.id,
    label: page?.name,
    description: page?.path
  }));

  const handleDeviceChange = (device) => {
    const preset = devicePresets?.find(p => p?.value === device);
    if (preset && device !== 'custom') {
      const dimensions = orientation === 'portrait' && (device === 'tablet' || device === 'mobile')
        ? { width: preset?.height, height: preset?.width }
        : { width: preset?.width, height: preset?.height };
      
      if (onDimensionsChange) {
        onDimensionsChange(dimensions);
      }
    }
    
    if (device === 'custom') {
      setShowCustomDimensions(true);
    } else {
      setShowCustomDimensions(false);
    }
    
    if (onDeviceChange) {
      onDeviceChange(device);
    }
  };

  const handleOrientationToggle = () => {
    const newOrientation = orientation === 'landscape' ? 'portrait' : 'landscape';
    const newDimensions = {
      width: customDimensions?.height,
      height: customDimensions?.width
    };
    
    if (onOrientationChange) {
      onOrientationChange(newOrientation);
    }
    if (onDimensionsChange) {
      onDimensionsChange(newDimensions);
    }
  };

  const handleCustomDimensionsApply = () => {
    if (onDimensionsChange) {
      onDimensionsChange(tempDimensions);
    }
    setShowCustomDimensions(false);
  };

  const currentPreset = devicePresets?.find(p => p?.value === currentDevice);

  return (
    <div className="flex items-center justify-between p-4 bg-workspace-surface border-b border-workspace-border">
      {/* Left Section - Device Controls */}
      <div className="flex items-center space-x-4">
        {/* Device Selector */}
        <div className="flex items-center space-x-2">
          <Icon name={currentPreset?.icon || 'Monitor'} size={16} className="text-muted-foreground" />
          <Select
            options={devicePresets?.map(preset => ({
              value: preset?.value,
              label: preset?.label,
              description: preset?.value !== 'custom' ? `${preset?.width} × ${preset?.height}` : 'Custom size'
            }))}
            value={currentDevice}
            onChange={handleDeviceChange}
            className="w-40"
          />
        </div>

        {/* Orientation Toggle */}
        {(currentDevice === 'tablet' || currentDevice === 'mobile') && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleOrientationToggle}
            iconName={orientation === 'landscape' ? 'RotateCcw' : 'RotateCw'}
            iconSize={16}
            className="h-8"
            title={`Switch to ${orientation === 'landscape' ? 'portrait' : 'landscape'}`}
          />
        )}

        {/* Custom Dimensions */}
        {showCustomDimensions && (
          <div className="flex items-center space-x-2 p-2 bg-workspace-panel border border-workspace-border rounded-md">
            <input
              type="number"
              placeholder="Width"
              value={tempDimensions?.width}
              onChange={(e) => setTempDimensions(prev => ({ ...prev, width: parseInt(e?.target?.value) || 0 }))}
              className="w-20 px-2 py-1 text-sm border border-border rounded"
            />
            <span className="text-muted-foreground">×</span>
            <input
              type="number"
              placeholder="Height"
              value={tempDimensions?.height}
              onChange={(e) => setTempDimensions(prev => ({ ...prev, height: parseInt(e?.target?.value) || 0 }))}
              className="w-20 px-2 py-1 text-sm border border-border rounded"
            />
            <Button
              variant="default"
              size="sm"
              onClick={handleCustomDimensionsApply}
              iconName="Check"
              iconSize={14}
              className="h-8 px-2"
            />
          </div>
        )}

        {/* Current Dimensions Display */}
        <div className="text-sm text-muted-foreground">
          {customDimensions?.width} × {customDimensions?.height}
        </div>
      </div>
      {/* Center Section - Page Navigation */}
      <div className="flex items-center space-x-4">
        <div className="flex items-center space-x-2">
          <Icon name="Globe" size={16} className="text-muted-foreground" />
          <Select
            options={pageOptions}
            value={currentPage}
            onChange={onPageChange}
            placeholder="Select page"
            className="w-48"
          />
        </div>

        {/* Page Navigation Buttons */}
        <div className="flex items-center space-x-1">
          <Button
            variant="ghost"
            size="sm"
            iconName="ChevronLeft"
            iconSize={16}
            className="h-8 px-2"
            title="Previous page"
          />
          <Button
            variant="ghost"
            size="sm"
            iconName="ChevronRight"
            iconSize={16}
            className="h-8 px-2"
            title="Next page"
          />
        </div>
      </div>
      {/* Right Section - Actions */}
      <div className="flex items-center space-x-2">
        {/* Refresh */}
        <Button
          variant="ghost"
          size="sm"
          onClick={onRefresh}
          loading={isLoading}
          iconName="RefreshCw"
          iconSize={16}
          className="h-8 px-2"
          title="Refresh preview"
        />

        {/* Developer Tools */}
        <Button
          variant="ghost"
          size="sm"
          iconName="Code"
          iconSize={16}
          className="h-8 px-2"
          title="Open developer tools"
        />

        {/* Share */}
        <Button
          variant="outline"
          size="sm"
          onClick={onShare}
          iconName="Share"
          iconPosition="left"
          iconSize={16}
          className="h-8"
        >
          Share
        </Button>

        {/* Fullscreen */}
        <Button
          variant="ghost"
          size="sm"
          iconName="Maximize"
          iconSize={16}
          className="h-8 px-2"
          title="Enter fullscreen"
        />
      </div>
    </div>
  );
};

export default PreviewControlBar;