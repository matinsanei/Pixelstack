import React, { useState } from 'react';
import Icon from '../../../components/AppIcon';

/**
 * File Tree Component
 * Professional file explorer with expand/collapse
 */
export function FileTree({ selectedFile, onFileSelect }) {
  const [expandedFolders, setExpandedFolders] = useState(['src/', 'src/components/', 'src/styles/']);

  const files = [
    { name: 'src/', type: 'folder', children: [
      { name: 'App.tsx', type: 'file', icon: 'FileCode' },
      { name: 'index.tsx', type: 'file', icon: 'FileCode' },
      { name: 'components/', type: 'folder', children: [
        { name: 'Button.tsx', type: 'file', icon: 'FileCode' },
        { name: 'Card.tsx', type: 'file', icon: 'FileCode' },
      ]},
      { name: 'styles/', type: 'folder', children: [
        { name: 'index.css', type: 'file', icon: 'FileType' },
        { name: 'tailwind.css', type: 'file', icon: 'FileType' },
      ]},
    ]},
    { name: 'public/', type: 'folder', children: [
      { name: 'index.html', type: 'file', icon: 'FileType' },
    ]},
    { name: 'package.json', type: 'file', icon: 'FileJson' },
    { name: 'tsconfig.json', type: 'file', icon: 'FileJson' },
    { name: 'README.md', type: 'file', icon: 'FileText' },
  ];

  const toggleFolder = (folderName) => {
    setExpandedFolders(prev => 
      prev.includes(folderName) 
        ? prev.filter(f => f !== folderName)
        : [...prev, folderName]
    );
  };

  const getFileIcon = (file) => {
    if (file.type === 'folder') {
      return expandedFolders.includes(file.name) ? 'FolderOpen' : 'Folder';
    }
    return file.icon || 'File';
  };

  const renderFile = (file, depth = 0, parentPath = '') => {
    const fullPath = parentPath + file.name;
    const isSelected = file.name === selectedFile;
    const isExpanded = expandedFolders.includes(fullPath);
    const paddingLeft = depth * 12 + 12;

    if (file.type === 'folder') {
      return (
        <div key={fullPath}>
          <div
            className="flex items-center gap-2 py-1.5 px-3 text-gray-300 hover:bg-gray-800 cursor-pointer group transition-colors"
            style={{ paddingLeft: `${paddingLeft}px` }}
            onClick={() => toggleFolder(fullPath)}
          >
            <Icon 
              name={getFileIcon(file)} 
              size={16} 
              className="text-gray-400 group-hover:text-gray-300 flex-shrink-0"
            />
            <span className="text-sm truncate">{file.name}</span>
          </div>
          {isExpanded && file.children && (
            <div>
              {file.children.map(child => renderFile(child, depth + 1, fullPath))}
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        key={fullPath}
        className={`
          flex items-center gap-2 py-1.5 px-3 cursor-pointer text-sm group transition-colors
          ${isSelected 
            ? 'bg-blue-600 text-white' 
            : 'text-gray-300 hover:bg-gray-800'}
        `}
        style={{ paddingLeft: `${paddingLeft}px` }}
        onClick={() => onFileSelect(file.name)}
      >
        <Icon 
          name={getFileIcon(file)} 
          size={16} 
          className={`flex-shrink-0 ${isSelected ? 'text-white' : 'text-gray-400 group-hover:text-gray-300'}`}
        />
        <span className="truncate">{file.name}</span>
      </div>
    );
  };

  return (
    <div className="overflow-y-auto h-full bg-gray-900">
      <div className="py-2">
        {files.map(file => renderFile(file))}
      </div>
    </div>
  );
}
