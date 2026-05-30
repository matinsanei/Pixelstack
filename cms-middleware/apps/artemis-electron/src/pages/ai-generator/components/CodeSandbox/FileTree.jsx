// src/pages/ai-generator/components/CodeSandbox/FileTree.jsx
import React, { useState, useMemo, useEffect } from 'react';
import { Folder, FolderOpen, File, FileCode, ChevronRight, ChevronDown } from 'lucide-react';

// ------------------------------------------------------------------
// Icon map
// ------------------------------------------------------------------
const fileIconMap = {
  '.tsx': FileCode,
  '.jsx': FileCode,
  '.js': FileCode,
  '.ts': FileCode,
  '.css': File,
};

function getFileIcon(fileName) {
  const ext = '.' + fileName.split('.').pop();
  return fileIconMap[ext] || File;
}

// ------------------------------------------------------------------
// Build a nested tree from flat file paths
// ------------------------------------------------------------------
function buildTree(files) {
  const root = { name: '', children: {}, files: [] };

  files.forEach((file) => {
    const parts = file.path.split('/');
    let current = root;

    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        // last part → file
        current.files.push({ name: part, path: file.path, content: file.content });
      } else {
        // intermediate → folder
        if (!current.children[part]) {
          current.children[part] = { name: part, children: {}, files: [] };
        }
        current = current.children[part];
      }
    });
  });

  return root;
}

// ------------------------------------------------------------------
// TreeNode component (recursive)
// ------------------------------------------------------------------
function TreeNode({ node, depth = 0, activeFile, onSelectFile, expandedFolders, toggleFolder }) {
  const isFolder = Object.keys(node.children).length > 0 || node.files.length > 0;

  if (!isFolder && node.files.length === 0) return null; // shouldn't happen

  // For the root node we don't render a folder – just render its children
  // But we can render the root folder if we want to show "Project Files" as root,
  // Actually we already have header, so root node is the top, we'll skip rendering root.
  // Instead we render all children of root directly.
  // But this TreeNode expects to be called recursively, so we'll handle root separately.

  return (
    <div>
      {/* Folder header (skip for root) */}
      {depth > 0 && (
        <button
          onClick={() => toggleFolder(node.name, depth)}
          className="w-full flex items-center gap-1.5 px-3 py-1 text-xs text-white/60 hover:bg-white/[0.04] hover:text-white/80 transition-colors"
        >
          <span className="shrink-0 w-4 text-center">
            {expandedFolders.has(node.name + depth) ? (
              <ChevronDown className="w-3.5 h-3.5 inline" />
            ) : (
              <ChevronRight className="w-3.5 h-3.5 inline" />
            )}
          </span>
          <span className="shrink-0">
            {expandedFolders.has(node.name + depth) ? (
              <FolderOpen className="w-4 h-4 text-purple-400" />
            ) : (
              <Folder className="w-4 h-4 text-purple-400" />
            )}
          </span>
          <span className="truncate">{node.name}</span>
        </button>
      )}

      {/* Children (folders & files) when expanded or for root */}
      {(depth === 0 || expandedFolders.has(node.name + depth)) && (
        <div className={depth > 0 ? 'pl-4' : ''}>
          {/* Subfolders */}
          {Object.values(node.children).map((childFolder) => (
            <TreeNode
              key={childFolder.name}
              node={childFolder}
              depth={depth + 1}
              activeFile={activeFile}
              onSelectFile={onSelectFile}
              expandedFolders={expandedFolders}
              toggleFolder={toggleFolder}
            />
          ))}

          {/* Files */}
          {node.files.map((file) => {
            const Icon = getFileIcon(file.name);
            const isActive = file.path === activeFile;
            return (
              <button
                key={file.path}
                onClick={() => onSelectFile(file.path)}
                className={`w-full flex items-center gap-2 px-3 py-1 text-xs transition-colors ${
                  isActive
                    ? 'bg-purple-500/10 border-l-2 border-purple-400 text-white'
                    : 'text-white/60 hover:bg-white/[0.04] hover:text-white/80 border-l-2 border-transparent'
                }`}
                style={{ paddingLeft: `${12 + depth * 16}px` }} // indent files inside folders
              >
                <Icon className="w-3.5 h-3.5 text-purple-400" />
                <span className="truncate">{file.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------
// Main FileTree component
// ------------------------------------------------------------------
export default function FileTree({ files, activeFile, onSelectFile }) {
  const [expandedFolders, setExpandedFolders] = useState(new Set());

  const tree = useMemo(() => buildTree(files), [files]);

  useEffect(() => {
    const expanded = new Set();
    files.forEach((file) => {
      const path = file.path || file.name || '';
      const folders = path.split('/').slice(0, -1);
      folders.forEach((folderName, index) => expanded.add(folderName + (index + 1)));
    });
    setExpandedFolders(expanded);
  }, [files]);

  const toggleFolder = (folderName, depth) => {
    const key = folderName + depth;
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  return (
    <div className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-xl overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-purple-500/20 shrink-0">
        <FolderOpen className="w-4 h-4 text-purple-400" />
        <span className="text-xs font-semibold text-white/70 uppercase tracking-wider">Project Files</span>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {files.length === 0 ? (
          <div className="px-3 py-4 text-[11px] text-white/30 italic text-center">
            No files yet.
            <br />
            Send a prompt to generate.
          </div>
        ) : (
          <TreeNode
            node={tree}
            depth={0}
            activeFile={activeFile}
            onSelectFile={onSelectFile}
            expandedFolders={expandedFolders}
            toggleFolder={toggleFolder}
          />
        )}
      </div>
    </div>
  );
}