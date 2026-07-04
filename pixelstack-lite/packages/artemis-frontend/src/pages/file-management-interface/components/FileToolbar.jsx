import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Input from '../../../components/ui/Input';
import Select from '../../../components/ui/Select';

const FileToolbar = ({
  viewMode = 'grid',
  onViewModeChange,
  sortBy = 'name',
  sortOrder = 'asc',
  onSortChange,
  searchQuery = '',
  onSearchChange,
  selectedCount = 0,
  onBulkAction,
  onUpload,
  className = ""
}) => {
  const [showBulkActions, setShowBulkActions] = useState(false);

  const viewModeOptions = [
    { value: 'grid', label: 'Grid View', icon: 'Grid3X3' },
    { value: 'list', label: 'List View', icon: 'List' }
  ];

  const sortOptions = [
    { value: 'name', label: 'Name' },
    { value: 'size', label: 'Size' },
    { value: 'modified', label: 'Modified' },
    { value: 'type', label: 'Type' }
  ];

  const bulkActions = [
    { id: 'download', label: 'Download Selected', icon: 'Download' },
    { id: 'move', label: 'Move to Folder', icon: 'FolderInput' },
    { id: 'copy', label: 'Copy Files', icon: 'Copy' },
    { id: 'delete', label: 'Delete Selected', icon: 'Trash2', variant: 'destructive' }
  ];

  const handleBulkAction = (actionId) => {
    if (onBulkAction) {
      onBulkAction(actionId);
    }
    setShowBulkActions(false);
  };

  return (
    <div className={`flex items-center justify-between p-4 bg-workspace-surface border-b border-workspace-border ${className}`}>
      {/* Left Section - Search and Filters */}
      <div className="flex items-center space-x-4">
        {/* Search */}
        <div className="relative">
          <Input
            type="search"
            placeholder="Search files..."
            value={searchQuery}
            onChange={(e) => onSearchChange && onSearchChange(e?.target?.value)}
            className="w-64 pl-10"
          />
          <Icon
            name="Search"
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
          />
        </div>

        {/* Sort Controls */}
        <div className="flex items-center space-x-2">
          <Select
            options={sortOptions}
            value={sortBy}
            onChange={(value) => onSortChange && onSortChange(value, sortOrder)}
            className="w-32"
          />
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onSortChange && onSortChange(sortBy, sortOrder === 'asc' ? 'desc' : 'asc')}
            iconName={sortOrder === 'asc' ? "ArrowUp" : "ArrowDown"}
            iconSize={16}
            className="h-10 w-10 p-0"
          />
        </div>

        {/* Bulk Actions */}
        {selectedCount > 0 && (
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowBulkActions(!showBulkActions)}
              iconName="MoreHorizontal"
              iconPosition="right"
              iconSize={16}
            >
              {selectedCount} selected
            </Button>

            {showBulkActions && (
              <div className="absolute top-full left-0 mt-1 w-48 bg-popover border border-border rounded-md shadow-lg z-50">
                <div className="py-1">
                  {bulkActions?.map((action) => (
                    <button
                      key={action?.id}
                      onClick={() => handleBulkAction(action?.id)}
                      className={`
                        w-full flex items-center px-3 py-2 text-sm transition-colors
                        ${action?.variant === 'destructive' ?'text-destructive hover:bg-destructive/10' :'text-foreground hover:bg-workspace-hover'
                        }
                      `}
                    >
                      <Icon name={action?.icon} size={14} className="mr-2" />
                      {action?.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      {/* Right Section - View Controls and Actions */}
      <div className="flex items-center space-x-2">
        {/* View Mode Toggle */}
        <div className="flex items-center bg-workspace-panel rounded-md p-1">
          {viewModeOptions?.map((option) => (
            <Button
              key={option?.value}
              variant={viewMode === option?.value ? "default" : "ghost"}
              size="sm"
              onClick={() => onViewModeChange && onViewModeChange(option?.value)}
              iconName={option?.icon}
              iconSize={16}
              className="h-8 w-8 p-0"
              title={option?.label}
            />
          ))}
        </div>

        {/* Upload Button */}
        <Button
          variant="default"
          size="sm"
          onClick={onUpload}
          iconName="Upload"
          iconPosition="left"
          iconSize={16}
        >
          Upload
        </Button>

        {/* New Folder Button */}
        <Button
          variant="outline"
          size="sm"
          onClick={() => onBulkAction && onBulkAction('newFolder')}
          iconName="FolderPlus"
          iconPosition="left"
          iconSize={16}
        >
          New Folder
        </Button>

        {/* More Actions */}
        <Button
          variant="ghost"
          size="sm"
          iconName="MoreVertical"
          iconSize={16}
          className="h-10 w-10 p-0"
        />
      </div>
      {/* Overlay for closing bulk actions */}
      {showBulkActions && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowBulkActions(false)}
        />
      )}
    </div>
  );
};

export default FileToolbar;