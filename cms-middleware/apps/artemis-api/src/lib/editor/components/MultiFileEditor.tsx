import React, { useState, useCallback } from 'react';
import { MonacoEditor } from './MonacoEditor';
import type { MultiFileEditorProps } from '../types';

/**
 * Multi-File Editor with Tabs
 * 
 * Supports multiple open files with tab switching
 * 
 * @example
 * ```tsx
 * <MultiFileEditor
 *   files={[
 *     { id: '1', name: 'App.tsx', path: '/src/App.tsx', language: 'tsx', content: '...' },
 *     { id: '2', name: 'index.ts', path: '/src/index.ts', language: 'typescript', content: '...' }
 *   ]}
 *   activeFileId="1"
 *   onFileChange={(id, content) => updateFile(id, content)}
 * />
 * ```
 */
export const MultiFileEditor: React.FC<MultiFileEditorProps> = ({
  files,
  activeFileId,
  theme = 'vs-dark',
  options,
  onFileChange,
  onFileSelect,
  onFileClose,
  onFileCreate,
  className = '',
}) => {
  const [activeId, setActiveId] = useState<string>(
    activeFileId || (files.length > 0 ? files[0]?.id || '' : '')
  );

  const activeFile = files.find((f) => f.id === activeId);

  const handleTabClick = useCallback(
    (fileId: string) => {
      setActiveId(fileId);
      if (onFileSelect) {
        onFileSelect(fileId);
      }
    },
    [onFileSelect]
  );

  const handleTabClose = useCallback(
    (fileId: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (onFileClose) {
        onFileClose(fileId);
      }
      // Switch to another tab if closing active
      if (fileId === activeId) {
        const remainingFiles = files.filter((f) => f.id !== fileId);
        if (remainingFiles.length > 0) {
          setActiveId(remainingFiles[0]?.id || '');
        }
      }
    },
    [onFileClose, activeId, files]
  );

  const handleEditorChange = useCallback(
    (content: string) => {
      if (activeFile && onFileChange) {
        onFileChange(activeFile.id, content);
      }
    },
    [activeFile, onFileChange]
  );

  return (
    <div className={`flex flex-col h-full ${className}`}>
      {/* Tab bar */}
      <div className="flex items-center bg-gray-800 border-b border-gray-700 overflow-x-auto">
        {files.map((file) => (
          <div
            key={file.id}
            className={`
              flex items-center gap-2 px-4 py-2 cursor-pointer
              border-r border-gray-700 hover:bg-gray-700 transition-colors
              ${file.id === activeId ? 'bg-gray-700 text-white' : 'text-gray-400'}
              ${file.isDirty ? 'italic' : ''}
            `}
            onClick={() => handleTabClick(file.id)}
          >
            <span className="text-sm font-medium">{file.name}</span>
            {file.isDirty && (
              <span className="w-2 h-2 rounded-full bg-blue-500" title="Unsaved changes" />
            )}
            <button
              className="ml-2 text-gray-400 hover:text-white"
              onClick={(e) => handleTabClose(file.id, e)}
              title="Close file"
            >
              ×
            </button>
          </div>
        ))}
        {onFileCreate && (
          <button
            className="px-4 py-2 text-gray-400 hover:text-white hover:bg-gray-700"
            onClick={onFileCreate}
            title="New file"
          >
            +
          </button>
        )}
      </div>

      {/* Editor */}
      <div className="flex-1">
        {activeFile ? (
          <MonacoEditor
            key={activeFile.id} // Remount on file change
            value={activeFile.content}
            language={activeFile.language}
            theme={theme}
            options={options}
            onChange={handleEditorChange}
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-500">
            No file selected
          </div>
        )}
      </div>
    </div>
  );
};

export default MultiFileEditor;
