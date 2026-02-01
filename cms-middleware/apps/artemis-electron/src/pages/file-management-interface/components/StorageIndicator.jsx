import React from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const StorageIndicator = ({ 
  usedStorage = 2.4, 
  totalStorage = 10, 
  onOptimize,
  className = "" 
}) => {
  const usagePercentage = (usedStorage / totalStorage) * 100;
  const remainingStorage = totalStorage - usedStorage;

  const getStorageColor = () => {
    if (usagePercentage >= 90) return 'bg-destructive';
    if (usagePercentage >= 75) return 'bg-warning';
    return 'bg-primary';
  };

  const getStorageStatus = () => {
    if (usagePercentage >= 90) return { text: 'Storage Almost Full', color: 'text-destructive' };
    if (usagePercentage >= 75) return { text: 'Storage Warning', color: 'text-warning' };
    return { text: 'Storage Healthy', color: 'text-success' };
  };

  const storageBreakdown = [
    { type: 'Images', size: 1.2, color: 'bg-blue-500', percentage: (1.2 / usedStorage) * 100 },
    { type: 'Documents', size: 0.8, color: 'bg-green-500', percentage: (0.8 / usedStorage) * 100 },
    { type: 'Code Files', size: 0.3, color: 'bg-purple-500', percentage: (0.3 / usedStorage) * 100 },
    { type: 'Other', size: 0.1, color: 'bg-gray-500', percentage: (0.1 / usedStorage) * 100 }
  ];

  const optimizationSuggestions = [
    { 
      type: 'Compress Images', 
      potential: '0.4 GB', 
      icon: 'Image',
      description: 'Optimize large image files'
    },
    { 
      type: 'Remove Duplicates', 
      potential: '0.2 GB', 
      icon: 'Copy',
      description: 'Delete duplicate files'
    },
    { 
      type: 'Archive Old Files', 
      potential: '0.3 GB', 
      icon: 'Archive',
      description: 'Move unused files to archive'
    }
  ];

  const status = getStorageStatus();

  return (
    <div className={`bg-workspace-surface border border-workspace-border rounded-lg p-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center space-x-2">
          <Icon name="HardDrive" size={20} className="text-muted-foreground" />
          <h3 className="text-sm font-medium text-foreground">Storage Usage</h3>
        </div>
        <span className={`text-xs font-medium ${status?.color}`}>
          {status?.text}
        </span>
      </div>
      {/* Storage Bar */}
      <div className="space-y-2 mb-4">
        <div className="flex justify-between text-sm">
          <span className="text-muted-foreground">
            {usedStorage?.toFixed(1)} GB of {totalStorage} GB used
          </span>
          <span className="text-foreground font-medium">
            {usagePercentage?.toFixed(1)}%
          </span>
        </div>
        
        <div className="w-full bg-muted rounded-full h-2">
          <div
            className={`h-2 rounded-full transition-all duration-300 ${getStorageColor()}`}
            style={{ width: `${Math.min(usagePercentage, 100)}%` }}
          />
        </div>
        
        <div className="text-xs text-muted-foreground">
          {remainingStorage?.toFixed(1)} GB remaining
        </div>
      </div>
      {/* Storage Breakdown */}
      <div className="space-y-3 mb-4">
        <h4 className="text-xs font-medium text-foreground uppercase tracking-wide">
          Storage Breakdown
        </h4>
        
        <div className="space-y-2">
          {storageBreakdown?.map((item, index) => (
            <div key={index} className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${item?.color}`} />
                <span className="text-sm text-foreground">{item?.type}</span>
              </div>
              <div className="text-right">
                <span className="text-sm text-muted-foreground">
                  {item?.size?.toFixed(1)} GB
                </span>
                <div className="text-xs text-muted-foreground">
                  {item?.percentage?.toFixed(0)}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {/* Optimization Suggestions */}
      {usagePercentage > 60 && (
        <div className="space-y-3 pt-4 border-t border-workspace-border">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-medium text-foreground uppercase tracking-wide">
              Optimization
            </h4>
            <Button
              variant="ghost"
              size="sm"
              onClick={onOptimize}
              iconName="Zap"
              iconSize={14}
              className="h-6 px-2 text-xs"
            >
              Optimize
            </Button>
          </div>
          
          <div className="space-y-2">
            {optimizationSuggestions?.map((suggestion, index) => (
              <div key={index} className="flex items-center justify-between p-2 bg-workspace-panel rounded-md">
                <div className="flex items-center space-x-2">
                  <Icon name={suggestion?.icon} size={14} className="text-muted-foreground" />
                  <div>
                    <p className="text-xs font-medium text-foreground">{suggestion?.type}</p>
                    <p className="text-xs text-muted-foreground">{suggestion?.description}</p>
                  </div>
                </div>
                <span className="text-xs font-medium text-success">
                  +{suggestion?.potential}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
      {/* Quick Actions */}
      <div className="flex space-x-2 pt-4 border-t border-workspace-border">
        <Button
          variant="outline"
          size="sm"
          iconName="Trash2"
          iconPosition="left"
          iconSize={14}
          className="flex-1 text-xs"
        >
          Clean Up
        </Button>
        <Button
          variant="outline"
          size="sm"
          iconName="Settings"
          iconPosition="left"
          iconSize={14}
          className="flex-1 text-xs"
        >
          Settings
        </Button>
      </div>
    </div>
  );
};

export default StorageIndicator;