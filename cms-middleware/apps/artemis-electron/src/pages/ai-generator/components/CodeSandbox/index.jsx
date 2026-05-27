// src/pages/ai-generator/components/CodeSandbox/index.jsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Code, Copy, Check, Trash2, Download, Edit3, Eye,
  Plus, FolderPlus, Rocket, X
} from 'lucide-react';
import CodeViewer from './CodeViewer';
import CodeEditor from './CodeEditor';
import FileTree from './FileTree';
import { useCodeSandbox } from './useCodeSandbox';

const STORAGE_KEY = 'artemis-sandbox-files';

export default function CodeSandbox({ code: externalCode, files: externalFiles = [] }) {
  const { code: sandboxCode, updateCode, clearCode, isEditing, setIsEditing } = useCodeSandbox(externalCode);
  const [copied, setCopied] = useState(false);

  // Internal file system state – persisted in localStorage
  const [files, setFiles] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activeFilePath, setActiveFilePath] = useState('');
  const [showNewFileForm, setShowNewFileForm] = useState(false);
  const [newFilePath, setNewFilePath] = useState('');

  // Merge incoming external files whenever AI generates new content
  useEffect(() => {
    if (externalFiles && externalFiles.length > 0) {
      setFiles(externalFiles);
      setActiveFilePath(externalFiles[0].path || externalFiles[0].name);
    }
  }, [externalFiles]);

  // Persist files to localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(files));
  }, [files]);

  // Active file content
  const activeFileContent = useMemo(() => {
    if (!activeFilePath) return externalCode;
    const activeFile = files.find(f => f.path === activeFilePath);
    return activeFile ? activeFile.content : externalCode;
  }, [files, activeFilePath, externalCode]);

  // Ensure active file is valid
  useEffect(() => {
    if (files.length > 0 && !files.find(f => f.path === activeFilePath)) {
      setActiveFilePath(files[0].path);
    } else if (files.length === 0) {
      setActiveFilePath('');
    }
  }, [files]);

  // File operations
  const handleFileSelect = useCallback((path) => {
    setActiveFilePath(path);
  }, []);

  const handleCodeChange = (newCode) => {
    // Update both the local file and the sandbox code
    updateCode(newCode);
    setFiles(prev =>
      prev.map(f => (f.path === activeFilePath ? { ...f, content: newCode } : f))
    );
  };

  const handleDeleteFile = () => {
    if (!activeFilePath) return;
    setFiles(prev => prev.filter(f => f.path !== activeFilePath));
    // activeFilePath will auto-reset via useEffect
  };

  const handleAddFile = (e) => {
    e.preventDefault();
    if (!newFilePath.trim()) return;
    // Ensure path has a file name with extension
    let path = newFilePath.trim();
    if (!path.includes('.')) path += '.tsx';
    // Prevent duplicates
    if (files.some(f => f.path === path)) return;

    const newFile = {
      name: path.split('/').pop(),
      path: path,
      content: '// New file – start editing!\n',
    };
    setFiles(prev => [...prev, newFile]);
    setActiveFilePath(path);
    setNewFilePath('');
    setShowNewFileForm(false);
  };

  const handleAddFolder = () => {
    // Folders are implicitly created when a file path includes them.
    // We can create a placeholder file like ".gitkeep" inside the folder.
    // Or simply open the new file form and let the user type the path.
    // For demonstration, we open the new file form with a folder prefix.
    setNewFilePath('src/components/');
    setShowNewFileForm(true);
  };

  const handleDeploy = () => {
    // Mock deploy – in reality would send files to Challenger/Artemis
    alert('🚀 Deployment simulation started!\n\nFiles are ready to be sent to the Artemis Plugin Engine.');
  };

  const handleClearAll = () => {
    clearCode();
    setFiles([]);
    setActiveFilePath('');
    localStorage.removeItem(STORAGE_KEY);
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
    a.download = activeFilePath?.split('/').pop() || 'component.tsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  const showTree = true;

  return (
    <div className="hidden lg:flex lg:col-span-3 flex-col h-full">
      <div className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl p-2 h-full flex flex-col">
        {/* Toolbar – top row */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Code className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-semibold text-white/80">Generated Code</span>
            {activeFileContent && (
              <span className="text-xs text-white/40">
                ({activeFileContent.split('\n').length} lines)
              </span>
            )}
          </div>

          <div className="flex gap-2 flex-wrap">
            {/* New File / New Folder */}
            <button
              onClick={() => { setNewFilePath(''); setShowNewFileForm(true); }}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-white/60 hover:text-white hover:bg-white/10 transition-all"
              title="New File"
            >
              <Plus className="w-3.5 h-3.5" />
              File
            </button>
            <button
              onClick={handleAddFolder}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-white/60 hover:text-white hover:bg-white/10 transition-all"
              title="New Folder (creates placeholder file)"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Folder
            </button>

            {/* Delete file (only when a file is active) */}
            {activeFilePath && (
              <button
                onClick={handleDeleteFile}
                className="flex items-center gap-1 px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>
            )}

            {/* Divider */}
            <div className="w-px bg-white/10 mx-1" />

            {/* Existing action buttons */}
            {activeFileContent && (
              <>
                <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
                  {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button onClick={handleDownload} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button onClick={() => setIsEditing(!isEditing)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
                  {isEditing ? <Eye className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                  {isEditing ? 'View' : 'Edit'}
                </button>
              </>
            )}

            {/* Deploy button (mock) */}
            <button
              onClick={handleDeploy}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600/30 to-blue-600/30 border border-purple-400/30 text-xs text-purple-300 hover:text-white hover:shadow-lg hover:shadow-purple-500/20 transition-all"
            >
              <Rocket className="w-3.5 h-3.5" />
              Deploy
            </button>

            {/* Clear all */}
            <button onClick={handleClearAll} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/60 hover:text-white transition-all">
              <Trash2 className="w-3.5 h-3.5" />
              Clear All
            </button>
          </div>
        </div>

        {/* New file form (inline) */}
        {showNewFileForm && (
          <div className="mb-2 flex items-center gap-2">
            <form onSubmit={handleAddFile} className="flex-1 flex items-center gap-2">
              <input
                type="text"
                value={newFilePath}
                onChange={(e) => setNewFilePath(e.target.value)}
                placeholder="src/components/NewComponent.tsx"
                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder:text-white/30 focus:outline-none focus:border-purple-400/50"
                autoFocus
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded-lg bg-purple-600/30 border border-purple-400/30 text-xs text-purple-300 hover:bg-purple-600/50 hover:text-white transition-all"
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

        {/* Main Area: File Tree + Code */}
        <div className="flex-1 flex gap-1 min-h-0">
          {showTree && (
            <div className="w-44 shrink-0">
              <FileTree
                files={files}
                activeFile={activeFilePath}
                onSelectFile={handleFileSelect}
              />
            </div>
          )}

          <div className="flex-1 bg-black/40 rounded-lg border border-white/5 overflow-auto h-full">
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
                  <p>Generated component will appear here</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}