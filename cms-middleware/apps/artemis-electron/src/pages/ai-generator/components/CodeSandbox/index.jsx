// src/pages/ai-generator/components/CodeSandbox/index.jsx
import React, { useState, useMemo, useCallback } from 'react';
import {
  Code, Copy, Check, Trash2, Download, Edit3, Eye,
  Plus, FolderPlus, X, RadioTower, FolderTree
} from 'lucide-react';
import CodeViewer from './CodeViewer';
import CodeEditor from './CodeEditor';
import FileTree from './FileTree';

function normalizeFile(file) {
  const path = file.path || file.name || 'Component.tsx';
  return {
    ...file,
    path,
    name: file.name || path.split('/').pop(),
    content: file.content || '',
    isStreaming: Boolean(file.isStreaming),
  };
}

export default function CodeSandbox({
  code: externalCode = '',
  files: externalFiles = [],
  activeFilePath = '',
  onSelectFile,
  onCodeChange,
  onAddFile,
  onDeleteFile,
  onClearAll,
  isStreaming = false,
}) {
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showNewFileForm, setShowNewFileForm] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');
  const [showFileTree, setShowFileTree] = useState(() => window.innerWidth >= 640);

  const files = useMemo(() => externalFiles.map(normalizeFile), [externalFiles]);
  const resolvedActivePath = activeFilePath || files[0]?.path || '';
  const activeFile = useMemo(
    () => files.find(file => file.path === resolvedActivePath),
    [files, resolvedActivePath]
  );
  const activeFileContent = activeFile?.content ?? externalCode;
  const streamingFileCount = files.filter(file => file.isStreaming).length;

  const handleFileSelect = useCallback((path) => {
    onSelectFile?.(path);
  }, [onSelectFile]);

  const handleCodeChange = useCallback((newCode) => {
    onCodeChange?.(newCode);
  }, [onCodeChange]);

  const handleDeleteFile = useCallback(() => {
    onDeleteFile?.();
  }, [onDeleteFile]);

  const handleAddFile = (e) => {
    e.preventDefault();
    if (!newFilePath.trim()) return;
    let path = newFilePath.trim();
    if (!path.includes('.')) path += '.tsx';
    if (files.some(f => f.path === path)) return;

    onAddFile?.({
      name: path.split('/').pop(),
      path,
      content: '// New file - start editing!\n',
    });
    setNewFilePath('');
    setShowNewFileForm(false);
  };

  const handleAddFolder = () => {
    setNewFilePath('src/components/');
    setShowNewFileForm(true);
  };

  const handleCopy = async () => {
    if (!activeFileContent) return;
    await navigator.clipboard.writeText(activeFileContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    if (!activeFileContent) return;
    const blob = new Blob([activeFileContent], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resolvedActivePath?.split('/').pop() || 'component.tsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="bg-white/[0.02] border border-white/[0.08] rounded-lg p-2 h-full flex flex-col">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-2 sm:mb-3 gap-2 sm:gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Code className="w-4 h-4 text-white/40 shrink-0" />
            <span className="text-sm font-semibold text-white/80 truncate">Generated Code</span>
            {activeFileContent && (
              <span className="text-xs text-white/40 shrink-0">
                ({activeFileContent.split('\n').length} lines)
              </span>
            )}
            {(isStreaming || streamingFileCount > 0) && (
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/10 px-2 py-0.5 text-[11px] text-emerald-300">
                <RadioTower className="w-3 h-3 animate-pulse" />
                Streaming{streamingFileCount ? ` ${streamingFileCount} file${streamingFileCount > 1 ? 's' : ''}` : ''}
              </span>
            )}
          </div>

          <div className="flex gap-1.5 sm:gap-2 flex-wrap justify-end">
            {files.length > 0 && (
              <button
                onClick={() => setShowFileTree(!showFileTree)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs transition-all ${
                  showFileTree
                    ? 'bg-white/10 border-white/15 text-white/80'
                    : 'bg-white/5 border-white/10 text-white/60 hover:text-white hover:bg-white/10'
                }`}
                title="Toggle file tree"
              >
                <FolderTree className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Files</span>
              </button>
            )}
            <button
              onClick={() => { setNewFilePath(''); setShowNewFileForm(true); }}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-white/60 hover:text-white hover:bg-white/10 transition-all"
              title="New File"
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">File</span>
            </button>
            <button
              onClick={handleAddFolder}
              className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-white/60 hover:text-white hover:bg-white/10 transition-all"
              title="New Folder"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Folder
            </button>

            {resolvedActivePath && (
              <button
                onClick={handleDeleteFile}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Delete</span>
              </button>
            )}

            <div className="hidden sm:block w-px bg-white/10 mx-1" />

            {activeFileContent && (
              <>
                <button onClick={handleCopy} className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
                  {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button onClick={handleDownload} className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button onClick={() => setIsEditing(!isEditing)} className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
                  {isEditing ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                  {isEditing ? 'View' : 'Edit'}
                </button>
              </>
            )}

            <button onClick={onClearAll} className="flex items-center gap-1.5 px-2 sm:px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear All</span>
            </button>
          </div>
        </div>

        {showNewFileForm && (
          <div className="mb-2 flex items-center gap-2">
            <form onSubmit={handleAddFile} className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={newFilePath}
                onChange={(e) => setNewFilePath(e.target.value)}
                placeholder="src/components/NewComponent.tsx"
                className="flex-1 bg-white/[0.04] border border-white/[0.08] rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-white/20 focus:outline-none focus:border-white/[0.15]"
                autoFocus
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-indigo-600 text-xs text-white hover:bg-indigo-500 transition-all"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setShowNewFileForm(false)}
                className="p-1 rounded-lg text-white/50 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        <div className="flex-1 flex gap-1 min-h-0">
          {showFileTree && files.length > 0 && (
            <div className="w-44 shrink-0 hidden sm:block">
              <FileTree
                files={files}
                activeFile={resolvedActivePath}
                onSelectFile={handleFileSelect}
              />
            </div>
          )}

          {/* Mobile file tree (full width overlay) */}
          {showFileTree && files.length > 0 && (
            <div className="sm:hidden absolute inset-0 z-10 bg-[#050505] flex flex-col">
              <div className="flex items-center justify-between px-3 py-2 border-b border-white/[0.08]">
                <span className="text-xs font-semibold text-white/60 uppercase tracking-wider">Files</span>
                <button onClick={() => setShowFileTree(false)} className="p-1.5 rounded bg-white/[0.04] text-white/40 hover:text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <FileTree
                  files={files}
                  activeFile={resolvedActivePath}
                  onSelectFile={(path) => { handleFileSelect(path); setShowFileTree(false); }}
                />
              </div>
            </div>
          )}

          <div className="flex-1 bg-white/10 rounded-lg border border-white/5 overflow-auto h-full">
            {activeFileContent ? (
              isEditing ? (
                <CodeEditor code={activeFileContent} onChange={handleCodeChange} />
              ) : (
                <CodeViewer code={activeFileContent} />
              )
            ) : (
              <div className="flex items-center justify-center h-full text-white/40 text-sm">
                <div>
                  <Code className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p>{isStreaming ? 'Waiting for streamed files...' : 'Generated component will appear here'}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
