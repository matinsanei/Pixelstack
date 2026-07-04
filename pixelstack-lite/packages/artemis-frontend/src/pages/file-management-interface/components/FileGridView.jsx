import React, { useState, useRef } from 'react';
import Icon from '../../../components/AppIcon';

import Image from '../../../components/AppImage';

const FileGridView = ({
  files = [],
  viewMode = 'grid',
  selectedFiles = [],
  onFileSelect,
  onFileOpen,
  onFileDelete,
  onFileRename,
  sortBy = 'name',
  sortOrder = 'asc',
  className = ""
}) => {
  const [dragOver, setDragOver] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const [renamingFile, setRenamingFile] = useState(null);
  const [newFileName, setNewFileName] = useState('');
  const fileInputRef = useRef(null);

  const mockFiles = [
  {
    id: 'f1',
    name: 'hero-banner.jpg',
    type: 'image',
    size: '2.4 MB',
    modified: '2025-11-07T10:30:00Z',
    thumbnail: "https://images.unsplash.com/photo-1716378791634-90023faf85f3",
    thumbnailAlt: 'Modern office workspace with laptop and coffee cup on wooden desk'
  },
  {
    id: 'f2',
    name: 'logo-design.svg',
    type: 'vector',
    size: '45 KB',
    modified: '2025-11-07T09:15:00Z',
    thumbnail: "https://images.unsplash.com/photo-1708516680374-ca7f7e7684e1",
    thumbnailAlt: 'Colorful geometric logo design with abstract shapes and vibrant colors'
  },
  {
    id: 'f3',
    name: 'main-component.jsx',
    type: 'code',
    size: '12 KB',
    modified: '2025-11-07T11:45:00Z',
    language: 'javascript'
  },
  {
    id: 'f4',
    name: 'styles.css',
    type: 'stylesheet',
    size: '8.2 KB',
    modified: '2025-11-07T08:20:00Z',
    language: 'css'
  },
  {
    id: 'f5',
    name: 'product-gallery.zip',
    type: 'archive',
    size: '15.7 MB',
    modified: '2025-11-06T16:30:00Z'
  },
  {
    id: 'f6',
    name: 'team-photo.png',
    type: 'image',
    size: '3.1 MB',
    modified: '2025-11-07T12:00:00Z',
    thumbnail: "https://images.unsplash.com/photo-1665302606498-94756c22cfd7",
    thumbnailAlt: 'Professional team of five diverse business people in suits standing together in modern office'
  },
  {
    id: 'f7',
    name: 'config.json',
    type: 'data',
    size: '2.1 KB',
    modified: '2025-11-07T07:45:00Z',
    language: 'json'
  },
  {
    id: 'f8',
    name: 'documentation.pdf',
    type: 'document',
    size: '890 KB',
    modified: '2025-11-06T14:20:00Z'
  }];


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

  const getFileColor = (type) => {
    const colorMap = {
      image: 'text-blue-600',
      vector: 'text-purple-600',
      code: 'text-green-600',
      stylesheet: 'text-pink-600',
      archive: 'text-orange-600',
      document: 'text-red-600',
      data: 'text-yellow-600',
      default: 'text-muted-foreground'
    };
    return colorMap?.[type] || colorMap?.default;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now - date);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) return 'Today';
    if (diffDays === 2) return 'Yesterday';
    if (diffDays <= 7) return `${diffDays - 1} days ago`;
    return date?.toLocaleDateString();
  };

  const handleContextMenu = (e, file) => {
    e?.preventDefault();
    setContextMenu({
      x: e?.clientX,
      y: e?.clientY,
      file: file
    });
  };

  const handleRename = (file) => {
    setRenamingFile(file?.id);
    setNewFileName(file?.name);
    setContextMenu(null);
  };

  const confirmRename = () => {
    if (onFileRename && newFileName?.trim()) {
      onFileRename(renamingFile, newFileName?.trim());
    }
    setRenamingFile(null);
    setNewFileName('');
  };

  const handleDragOver = (e) => {
    e?.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e?.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e?.preventDefault();
    setDragOver(false);
    // Handle file drop logic here
  };

  const renderGridItem = (file) => {
    const isSelected = selectedFiles?.includes(file?.id);

    return (
      <div
        key={file?.id}
        className={`
          group relative p-4 rounded-lg border-2 transition-all cursor-pointer
          hover:border-primary/50 hover:shadow-md
          ${isSelected ? 'border-primary bg-primary/5' : 'border-workspace-border bg-workspace-surface'}
        `}
        onClick={() => onFileSelect && onFileSelect(file?.id)}
        onDoubleClick={() => onFileOpen && onFileOpen(file)}
        onContextMenu={(e) => handleContextMenu(e, file)}>

        {/* Thumbnail/Icon */}
        <div className="aspect-square mb-3 flex items-center justify-center bg-workspace-panel rounded-md overflow-hidden">
          {file?.thumbnail ?
          <Image
            src={file?.thumbnail}
            alt={file?.thumbnailAlt}
            className="w-full h-full object-cover" /> :


          <Icon
            name={getFileIcon(file?.type)}
            size={32}
            className={getFileColor(file?.type)} />

          }
        </div>
        {/* File Info */}
        <div className="space-y-1">
          {renamingFile === file?.id ?
          <input
            type="text"
            value={newFileName}
            onChange={(e) => setNewFileName(e?.target?.value)}
            onBlur={confirmRename}
            onKeyDown={(e) => {
              if (e?.key === 'Enter') confirmRename();
              if (e?.key === 'Escape') setRenamingFile(null);
            }}
            className="w-full px-1 py-0 text-xs bg-input border border-border rounded"
            autoFocus /> :


          <p className="text-sm font-medium text-foreground truncate" title={file?.name}>
              {file?.name}
            </p>
          }
          
          <p className="text-xs text-muted-foreground">{file?.size}</p>
          <p className="text-xs text-muted-foreground">{formatDate(file?.modified)}</p>
        </div>
        {/* Selection Indicator */}
        {isSelected &&
        <div className="absolute top-2 right-2 w-5 h-5 bg-primary rounded-full flex items-center justify-center">
            <Icon name="Check" size={12} color="white" />
          </div>
        }
      </div>);

  };

  const renderListItem = (file) => {
    const isSelected = selectedFiles?.includes(file?.id);

    return (
      <div
        key={file?.id}
        className={`
          flex items-center p-3 rounded-md transition-colors cursor-pointer
          hover:bg-workspace-hover
          ${isSelected ? 'bg-primary/5 border-l-2 border-primary' : ''}
        `}
        onClick={() => onFileSelect && onFileSelect(file?.id)}
        onDoubleClick={() => onFileOpen && onFileOpen(file)}
        onContextMenu={(e) => handleContextMenu(e, file)}>

        {/* Icon/Thumbnail */}
        <div className="w-8 h-8 mr-3 flex items-center justify-center">
          {file?.thumbnail ?
          <Image
            src={file?.thumbnail}
            alt={file?.thumbnailAlt}
            className="w-8 h-8 object-cover rounded" /> :


          <Icon
            name={getFileIcon(file?.type)}
            size={20}
            className={getFileColor(file?.type)} />

          }
        </div>
        {/* File Name */}
        <div className="flex-1 min-w-0">
          {renamingFile === file?.id ?
          <input
            type="text"
            value={newFileName}
            onChange={(e) => setNewFileName(e?.target?.value)}
            onBlur={confirmRename}
            onKeyDown={(e) => {
              if (e?.key === 'Enter') confirmRename();
              if (e?.key === 'Escape') setRenamingFile(null);
            }}
            className="w-full px-1 py-0 text-sm bg-input border border-border rounded"
            autoFocus /> :


          <p className="text-sm font-medium text-foreground truncate">{file?.name}</p>
          }
        </div>
        {/* File Size */}
        <div className="w-20 text-right">
          <p className="text-sm text-muted-foreground">{file?.size}</p>
        </div>
        {/* Modified Date */}
        <div className="w-24 text-right">
          <p className="text-sm text-muted-foreground">{formatDate(file?.modified)}</p>
        </div>
        {/* Selection Indicator */}
        {isSelected &&
        <div className="w-5 h-5 ml-3 bg-primary rounded-full flex items-center justify-center">
            <Icon name="Check" size={12} color="white" />
          </div>
        }
      </div>);

  };

  return (
    <div className={`h-full flex flex-col ${className}`}>
      {/* Drop Zone Overlay */}
      {dragOver &&
      <div className="absolute inset-0 bg-primary/10 border-2 border-dashed border-primary rounded-lg flex items-center justify-center z-10">
          <div className="text-center">
            <Icon name="Upload" size={48} className="text-primary mx-auto mb-2" />
            <p className="text-lg font-medium text-primary">Drop files here to upload</p>
          </div>
        </div>
      }
      {/* File Grid/List */}
      <div
        className="flex-1 overflow-y-auto p-4"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}>

        {viewMode === 'grid' ?
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
            {mockFiles?.map(renderGridItem)}
          </div> :

        <div className="space-y-1">
            {mockFiles?.map(renderListItem)}
          </div>
        }
      </div>
      {/* Context Menu */}
      {contextMenu &&
      <div
        className="fixed z-50 bg-popover border border-border rounded-md shadow-lg py-1 min-w-40"
        style={{ left: contextMenu?.x, top: contextMenu?.y }}>

          <button
          onClick={() => {
            if (onFileOpen) onFileOpen(contextMenu?.file);
            setContextMenu(null);
          }}
          className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover">

            <Icon name="Eye" size={14} className="mr-2" />
            Open
          </button>
          <button
          onClick={() => handleRename(contextMenu?.file)}
          className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover">

            <Icon name="Edit3" size={14} className="mr-2" />
            Rename
          </button>
          <button
          onClick={() => {
            // Handle download
            setContextMenu(null);
          }}
          className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover">

            <Icon name="Download" size={14} className="mr-2" />
            Download
          </button>
          <div className="border-t border-border my-1" />
          <button
          onClick={() => {
            if (onFileDelete) onFileDelete(contextMenu?.file?.id);
            setContextMenu(null);
          }}
          className="w-full flex items-center px-3 py-2 text-sm text-destructive hover:bg-workspace-hover">

            <Icon name="Trash2" size={14} className="mr-2" />
            Delete
          </button>
        </div>
      }
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {

          // Handle file upload
        }} />
    </div>);

};

export default FileGridView;