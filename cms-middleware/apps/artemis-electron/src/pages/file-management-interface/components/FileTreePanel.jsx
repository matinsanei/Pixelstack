import React, { useState, useEffect } from 'react';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';

const FileTreePanel = ({ 
  selectedFolder = null, 
  onFolderSelect, 
  onFolderCreate, 
  onFolderRename, 
  onFolderDelete,
  searchQuery = "",
  className = "" 
}) => {
  const [expandedFolders, setExpandedFolders] = useState(new Set(['root', 'assets', 'components']));
  const [contextMenu, setContextMenu] = useState(null);
  const [renamingFolder, setRenamingFolder] = useState(null);
  const [newFolderName, setNewFolderName] = useState('');

  const projectStructure = {
    id: 'root',
    name: 'WebCraft Project',
    type: 'folder',
    children: [
      {
        id: 'assets',
        name: 'assets',
        type: 'folder',
        children: [
          { id: 'images', name: 'images', type: 'folder', fileCount: 24 },
          { id: 'icons', name: 'icons', type: 'folder', fileCount: 16 },
          { id: 'fonts', name: 'fonts', type: 'folder', fileCount: 8 }
        ]
      },
      {
        id: 'components',
        name: 'components',
        type: 'folder',
        children: [
          { id: 'ui', name: 'ui', type: 'folder', fileCount: 12 },
          { id: 'layout', name: 'layout', type: 'folder', fileCount: 6 },
          { id: 'forms', name: 'forms', type: 'folder', fileCount: 9 }
        ]
      },
      {
        id: 'pages',
        name: 'pages',
        type: 'folder',
        children: [
          { id: 'home', name: 'home', type: 'folder', fileCount: 3 },
          { id: 'about', name: 'about', type: 'folder', fileCount: 2 },
          { id: 'contact', name: 'contact', type: 'folder', fileCount: 4 }
        ]
      },
      {
        id: 'styles',
        name: 'styles',
        type: 'folder',
        children: [
          { id: 'globals', name: 'globals.css', type: 'file', size: '2.4 KB' },
          { id: 'components', name: 'components.css', type: 'file', size: '1.8 KB' }
        ]
      },
      {
        id: 'utils',
        name: 'utils',
        type: 'folder',
        children: [
          { id: 'helpers', name: 'helpers.js', type: 'file', size: '3.2 KB' },
          { id: 'constants', name: 'constants.js', type: 'file', size: '1.1 KB' }
        ]
      }
    ]
  };

  const toggleFolder = (folderId) => {
    const newExpanded = new Set(expandedFolders);
    if (newExpanded?.has(folderId)) {
      newExpanded?.delete(folderId);
    } else {
      newExpanded?.add(folderId);
    }
    setExpandedFolders(newExpanded);
  };

  const handleContextMenu = (e, folder) => {
    e?.preventDefault();
    setContextMenu({
      x: e?.clientX,
      y: e?.clientY,
      folder: folder
    });
  };

  const handleRename = (folder) => {
    setRenamingFolder(folder?.id);
    setNewFolderName(folder?.name);
    setContextMenu(null);
  };

  const confirmRename = () => {
    if (onFolderRename && newFolderName?.trim()) {
      onFolderRename(renamingFolder, newFolderName?.trim());
    }
    setRenamingFolder(null);
    setNewFolderName('');
  };

  const cancelRename = () => {
    setRenamingFolder(null);
    setNewFolderName('');
  };

  const filterTree = (node, query) => {
    if (!query) return true;
    
    const matchesName = node?.name?.toLowerCase()?.includes(query?.toLowerCase());
    const hasMatchingChildren = node?.children?.some(child => filterTree(child, query));
    
    return matchesName || hasMatchingChildren;
  };

  const renderTreeNode = (node, level = 0) => {
    if (!filterTree(node, searchQuery)) return null;

    const isExpanded = expandedFolders?.has(node?.id);
    const isSelected = selectedFolder?.id === node?.id;
    const hasChildren = node?.children && node?.children?.length > 0;

    return (
      <div key={node?.id} className="select-none">
        <div
          className={`
            flex items-center py-1 px-2 rounded-md cursor-pointer transition-colors
            hover:bg-workspace-hover group
            ${isSelected ? 'bg-primary/10 text-primary' : 'text-foreground'}
          `}
          style={{ paddingLeft: `${level * 16 + 8}px` }}
          onClick={() => {
            if (node?.type === 'folder') {
              toggleFolder(node?.id);
              if (onFolderSelect) onFolderSelect(node);
            }
          }}
          onContextMenu={(e) => handleContextMenu(e, node)}
        >
          {hasChildren && (
            <Icon
              name={isExpanded ? "ChevronDown" : "ChevronRight"}
              size={14}
              className="mr-1 text-muted-foreground"
            />
          )}
          
          <Icon
            name={node?.type === 'folder' ? (isExpanded ? "FolderOpen" : "Folder") : "File"}
            size={16}
            className={`mr-2 ${isSelected ? 'text-primary' : 'text-muted-foreground'}`}
          />

          {renamingFolder === node?.id ? (
            <input
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e?.target?.value)}
              onBlur={confirmRename}
              onKeyDown={(e) => {
                if (e?.key === 'Enter') confirmRename();
                if (e?.key === 'Escape') cancelRename();
              }}
              className="flex-1 px-1 py-0 text-xs bg-input border border-border rounded"
              autoFocus
            />
          ) : (
            <span className="flex-1 text-sm truncate">{node?.name}</span>
          )}

          {node?.fileCount && (
            <span className="text-xs text-muted-foreground ml-2">
              {node?.fileCount}
            </span>
          )}

          {node?.size && (
            <span className="text-xs text-muted-foreground ml-2">
              {node?.size}
            </span>
          )}
        </div>
        {hasChildren && isExpanded && (
          <div>
            {node?.children?.map(child => renderTreeNode(child, level + 1))}
          </div>
        )}
      </div>
    );
  };

  useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    if (contextMenu) {
      document.addEventListener('click', handleClickOutside);
      return () => document.removeEventListener('click', handleClickOutside);
    }
  }, [contextMenu]);

  return (
    <div className={`h-full flex flex-col bg-workspace-panel border-r border-workspace-border ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-workspace-border">
        <h3 className="text-sm font-medium text-foreground">Project Files</h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onFolderCreate && onFolderCreate(selectedFolder?.id || 'root')}
          iconName="FolderPlus"
          iconSize={16}
          className="h-8 w-8 p-0"
        />
      </div>
      {/* Tree View */}
      <div className="flex-1 overflow-y-auto p-2">
        {renderTreeNode(projectStructure)}
      </div>
      {/* Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-popover border border-border rounded-md shadow-lg py-1 min-w-32"
          style={{ left: contextMenu?.x, top: contextMenu?.y }}
        >
          <button
            onClick={() => handleRename(contextMenu?.folder)}
            className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover"
          >
            <Icon name="Edit3" size={14} className="mr-2" />
            Rename
          </button>
          <button
            onClick={() => {
              if (onFolderCreate) onFolderCreate(contextMenu?.folder?.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover"
          >
            <Icon name="FolderPlus" size={14} className="mr-2" />
            New Folder
          </button>
          <div className="border-t border-border my-1" />
          <button
            onClick={() => {
              if (onFolderDelete) onFolderDelete(contextMenu?.folder?.id);
              setContextMenu(null);
            }}
            className="w-full flex items-center px-3 py-2 text-sm text-destructive hover:bg-workspace-hover"
          >
            <Icon name="Trash2" size={14} className="mr-2" />
            Delete
          </button>
        </div>
      )}
    </div>
  );
};

export default FileTreePanel;