import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import Image from '../../../components/AppImage';

const FilePreviewPanel = ({
  selectedFile = null,
  onClose,
  onEdit,
  onDownload,
  onDelete,
  className = ""
}) => {
  const [previewMode, setPreviewMode] = useState('info');

  if (!selectedFile) {
    return (
      <div className={`h-full flex items-center justify-center bg-workspace-panel border-l border-workspace-border ${className}`}>
        <div className="text-center">
          <Icon name="FileX" size={48} className="text-muted-foreground mx-auto mb-4" />
          <p className="text-sm text-muted-foreground">Select a file to preview</p>
        </div>
      </div>);

  }

  const mockFileData = {
    id: 'f1',
    name: 'hero-banner.jpg',
    type: 'image',
    size: '2.4 MB',
    dimensions: '1920x1080',
    created: '2025-11-05T14:30:00Z',
    modified: '2025-11-07T10:30:00Z',
    path: '/assets/images/hero-banner.jpg',
    thumbnail: "https://images.unsplash.com/photo-1716378791634-90023faf85f3",
    thumbnailAlt: 'Modern office workspace with laptop and coffee cup on wooden desk',
    metadata: {
      camera: 'Canon EOS R5',
      lens: '24-70mm f/2.8',
      settings: 'f/4.0, 1/125s, ISO 400',
      colorSpace: 'sRGB'
    },
    tags: ['workspace', 'office', 'professional', 'hero'],
    usedIn: [
    { page: 'Homepage', component: 'Hero Section' },
    { page: 'About', component: 'Banner' }]

  };

  const getFileIcon = (type) => {
    const iconMap = {
      image: 'Image',
      vector: 'Shapes',
      code: 'Code',
      stylesheet: 'Palette',
      archive: 'Archive',
      document: 'FileText',
      data: 'Database',
      default: 'File'
    };
    return iconMap?.[type] || iconMap?.default;
  };

  const formatDate = (dateString) => {
    return new Date(dateString)?.toLocaleString();
  };

  const renderImagePreview = () =>
  <div className="space-y-4">
      <div className="aspect-video bg-workspace-panel rounded-lg overflow-hidden">
        <Image
        src={mockFileData?.thumbnail}
        alt={mockFileData?.thumbnailAlt}
        className="w-full h-full object-contain" />

      </div>
      
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-muted-foreground">Dimensions:</span>
          <p className="font-medium">{mockFileData?.dimensions}</p>
        </div>
        <div>
          <span className="text-muted-foreground">Color Space:</span>
          <p className="font-medium">{mockFileData?.metadata?.colorSpace}</p>
        </div>
      </div>

      {mockFileData?.metadata?.camera &&
    <div className="space-y-2">
          <h4 className="text-sm font-medium text-foreground">Camera Info</h4>
          <div className="grid grid-cols-1 gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Camera:</span>
              <span>{mockFileData?.metadata?.camera}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Lens:</span>
              <span>{mockFileData?.metadata?.lens}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Settings:</span>
              <span>{mockFileData?.metadata?.settings}</span>
            </div>
          </div>
        </div>
    }
    </div>;


  const renderCodePreview = () =>
  <div className="space-y-4">
      <div className="bg-workspace-panel rounded-lg p-4 font-mono text-sm">
        <pre className="text-foreground whitespace-pre-wrap">
        {`import React from 'react';
import Icon from '../../../components/AppIcon';

const Component = ({ title, children }) => {
  return (
    <div className="component">
      <h2>{title}</h2>
      {children}
    </div>
  );
};

export default Component;`}
        </pre>
      </div>
      
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-muted-foreground">Language:</span>
          <p className="font-medium">JavaScript</p>
        </div>
        <div>
          <span className="text-muted-foreground">Lines:</span>
          <p className="font-medium">12</p>
        </div>
      </div>
    </div>;


  const renderFileInfo = () =>
  <div className="space-y-6">
      {/* Basic Info */}
      <div className="space-y-4">
        <h4 className="text-sm font-medium text-foreground">File Information</h4>
        <div className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Name:</span>
            <span className="font-medium">{mockFileData?.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Size:</span>
            <span className="font-medium">{mockFileData?.size}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Type:</span>
            <span className="font-medium capitalize">{mockFileData?.type}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Path:</span>
            <span className="font-medium text-xs">{mockFileData?.path}</span>
          </div>
        </div>
      </div>

      {/* Dates */}
      <div className="space-y-4">
        <h4 className="text-sm font-medium text-foreground">Timestamps</h4>
        <div className="space-y-3">
          <div className="flex justify-between">
            <span className="text-muted-foreground">Created:</span>
            <span className="font-medium text-xs">{formatDate(mockFileData?.created)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-muted-foreground">Modified:</span>
            <span className="font-medium text-xs">{formatDate(mockFileData?.modified)}</span>
          </div>
        </div>
      </div>

      {/* Tags */}
      {mockFileData?.tags &&
    <div className="space-y-4">
          <h4 className="text-sm font-medium text-foreground">Tags</h4>
          <div className="flex flex-wrap gap-2">
            {mockFileData?.tags?.map((tag, index) =>
        <span
          key={index}
          className="px-2 py-1 bg-workspace-panel text-xs rounded-md text-muted-foreground">

                {tag}
              </span>
        )}
          </div>
        </div>
    }

      {/* Usage */}
      {mockFileData?.usedIn &&
    <div className="space-y-4">
          <h4 className="text-sm font-medium text-foreground">Used In</h4>
          <div className="space-y-2">
            {mockFileData?.usedIn?.map((usage, index) =>
        <div key={index} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{usage?.page}:</span>
                <span className="font-medium">{usage?.component}</span>
              </div>
        )}
          </div>
        </div>
    }
    </div>;


  return (
    <div className={`h-full flex flex-col bg-workspace-surface border-l border-workspace-border ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <div className="flex items-center space-x-2">
          <Icon name={getFileIcon(mockFileData?.type)} size={20} className="text-primary" />
          <div>
            <h3 className="text-sm font-medium text-foreground truncate">{mockFileData?.name}</h3>
            <p className="text-xs text-muted-foreground">{mockFileData?.size}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={onClose}
          iconName="X"
          iconSize={16}
          className="h-8 w-8 p-0" />

      </div>
      {/* Preview Tabs */}
      <div className="flex border-b border-workspace-border">
        <button
          onClick={() => setPreviewMode('preview')}
          className={`
            flex-1 px-4 py-2 text-sm font-medium transition-colors
            ${previewMode === 'preview' ? 'text-primary border-b-2 border-primary bg-workspace-hover' : 'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'}
          `
          }>

          Preview
        </button>
        <button
          onClick={() => setPreviewMode('info')}
          className={`
            flex-1 px-4 py-2 text-sm font-medium transition-colors
            ${previewMode === 'info' ? 'text-primary border-b-2 border-primary bg-workspace-hover' : 'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'}
          `
          }>

          Info
        </button>
      </div>
      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {previewMode === 'preview' &&
        <>
            {mockFileData?.type === 'image' && renderImagePreview()}
            {mockFileData?.type === 'code' && renderCodePreview()}
            {!['image', 'code']?.includes(mockFileData?.type) &&
          <div className="flex items-center justify-center h-32 bg-workspace-panel rounded-lg">
                <div className="text-center">
                  <Icon name={getFileIcon(mockFileData?.type)} size={32} className="text-muted-foreground mx-auto mb-2" />
                  <p className="text-sm text-muted-foreground">Preview not available</p>
                </div>
              </div>
          }
          </>
        }
        
        {previewMode === 'info' && renderFileInfo()}
      </div>
      {/* Actions */}
      <div className="p-4 border-t border-workspace-border space-y-2">
        <Button
          variant="default"
          size="sm"
          onClick={onEdit}
          iconName="Edit3"
          iconPosition="left"
          iconSize={16}
          fullWidth>

          Edit File
        </Button>
        
        <div className="flex space-x-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onDownload}
            iconName="Download"
            iconPosition="left"
            iconSize={16}
            className="flex-1">

            Download
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={onDelete}
            iconName="Trash2"
            iconPosition="left"
            iconSize={16}
            className="flex-1">

            Delete
          </Button>
        </div>
      </div>
    </div>);

};

export default FilePreviewPanel;