import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarToggleSystem from '../../components/ui/SidebarToggleSystem';
import ModeTransitionController from '../../components/ui/ModeTransitionController';
import FileTreePanel from './components/FileTreePanel';
import FileGridView from './components/FileGridView';
import FileToolbar from './components/FileToolbar';
import StorageIndicator from './components/StorageIndicator';
import FilePreviewPanel from './components/FilePreviewPanel';

const FileManagementInterface = () => {
  const navigate = useNavigate();
  const [leftPanelVisible, setLeftPanelVisible] = useState(true);
  const [rightPanelVisible, setRightPanelVisible] = useState(false);
  const [selectedFolder, setSelectedFolder] = useState(null);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [viewMode, setViewMode] = useState('grid');
  const [sortBy, setSortBy] = useState('name');
  const [sortOrder, setSortOrder] = useState('asc');
  const [searchQuery, setSearchQuery] = useState('');
  const [workspaceState, setWorkspaceState] = useState({});

  useEffect(() => {
    document.title = 'File Management - Artemis';
  }, []);

  const handleModeChange = async (newMode) => {
    // Handle mode transition logic
    console.log('Switching to mode:', newMode);
  };

  const handleFolderSelect = (folder) => {
    setSelectedFolder(folder);
    setSelectedFiles([]);
    setSelectedFile(null);
  };

  const handleFileSelect = (fileId) => {
    if (selectedFiles?.includes(fileId)) {
      setSelectedFiles(selectedFiles?.filter(id => id !== fileId));
    } else {
      setSelectedFiles([...selectedFiles, fileId]);
    }
  };

  const handleFileOpen = (file) => {
    setSelectedFile(file);
    setRightPanelVisible(true);
  };

  const handleFileDelete = (fileId) => {
    setSelectedFiles(selectedFiles?.filter(id => id !== fileId));
    if (selectedFile?.id === fileId) {
      setSelectedFile(null);
    }
  };

  const handleFileRename = (fileId, newName) => {
    console.log('Renaming file:', fileId, 'to:', newName);
  };

  const handleFolderCreate = (parentId) => {
    console.log('Creating folder in:', parentId);
  };

  const handleFolderRename = (folderId, newName) => {
    console.log('Renaming folder:', folderId, 'to:', newName);
  };

  const handleFolderDelete = (folderId) => {
    console.log('Deleting folder:', folderId);
  };

  const handleSortChange = (newSortBy, newSortOrder) => {
    setSortBy(newSortBy);
    setSortOrder(newSortOrder);
  };

  const handleBulkAction = (actionId) => {
    console.log('Bulk action:', actionId, 'on files:', selectedFiles);
    
    switch (actionId) {
      case 'delete':
        setSelectedFiles([]);
        break;
      case 'newFolder': handleFolderCreate(selectedFolder?.id ||'root');
        break;
      default:
        break;
    }
  };

  const handleUpload = () => {
    console.log('Upload files');
  };

  const handleOptimize = () => {
    console.log('Optimize storage');
  };

  const handleSave = () => {
    console.log('Save project');
  };

  const handleUndo = () => {
    console.log('Undo action');
  };

  const handleRedo = () => {
    console.log('Redo action');
  };

  return (
    <div className="h-screen overflow-hidden bg-background flex flex-col">
      {/* Mode Transition Controller */}
      <ModeTransitionController
        currentMode="files"
        onModeChange={handleModeChange}
        workspaceState={workspaceState}
        onWorkspaceStateChange={setWorkspaceState}
      />
      {/* Sidebar Toggle System */}
      <SidebarToggleSystem
        leftPanelVisible={leftPanelVisible}
        rightPanelVisible={rightPanelVisible}
        onLeftPanelToggle={setLeftPanelVisible}
        onRightPanelToggle={setRightPanelVisible}
        leftPanelContent="File Tree"
        rightPanelContent="File Preview"
      />
      {/* Main Layout */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex w-full h-full">
          {/* Left Panel - File Tree */}
          <div className={`
            transition-all duration-300 ease-in-out
            ${leftPanelVisible ? 'w-80' : 'w-0'}
            ${leftPanelVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}
          `}>
            <FileTreePanel
              selectedFolder={selectedFolder}
              onFolderSelect={handleFolderSelect}
              onFolderCreate={handleFolderCreate}
              onFolderRename={handleFolderRename}
              onFolderDelete={handleFolderDelete}
              searchQuery={searchQuery}
              className="h-full"
            />
          </div>

          {/* Center Panel - File Grid */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* File Toolbar */}
            <FileToolbar
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCount={selectedFiles?.length}
              onBulkAction={handleBulkAction}
              onUpload={handleUpload}
            />

            {/* File Grid View */}
            <div className="flex-1 relative">
              <FileGridView
                viewMode={viewMode}
                selectedFiles={selectedFiles}
                onFileSelect={handleFileSelect}
                onFileOpen={handleFileOpen}
                onFileDelete={handleFileDelete}
                onFileRename={handleFileRename}
                sortBy={sortBy}
                sortOrder={sortOrder}
                className="h-full"
              />
            </div>

            {/* Storage Indicator - Bottom Left */}
            <div className="absolute bottom-4 left-4 w-80 z-40">
              <StorageIndicator
                usedStorage={2.4}
                totalStorage={10}
                onOptimize={handleOptimize}
              />
            </div>
          </div>

          {/* Right Panel - File Preview */}
          <div className={`
            transition-all duration-300 ease-in-out
            ${rightPanelVisible ? 'w-80' : 'w-0'}
            ${rightPanelVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}
          `}>
            <FilePreviewPanel
              selectedFile={selectedFile}
              onClose={() => setRightPanelVisible(false)}
              onEdit={() => console.log('Edit file:', selectedFile?.id)}
              onDownload={() => console.log('Download file:', selectedFile?.id)}
              onDelete={() => {
                handleFileDelete(selectedFile?.id);
                setRightPanelVisible(false);
              }}
              className="h-full"
            />
          </div>
        </div>
      </div>
      {/* Mobile Overlay */}
      {(leftPanelVisible || rightPanelVisible) && (
        <div
          className="fixed inset-0 bg-black/20 z-30 md:hidden"
          onClick={() => {
            setLeftPanelVisible(false);
            setRightPanelVisible(false);
          }}
        />
      )}
    </div>
  );
};

export default FileManagementInterface; 