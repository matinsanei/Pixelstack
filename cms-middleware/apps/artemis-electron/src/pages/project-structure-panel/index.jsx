import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarToggleSystem from '../../components/ui/SidebarToggleSystem';
import ModeTransitionController from '../../components/ui/ModeTransitionController';
import LogoManagement from './components/LogoManagement';
import ProjectTree from './components/ProjectTree';
import ConnectionVisualization from './components/ConnectionVisualization';
import ProjectSearch from './components/ProjectSearch';
import ProjectSettings from './components/ProjectSettings';
import Icon from '../../components/AppIcon';
import Button from '../../components/ui/Button';

const ProjectStructurePanel = () => {
  const navigate = useNavigate();
  const [selectedItem, setSelectedItem] = useState(null);
  const [contextMenu, setContextMenu] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [activeSection, setActiveSection] = useState('tree');
  const [workspaceState, setWorkspaceState] = useState({
    leftPanelVisible: true,
    rightPanelVisible: false
  });

  useEffect(() => {
    // Set document title
    document.title = 'Project Structure - Artemis';
  }, []);

  const handleItemSelect = (item) => {
    setSelectedItem(item);
    console.log('Selected item:', item);
  };

  const handleContextMenu = (event, item) => {
    event?.preventDefault();
    setContextMenu({
      x: event?.clientX,
      y: event?.clientY,
      item: item
    });
  };

  const handleLogoUpdate = (logo) => {
    console.log('Logo updated:', logo);
  };

  const handleSearchResults = (results) => {
    setSearchResults(results);
  };

  const handleSearchItemSelect = (item) => {
    setSelectedItem(item);
    // Navigate to the item's location in the editor
    if (item?.type === 'page') {
      navigate('/main-visual-editor', { state: { selectedPage: item?.id } });
    } else if (item?.type === 'component') {
      navigate('/component-library-panel', { state: { selectedComponent: item?.id } });
    } else if (item?.type === 'logic') {
      navigate('/node-logic-editor', { state: { selectedLogic: item?.id } });
    }
  };

  const handleModeChange = async (mode) => {
    console.log('Changing mode to:', mode);
  };

  const handleWorkspaceStateChange = (newState) => {
    setWorkspaceState(newState);
  };

  const closeContextMenu = () => {
    setContextMenu(null);
  };

  const handleContextAction = (action) => {
    if (contextMenu && contextMenu?.item) {
      console.log(`Performing ${action} on:`, contextMenu?.item);
      // Handle context menu actions here
      switch (action) {
        case 'rename':
          // Handle rename
          break;
        case 'duplicate':
          // Handle duplicate
          break;
        case 'delete':
          // Handle delete
          break;
        case 'export':
          // Handle export
          break;
        default:
          break;
      }
    }
    closeContextMenu();
  };

  const sectionTabs = [
    { id: 'tree', label: 'Structure', icon: 'FolderTree' },
    { id: 'search', label: 'Search', icon: 'Search' },
    { id: 'connections', label: 'Connections', icon: 'Share2' },
    { id: 'settings', label: 'Settings', icon: 'Settings' }
  ];

  // Close context menu on click outside
  useEffect(() => {
    const handleClickOutside = () => {
      if (contextMenu) {
        closeContextMenu();
      }
    };

    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, [contextMenu]);

  return (
    <div className="h-screen overflow-hidden bg-background flex flex-col">
      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        <div className="flex w-full h-full">
          {/* Left Sidebar - Project Structure Panel */}
          <div className={`
            fixed left-0 bottom-0 w-96 bg-workspace-panel border-r border-workspace-border z-40
            transition-transform duration-300 ease-in-out
            ${workspaceState?.leftPanelVisible ? 'translate-x-0' : '-translate-x-full'}
          `}
          style={{ top: '6rem' }}>
            <div className="flex flex-col h-full">
              {/* Panel Header */}
              <div className="flex items-center justify-between p-4 border-b border-workspace-border bg-workspace-surface">
                <div className="flex items-center space-x-2">
                  <Icon name="FolderTree" size={20} className="text-primary" />
                  <h2 className="text-lg font-semibold text-foreground">Project Structure</h2>
                </div>
                <div className="flex items-center space-x-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName="RefreshCw"
                    iconSize={16}
                    className="h-8 w-8 p-0"
                    title="Refresh structure"
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    iconName="MoreVertical"
                    iconSize={16}
                    className="h-8 w-8 p-0"
                    title="More options"
                  />
                </div>
              </div>

              {/* Section Tabs */}
              <div className="flex border-b border-workspace-border bg-workspace-surface">
                {sectionTabs?.map((tab) => (
                  <button
                    key={tab?.id}
                    onClick={() => setActiveSection(tab?.id)}
                    className={`
                      flex items-center space-x-2 px-4 py-3 text-sm font-medium transition-colors flex-1
                      ${activeSection === tab?.id
                        ? 'text-primary border-b-2 border-primary bg-workspace-hover' :'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
                      }
                    `}
                  >
                    <Icon name={tab?.icon} size={14} />
                    <span className="hidden sm:inline">{tab?.label}</span>
                  </button>
                ))}
              </div>

              {/* Panel Content */}
              <div className="flex-1 overflow-hidden">
                <div className="h-full overflow-y-auto p-4 space-y-4">
                  {/* Logo Management - Always visible at top */}
                  <LogoManagement onLogoUpdate={handleLogoUpdate} />

                  {/* Dynamic Content Based on Active Section */}
                  {activeSection === 'tree' && (
                    <ProjectTree
                      onItemSelect={handleItemSelect}
                      onContextMenu={handleContextMenu}
                    />
                  )}

                  {activeSection === 'search' && (
                    <ProjectSearch
                      onSearchResults={handleSearchResults}
                      onItemSelect={handleSearchItemSelect}
                    />
                  )}

                  {activeSection === 'connections' && (
                    <ConnectionVisualization />
                  )}

                  {activeSection === 'settings' && (
                    <ProjectSettings />
                  )}
                </div>
              </div>

              {/* Panel Footer */}
              <div className="p-4 border-t border-workspace-border bg-workspace-surface">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Project: Artemis</span>
                  <span>Last sync: 2 min ago</span>
                </div>
                <div className="flex items-center justify-between mt-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/file-management-interface')}
                    iconName="Folder"
                    iconPosition="left"
                    iconSize={14}
                    className="text-xs"
                  >
                    File Manager
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate('/main-visual-editor')}
                    iconName="Layout"
                    iconPosition="left"
                    iconSize={14}
                    className="text-xs"
                  >
                    Visual Editor
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content Area */}
          <div className={`
            flex-1 transition-all duration-300 ease-in-out
            ${workspaceState?.leftPanelVisible ? 'ml-96' : 'ml-0'}
          `}>
            <div className="h-full p-6 bg-background">
              {/* Main Content Header */}
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h1 className="text-2xl font-bold text-foreground">Project Overview</h1>
                  <p className="text-muted-foreground mt-1">
                    Manage your project structure, assets, and connections
                  </p>
                </div>
                <div className="flex items-center space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => navigate('/preview-mode')}
                    iconName="Eye"
                    iconPosition="left"
                    iconSize={16}
                  >
                    Preview
                  </Button>
                  <Button
                    variant="default"
                    onClick={() => navigate('/main-visual-editor')}
                    iconName="Edit3"
                    iconPosition="left"
                    iconSize={16}
                  >
                    Edit Design
                  </Button>
                </div>
              </div>

              {/* Project Statistics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
                <div className="workspace-panel p-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Icon name="FileText" size={24} className="text-blue-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-foreground">12</p>
                      <p className="text-sm text-muted-foreground">Pages</p>
                    </div>
                  </div>
                </div>

                <div className="workspace-panel p-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                      <Icon name="Box" size={24} className="text-green-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-foreground">28</p>
                      <p className="text-sm text-muted-foreground">Components</p>
                    </div>
                  </div>
                </div>

                <div className="workspace-panel p-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                      <Icon name="Image" size={24} className="text-purple-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-foreground">47</p>
                      <p className="text-sm text-muted-foreground">Assets</p>
                    </div>
                  </div>
                </div>

                <div className="workspace-panel p-6">
                  <div className="flex items-center space-x-3">
                    <div className="w-12 h-12 bg-orange-100 rounded-lg flex items-center justify-center">
                      <Icon name="Zap" size={24} className="text-orange-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold text-foreground">8</p>
                      <p className="text-sm text-muted-foreground">Logic Flows</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Selected Item Details */}
              {selectedItem && (
                <div className="workspace-panel p-6 mb-6">
                  <h3 className="text-lg font-semibold text-foreground mb-4">Selected Item Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <div className="flex items-center space-x-3 mb-4">
                        <Icon name={selectedItem?.icon} size={20} className="text-primary" />
                        <div>
                          <h4 className="font-medium text-foreground">{selectedItem?.name}</h4>
                          <p className="text-sm text-muted-foreground capitalize">{selectedItem?.type}</p>
                        </div>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">Path:</span>
                          <span className="text-foreground font-mono">{selectedItem?.path || selectedItem?.id}</span>
                        </div>
                        {selectedItem?.size && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Size:</span>
                            <span className="text-foreground">{selectedItem?.size}</span>
                          </div>
                        )}
                        {selectedItem?.connections && (
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">Connections:</span>
                            <span className="text-foreground">{selectedItem?.connections}</span>
                          </div>
                        )}
                      </div>
                    </div>
                    <div>
                      <h5 className="font-medium text-foreground mb-2">Quick Actions</h5>
                      <div className="space-y-2">
                        <Button
                          variant="outline"
                          size="sm"
                          fullWidth
                          iconName="Edit3"
                          iconPosition="left"
                          iconSize={14}
                        >
                          Edit Item
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          fullWidth
                          iconName="Copy"
                          iconPosition="left"
                          iconSize={14}
                        >
                          Duplicate
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          fullWidth
                          iconName="ExternalLink"
                          iconPosition="left"
                          iconSize={14}
                        >
                          Open in Editor
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Recent Activity */}
              <div className="workspace-panel p-6">
                <h3 className="text-lg font-semibold text-foreground mb-4">Recent Activity</h3>
                <div className="space-y-3">
                  {[
                    { action: 'Modified', item: 'Header Component', time: '2 minutes ago', icon: 'Edit3' },
                    { action: 'Created', item: 'Product Card', time: '15 minutes ago', icon: 'Plus' },
                    { action: 'Deleted', item: 'Old Footer', time: '1 hour ago', icon: 'Trash2' },
                    { action: 'Updated', item: 'Navigation Logic', time: '2 hours ago', icon: 'RefreshCw' }
                  ]?.map((activity, index) => (
                    <div key={index} className="flex items-center space-x-3 p-3 bg-workspace-panel rounded-md">
                      <Icon name={activity?.icon} size={16} className="text-muted-foreground" />
                      <div className="flex-1">
                        <p className="text-sm text-foreground">
                          <span className="font-medium">{activity?.action}</span> {activity?.item}
                        </p>
                        <p className="text-xs text-muted-foreground">{activity?.time}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* Context Menu */}
      {contextMenu && (
        <div
          className="fixed z-50 bg-popover border border-border rounded-md shadow-lg py-1 min-w-32"
          style={{
            left: `${contextMenu?.x}px`,
            top: `${contextMenu?.y}px`
          }}
        >
          <button
            onClick={() => handleContextAction('rename')}
            className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover transition-colors"
          >
            <Icon name="Edit3" size={14} className="mr-2" />
            Rename
          </button>
          <button
            onClick={() => handleContextAction('duplicate')}
            className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover transition-colors"
          >
            <Icon name="Copy" size={14} className="mr-2" />
            Duplicate
          </button>
          <button
            onClick={() => handleContextAction('export')}
            className="w-full flex items-center px-3 py-2 text-sm text-foreground hover:bg-workspace-hover transition-colors"
          >
            <Icon name="Download" size={14} className="mr-2" />
            Export
          </button>
          <div className="border-t border-border my-1" />
          <button
            onClick={() => handleContextAction('delete')}
            className="w-full flex items-center px-3 py-2 text-sm text-error hover:bg-workspace-hover transition-colors"
          >
            <Icon name="Trash2" size={14} className="mr-2" />
            Delete
          </button>
        </div>
      )}
      {/* Sidebar Toggle System */}
      <SidebarToggleSystem
        leftPanelVisible={workspaceState?.leftPanelVisible}
        rightPanelVisible={workspaceState?.rightPanelVisible}
        onLeftPanelToggle={(visible) => setWorkspaceState(prev => ({ ...prev, leftPanelVisible: visible }))}
        onRightPanelToggle={(visible) => setWorkspaceState(prev => ({ ...prev, rightPanelVisible: visible }))}
        leftPanelContent="Project Structure"
        rightPanelContent="Properties"
      />
      {/* Mode Transition Controller */}
      <ModeTransitionController
        currentMode="structure"
        onModeChange={handleModeChange}
        workspaceState={workspaceState}
        onWorkspaceStateChange={handleWorkspaceStateChange}
      />
    </div>
  );
};

export default ProjectStructurePanel;