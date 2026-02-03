import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SidebarToggleSystem from '../../components/ui/SidebarToggleSystem';
import ModeTransitionController from '../../components/ui/ModeTransitionController';
import ContextualActionPanel from '../../components/ui/ContextualActionPanel';
import DesignCanvas from './components/DesignCanvas';
import PropertyPanel from './components/PropertyPanel';
import ComponentLibrary from './components/ComponentLibrary';
import { 
  FolderPlus, FileCode2, Settings2, Package, Layers, 
  Plus, Code2, Palette, Smartphone, Monitor, Tablet,
  ChevronLeft, ChevronRight, Atom, Hexagon, Triangle, Wind,
  PanelLeftOpen, PanelLeftClose, PanelRightOpen, PanelRightClose,
  Zap, FolderOpen, Files, Image, Wrench, Globe, Home, Info, Mail
} from 'lucide-react';

const MainVisualEditor = () => {
  const navigate = useNavigate();

  // UI State
  const [leftPanelVisible, setLeftPanelVisible] = useState(true);
  const [rightPanelVisible, setRightPanelVisible] = useState(true);
  const [leftPanelCollapsed, setLeftPanelCollapsed] = useState(false);
  const [rightPanelCollapsed, setRightPanelCollapsed] = useState(false);
  const [rightPanelWidth, setRightPanelWidth] = useState(320); // Initial width in pixels
  const [isResizing, setIsResizing] = useState(false);
  const [topBarExpanded, setTopBarExpanded] = useState(false);
  const [contextualPanel, setContextualPanel] = useState({ visible: false, position: { x: 0, y: 0 } });
  
  // Project Settings
  const [framework, setFramework] = useState('react');
  const [deviceMode, setDeviceMode] = useState('desktop');
  
  // File/Folder Management - Rich Mock Data
  const [fileStructure, setFileStructure] = useState([
    { 
      id: 1, 
      name: 'src', 
      type: 'folder', 
      expanded: true, 
      icon: 'FolderOpen',
      children: [
        { 
          id: 2, 
          name: 'components', 
          type: 'folder', 
          expanded: true,
          icon: 'Package',
          children: [
            { id: 3, name: 'Button.tsx', type: 'file', icon: 'FileCode', size: '2.4 KB', modified: '2m ago' },
            { id: 4, name: 'Card.tsx', type: 'file', icon: 'FileCode', size: '3.1 KB', modified: '5m ago' },
            { id: 5, name: 'Input.tsx', type: 'file', icon: 'FileCode', size: '1.8 KB', modified: '10m ago' },
            { id: 6, name: 'Modal.tsx', type: 'file', icon: 'FileCode', size: '4.2 KB', modified: '15m ago' },
            { id: 7, name: 'Navbar.tsx', type: 'file', icon: 'FileCode', size: '3.5 KB', modified: '1h ago' }
          ]
        },
        { 
          id: 8, 
          name: 'pages', 
          type: 'folder', 
          expanded: true,
          icon: 'Files',
          children: [
            { id: 9, name: 'Home.tsx', type: 'file', icon: 'Home', size: '5.2 KB', modified: '3m ago' },
            { id: 10, name: 'About.tsx', type: 'file', icon: 'Info', size: '2.8 KB', modified: '20m ago' },
            { id: 11, name: 'Contact.tsx', type: 'file', icon: 'Mail', size: '3.4 KB', modified: '30m ago' }
          ]
        },
        { 
          id: 12, 
          name: 'assets', 
          type: 'folder', 
          expanded: false,
          icon: 'Image',
          children: [
            { id: 13, name: 'logo.svg', type: 'file', icon: 'FileImage', size: '12 KB', modified: '2d ago' },
            { id: 14, name: 'hero-bg.jpg', type: 'file', icon: 'FileImage', size: '245 KB', modified: '2d ago' },
            { id: 15, name: 'icon.png', type: 'file', icon: 'FileImage', size: '8 KB', modified: '2d ago' }
          ]
        },
        { 
          id: 16, 
          name: 'styles', 
          type: 'folder', 
          expanded: false,
          icon: 'Palette',
          children: [
            { id: 17, name: 'globals.css', type: 'file', icon: 'FileType', size: '4.5 KB', modified: '1h ago' },
            { id: 18, name: 'variables.css', type: 'file', icon: 'FileType', size: '1.2 KB', modified: '2h ago' }
          ]
        },
        { 
          id: 19, 
          name: 'utils', 
          type: 'folder', 
          expanded: false,
          icon: 'Wrench',
          children: [
            { id: 20, name: 'helpers.ts', type: 'file', icon: 'FileCode', size: '2.1 KB', modified: '1d ago' },
            { id: 21, name: 'constants.ts', type: 'file', icon: 'FileCode', size: '0.8 KB', modified: '1d ago' }
          ]
        },
        { id: 22, name: 'App.tsx', type: 'file', icon: 'Atom', size: '3.8 KB', modified: '1m ago' },
        { id: 23, name: 'main.tsx', type: 'file', icon: 'Zap', size: '0.6 KB', modified: '2h ago' }
      ]
    },
    { 
      id: 24, 
      name: 'public', 
      type: 'folder', 
      expanded: false,
      icon: 'Globe',
      children: [
        { id: 25, name: 'index.html', type: 'file', icon: 'FileType', size: '1.2 KB', modified: '3d ago' },
        { id: 26, name: 'robots.txt', type: 'file', icon: 'FileText', size: '0.3 KB', modified: '5d ago' }
      ]
    }
  ]);
  const [selectedFile, setSelectedFile] = useState(null);

  // Canvas State
  const [elements, setElements] = useState([]);
  const [selectedElements, setSelectedElements] = useState([]);
  const [zoomLevel, setZoomLevel] = useState(100);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [history, setHistory] = useState([]);
  const [historyIndex, setHistoryIndex] = useState(-1);

  // Grid and Snap
  const [isGridVisible, setIsGridVisible] = useState(true);
  const [isSnapEnabled, setIsSnapEnabled] = useState(true);

  // Panel sections collapse state
  const [panelSections, setPanelSections] = useState({
    quickActions: true,
    components: true,
    files: true
  });

  const togglePanelSection = (section) => {
    setPanelSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  // History Management
  const addToHistory = (newElements) => {
    const newHistory = history?.slice(0, historyIndex + 1);
    newHistory?.push(JSON.parse(JSON.stringify(newElements)));
    setHistory(newHistory);
    setHistoryIndex(newHistory?.length - 1);
    setHasUnsavedChanges(true);
  };

  const handleUndo = () => {
    if (historyIndex > 0) {
      setHistoryIndex(historyIndex - 1);
      setElements(history?.[historyIndex - 1]);
      setHasUnsavedChanges(true);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history?.length - 1) {
      setHistoryIndex(historyIndex + 1);
      setElements(history?.[historyIndex + 1]);
      setHasUnsavedChanges(true);
    }
  };

  // Canvas Operations
  const handleElementSelect = (elementIds) => {
    setSelectedElements(elementIds);
    setContextualPanel({ visible: false, position: { x: 0, y: 0 } });
  };

  const handleElementMove = (elementId, x, y) => {
    const updatedElements = elements?.map((element) =>
    element?.id === elementId ? { ...element, x, y } : element
    );
    setElements(updatedElements);
    setHasUnsavedChanges(true);
  };

  const handleElementResize = (elementId, width, height) => {
    const updatedElements = elements?.map((element) =>
    element?.id === elementId ? { ...element, width, height } : element
    );
    setElements(updatedElements);
    addToHistory(updatedElements);
  };

  const handleElementDelete = (elementId) => {
    const updatedElements = elements?.filter((element) => element?.id !== elementId);
    setElements(updatedElements);
    setSelectedElements(selectedElements?.filter((id) => id !== elementId));
    addToHistory(updatedElements);
  };

  const handleCanvasClick = () => {
    setSelectedElements([]);
    setContextualPanel({ visible: false, position: { x: 0, y: 0 } });
  };

  // Property Panel Operations
  const handlePropertyChange = (elementId, property, value) => {
    const updatedElements = elements?.map((element) =>
    element?.id === elementId ? { ...element, [property]: value } : element
    );
    setElements(updatedElements);
    setHasUnsavedChanges(true);
  };

  // Component Library Operations
  const handleComponentDrag = (component) => {
    // Handle component drag from library
    console.log('Component dragged:', component);
  };

  // Zoom Operations
  const handleZoomIn = () => {
    setZoomLevel(Math.min(zoomLevel + 25, 200));
  };

  const handleZoomOut = () => {
    setZoomLevel(Math.max(zoomLevel - 25, 25));
  };

  const handleResetZoom = () => {
    setZoomLevel(100);
  };

  // Save Operation
  const handleSave = () => {
    console.log('Saving project...', elements);
    setHasUnsavedChanges(false);
  };

  // Preview Mode
  const handlePreview = () => {
    navigate('/preview-mode');
  };

  // Mode Switching
  const handleModeSwitch = (mode) => {
    console.log('Switching to mode:', mode);
  };

  // Resizer Handlers
  const handleResizeStart = (e) => {
    setIsResizing(true);
    e.preventDefault();
  };

  useEffect(() => {
    if (!isResizing) return;

    // Add cursor style to body during resize
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const handleMouseMove = (e) => {
      const newWidth = window.innerWidth - e.clientX;
      // Min width: 280px, Max width: 600px
      const clampedWidth = Math.max(280, Math.min(600, newWidth));
      setRightPanelWidth(clampedWidth);
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  const selectedElement = selectedElements?.length === 1 ?
  elements?.find((el) => el?.id === selectedElements?.[0]) :
  null;
  
  // Framework Options with proper icons
  const frameworks = [
    { id: 'react', name: 'React', icon: Atom, color: 'text-cyan-500' },
    { id: 'vue', name: 'Vue', icon: Triangle, color: 'text-emerald-500' },
    { id: 'angular', name: 'Angular', icon: Hexagon, color: 'text-red-500' },
    { id: 'svelte', name: 'Svelte', icon: Wind, color: 'text-orange-500' }
  ];
  
  // Device Modes
  const deviceModes = [
    { id: 'desktop', name: 'Desktop', icon: Monitor, width: '100%' },
    { id: 'tablet', name: 'Tablet', icon: Tablet, width: '768px' },
    { id: 'mobile', name: 'Mobile', icon: Smartphone, width: '375px' }
  ];
  
  // File/Folder Operations
  const toggleFolder = (folderId) => {
    const toggleInStructure = (items) => {
      return items.map(item => {
        if (item.id === folderId && item.type === 'folder') {
          return { ...item, expanded: !item.expanded };
        }
        if (item.children) {
          return { ...item, children: toggleInStructure(item.children) };
        }
        return item;
      });
    };
    setFileStructure(toggleInStructure(fileStructure));
  };
  
  const createNewComponent = () => {
    const newComponent = {
      id: Date.now(),
      name: `Component${Date.now()}.jsx`,
      type: 'file',
      framework: framework
    };
    // Add to file structure (mock implementation)
    console.log('Creating new component:', newComponent);
  };
  
  const createNewFolder = () => {
    const newFolder = {
      id: Date.now(),
      name: `folder_${Date.now()}`,
      type: 'folder',
      expanded: true,
      children: []
    };
    console.log('Creating new folder:', newFolder);
  };
  
  // Get icon component by name
  const getIconComponent = (iconName) => {
    const icons = {
      FolderOpen, Folder: FolderPlus, Package, Files, Image, Palette, Wrench, Globe,
      FileCode: FileCode2, Home, Info, Mail, FileImage: Code2, FileType: Code2, 
      FileText: FileCode2, Atom, Zap
    };
    return icons[iconName] || FileCode2;
  };

  // Render File Tree with Better Icons
  const renderFileTree = (items, depth = 0) => {
    return items.map(item => {
      const IconComponent = getIconComponent(item.icon);
      const isFolder = item.type === 'folder';
      
      return (
        <div key={item.id} style={{ paddingLeft: `${depth * 12}px` }}>
          <div 
            className={`flex items-center gap-2 px-2 py-1.5 text-xs rounded cursor-pointer transition-all group ${
              selectedFile?.id === item.id 
                ? 'bg-primary/10 text-primary border border-primary/30' 
                : 'hover:bg-accent/70 border border-transparent'
            }`}
            onClick={() => {
              if (isFolder) {
                toggleFolder(item.id);
              } else {
                setSelectedFile(item);
              }
            }}
          >
            {/* Icon with color coding */}
            <div className={`shrink-0 ${
              isFolder 
                ? item.expanded ? 'text-yellow-500' : 'text-slate-400'
                : selectedFile?.id === item.id ? 'text-primary' : 'text-blue-500'
            }`}>
              <IconComponent className="w-4 h-4" />
            </div>
            
            {/* Name */}
            <span className={`flex-1 truncate ${
              isFolder ? 'font-semibold' : 'font-medium'
            } ${selectedFile?.id === item.id ? 'text-primary' : ''}`}>
              {item.name}
            </span>
            
            {/* File info - size and time */}
            {!isFolder && (
              <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                <span className="px-1.5 py-0.5 bg-accent/50 rounded">
                  {item.size}
                </span>
                <span className="hidden xl:inline">{item.modified}</span>
              </div>
            )}
            
            {/* Folder indicator */}
            {isFolder && (
              <ChevronRight className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${
                item.expanded ? 'rotate-90' : ''
              }`} />
            )}
          </div>
          
          {/* Children */}
          {isFolder && item.expanded && item.children && (
            <div className="mt-0.5">
              {renderFileTree(item.children, depth + 1)}
            </div>
          )}
        </div>
      );
    });
  };

  return (
    <div className="h-full overflow-hidden bg-background flex flex-col">
      {/* Compact Top Bar */}
      <div className="h-12 border-b border-border bg-card flex items-center justify-between px-3 shrink-0">
        {/* Left: Project Name */}
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold">My Awesome Project</h1>
          <div className="h-4 w-px bg-border" />
          <span className="text-xs text-muted-foreground">Unsaved</span>
        </div>
        
        {/* Center: Framework & Device Mode */}
        <div className="flex items-center gap-2">
          {/* Framework Selector */}
          <div className="flex items-center gap-1 bg-accent/30 rounded-md p-0.5">
            {frameworks.map(fw => {
              const Icon = fw.icon;
              return (
                <button
                  key={fw.id}
                  onClick={() => setFramework(fw.id)}
                  className={`px-2.5 py-1.5 text-xs rounded transition-all flex items-center gap-1.5 ${
                    framework === fw.id 
                      ? 'bg-background shadow-sm font-medium' 
                      : 'hover:bg-accent/50 text-muted-foreground'
                  }`}
                  title={fw.name}
                >
                  <Icon className={`w-3.5 h-3.5 ${framework === fw.id ? fw.color : ''}`} />
                  {framework === fw.id && <span className="text-xs">{fw.name}</span>}
                </button>
              );
            })}
          </div>
          
          <div className="h-4 w-px bg-border mx-1" />
          
          {/* Device Mode */}
          <div className="flex items-center gap-1 bg-accent/30 rounded-md p-0.5">
            {deviceModes.map(mode => {
              const Icon = mode.icon;
              return (
                <button
                  key={mode.id}
                  onClick={() => setDeviceMode(mode.id)}
                  className={`p-1.5 text-xs rounded transition-all ${
                    deviceMode === mode.id 
                      ? 'bg-background shadow-sm text-foreground' 
                      : 'hover:bg-accent/50 text-muted-foreground'
                  }`}
                  title={`${mode.name} (${mode.width})`}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        </div>
        
        {/* Right: Actions */}
        <div className="flex items-center gap-2">
          <button 
            onClick={handleSave}
            className="px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors font-medium"
          >
            Save
          </button>
          <button 
            onClick={handlePreview}
            className="px-3 py-1.5 text-xs border border-border rounded-md hover:bg-accent transition-colors"
          >
            Preview
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Collapsible */}
        <div className={`border-r border-border bg-card flex flex-col transition-all duration-300 ${
          !leftPanelVisible ? 'w-0 opacity-0' : leftPanelCollapsed ? 'w-14' : 'w-64'
        } ${!leftPanelVisible && 'overflow-hidden'}`}>
          {leftPanelVisible && (
            <>
              {/* Collapse Toggle */}
              <div className="h-10 flex items-center justify-between px-2 border-b border-border shrink-0">
                {!leftPanelCollapsed && <span className="text-xs font-semibold text-muted-foreground">PROJECT</span>}
                <button
                  onClick={() => setLeftPanelCollapsed(!leftPanelCollapsed)}
                  className="p-1 hover:bg-accent rounded transition-colors ml-auto"
                  title={leftPanelCollapsed ? "Expand" : "Collapse"}
                >
                  {leftPanelCollapsed ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                </button>
              </div>

              {!leftPanelCollapsed ? (
                <div className="flex-1 flex flex-col overflow-hidden">
                  {/* Scrollable Content Area */}
                  <div className="flex-1 overflow-y-auto custom-scrollbar">
                    {/* Quick Actions - Collapsible */}
                    <div className="border-b border-border">
                      <div
                        onClick={() => togglePanelSection('quickActions')}
                        className="w-full p-3 flex items-center justify-between hover:bg-accent/30 transition-colors bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900/30 dark:to-slate-800/30 cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Zap className="w-3.5 h-3.5 text-amber-500" />
                          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Quick Actions
                          </h3>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${
                          panelSections.quickActions ? 'rotate-90' : ''
                        }`} />
                      </div>
                      
                      {panelSections.quickActions && (
                        <div className="p-3 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900/30 dark:to-slate-800/30">
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              onClick={createNewComponent}
                              className="flex flex-col items-center gap-1.5 p-3 bg-gradient-to-br from-blue-500 to-blue-600 text-white rounded-lg hover:from-blue-600 hover:to-blue-700 transition-all shadow-sm hover:shadow-md group"
                            >
                              <Plus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                              <span className="text-[10px] font-semibold">Component</span>
                            </button>
                            <button
                              onClick={createNewFolder}
                              className="flex flex-col items-center gap-1.5 p-3 bg-gradient-to-br from-purple-500 to-purple-600 text-white rounded-lg hover:from-purple-600 hover:to-purple-700 transition-all shadow-sm hover:shadow-md group"
                            >
                              <FolderPlus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                              <span className="text-[10px] font-semibold">Folder</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    {/* Component Library - Collapsible */}
                    <div className="border-b border-border">
                      <div
                        onClick={() => togglePanelSection('components')}
                        className="w-full p-3 flex items-center justify-between hover:bg-accent/30 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <Package className="w-3.5 h-3.5 text-emerald-500" />
                          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Components
                          </h3>
                          <span className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 px-2 py-0.5 rounded-full font-semibold">
                            8
                          </span>
                        </div>
                        <ChevronRight className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${
                          panelSections.components ? 'rotate-90' : ''
                        }`} />
                      </div>
                      
                      {panelSections.components && (
                        <div className="p-3 space-y-1.5">
                          {[
                            { name: 'Button', icon: 'Square', color: 'blue' },
                            { name: 'Input', icon: 'Type', color: 'purple' },
                            { name: 'Card', icon: 'Layout', color: 'pink' },
                            { name: 'Modal', icon: 'Box', color: 'orange' },
                            { name: 'Navbar', icon: 'Menu', color: 'green' },
                            { name: 'Footer', icon: 'Layers', color: 'cyan' },
                            { name: 'Hero', icon: 'Image', color: 'indigo' },
                            { name: 'Form', icon: 'FileText', color: 'red' }
                          ].map(comp => {
                            const colorMap = {
                              blue: 'from-blue-500/10 to-blue-500/5 border-blue-200 dark:border-blue-500/30 hover:border-blue-400',
                              purple: 'from-purple-500/10 to-purple-500/5 border-purple-200 dark:border-purple-500/30 hover:border-purple-400',
                              pink: 'from-pink-500/10 to-pink-500/5 border-pink-200 dark:border-pink-500/30 hover:border-pink-400',
                              orange: 'from-orange-500/10 to-orange-500/5 border-orange-200 dark:border-orange-500/30 hover:border-orange-400',
                              green: 'from-green-500/10 to-green-500/5 border-green-200 dark:border-green-500/30 hover:border-green-400',
                              cyan: 'from-cyan-500/10 to-cyan-500/5 border-cyan-200 dark:border-cyan-500/30 hover:border-cyan-400',
                              indigo: 'from-indigo-500/10 to-indigo-500/5 border-indigo-200 dark:border-indigo-500/30 hover:border-indigo-400',
                              red: 'from-red-500/10 to-red-500/5 border-red-200 dark:border-red-500/30 hover:border-red-400'
                            };
                            return (
                              <div
                                key={comp.name}
                                draggable
                                className={`flex items-center gap-2 px-2.5 py-2 text-xs font-medium border rounded-lg cursor-move transition-all bg-gradient-to-r ${colorMap[comp.color]} hover:shadow-sm group`}
                              >
                                <div className={`w-6 h-6 rounded-md bg-${comp.color}-500/20 flex items-center justify-center shrink-0`}>
                                  <Code2 className={`w-3.5 h-3.5 text-${comp.color}-600 dark:text-${comp.color}-400`} />
                                </div>
                                <span className="flex-1">{comp.name}</span>
                                <div className="w-5 h-5 rounded bg-slate-200 dark:bg-slate-700 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                  <Plus className="w-3 h-3" />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    
                    {/* File Explorer - Collapsible */}
                    <div className="border-b border-border">
                      <div
                        onClick={() => togglePanelSection('files')}
                        className="w-full p-3 flex items-center justify-between hover:bg-accent/30 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-2">
                          <FileCode2 className="w-3.5 h-3.5 text-blue-500" />
                          <h3 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                            Project Files
                          </h3>
                          <span className="text-[10px] bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full font-semibold">
                            23
                          </span>
                        </div>
                        <div className="flex items-center gap-1">
                          <button 
                            onClick={(e) => {
                              e.stopPropagation();
                              console.log("Refresh clicked");
                            }}
                            className="p-1 hover:bg-accent rounded transition-colors" 
                            title="Refresh"
                          >
                            <Code2 className="w-3 h-3 text-muted-foreground" />
                          </button>
                          <ChevronRight className={`w-3.5 h-3.5 text-muted-foreground transition-transform ${
                            panelSections.files ? 'rotate-90' : ''
                          }`} />
                        </div>
                      </div>
                      
                      {panelSections.files && (
                        <div className="p-3 space-y-0.5">
                          {renderFileTree(fileStructure)}
                        </div>
                      )}
                    </div>
                  </div>
                  
                  {/* Stats Footer - Fixed at bottom */}
                  <div className="p-3 border-t border-border bg-accent/30 shrink-0">
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 bg-background/50 rounded">
                        <div className="text-xs font-bold text-blue-600 dark:text-blue-400">23</div>
                        <div className="text-[9px] text-muted-foreground">Files</div>
                      </div>
                      <div className="p-2 bg-background/50 rounded">
                        <div className="text-xs font-bold text-purple-600 dark:text-purple-400">8</div>
                        <div className="text-[9px] text-muted-foreground">Folders</div>
                      </div>
                      <div className="p-2 bg-background/50 rounded">
                        <div className="text-xs font-bold text-green-600 dark:text-green-400">124</div>
                        <div className="text-[9px] text-muted-foreground">KB</div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                // Collapsed state - only icons
                <div className="flex-1 flex flex-col items-center gap-3 py-4">
                  <button
                    onClick={createNewComponent}
                    className="p-2 hover:bg-accent rounded-md transition-colors"
                    title="New Component"
                  >
                    <Plus className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <button
                    onClick={createNewFolder}
                    className="p-2 hover:bg-accent rounded-md transition-colors"
                    title="New Folder"
                  >
                    <FolderPlus className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <div className="h-px w-8 bg-border my-2" />
                  <button className="p-2 hover:bg-accent rounded-md transition-colors" title="Components">
                    <Layers className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <button className="p-2 hover:bg-accent rounded-md transition-colors" title="Files">
                    <FileCode2 className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Canvas Area - Responsive */}
        <div className="flex-1 flex flex-col overflow-hidden bg-accent/10">
          {/* Canvas - Full Height */}
          <DesignCanvas
            elements={elements}
            selectedElements={selectedElements}
            onElementSelect={handleElementSelect}
            onElementMove={handleElementMove}
            onElementResize={handleElementResize}
            onElementDelete={handleElementDelete}
            onCanvasClick={handleCanvasClick}
            zoomLevel={zoomLevel}
            onZoomChange={setZoomLevel}
            isGridVisible={isGridVisible}
            isSnapEnabled={isSnapEnabled}
            className="flex-1"
          />
        </div>

        {/* Right Sidebar - Resizable */}
        <div 
          className={`relative border-l border-border bg-card flex flex-col transition-all duration-300 ease-in-out ${
            !rightPanelVisible ? 'w-0 opacity-0' : rightPanelCollapsed ? 'w-14' : ''
          } ${!rightPanelVisible && 'overflow-hidden'}`}
          style={{ 
            width: !rightPanelVisible ? '0' : rightPanelCollapsed ? '56px' : `${rightPanelWidth}px`,
            minWidth: rightPanelCollapsed ? '56px' : '280px',
            maxWidth: '600px'
          }}
        >
          {/* Resizer Handle */}
          {rightPanelVisible && !rightPanelCollapsed && (
            <div
              className={`absolute left-0 top-0 bottom-0 w-1 cursor-col-resize group hover:w-1.5 transition-all ${
                isResizing ? 'w-1.5 bg-primary' : 'bg-border hover:bg-primary/50'
              }`}
              onMouseDown={handleResizeStart}
              style={{ zIndex: 50 }}
            >
              {/* Visual indicator on hover */}
              <div className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-12 rounded-full transition-all ${
                isResizing 
                  ? 'bg-primary shadow-lg shadow-primary/50 scale-110' 
                  : 'bg-border group-hover:bg-primary group-hover:h-16 group-hover:shadow-md'
              }`} />
              
              {/* Resize tooltip */}
              <div className={`absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2 py-1 bg-popover border border-border rounded shadow-lg text-xs whitespace-nowrap transition-opacity ${
                isResizing ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
              }`}>
                {Math.round(rightPanelWidth)}px
              </div>
            </div>
          )}

          {rightPanelVisible && (
            <>
              {/* Collapse Toggle */}
              <div className="h-10 flex items-center justify-between px-2 border-b border-border shrink-0">
                <button
                  onClick={() => setRightPanelCollapsed(!rightPanelCollapsed)}
                  className="p-1 hover:bg-accent rounded transition-colors"
                  title={rightPanelCollapsed ? "Expand" : "Collapse"}
                >
                  {rightPanelCollapsed ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
                {!rightPanelCollapsed && <span className="text-xs font-semibold text-muted-foreground">PROPERTIES</span>}
              </div>

              {!rightPanelCollapsed ? (
                <div className="flex-1 overflow-y-auto">
                  <PropertyPanel
                    selectedElement={selectedElement}
                    onPropertyChange={handlePropertyChange}
                    className="h-full"
                  />
                </div>
              ) : (
                // Collapsed state - only icons
                <div className="flex-1 flex flex-col items-center gap-3 py-4">
                  <button className="p-2 hover:bg-accent rounded-md transition-colors" title="Properties">
                    <Settings2 className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <button className="p-2 hover:bg-accent rounded-md transition-colors" title="Styles">
                    <Palette className="w-4 h-4 text-muted-foreground" />
                  </button>
                  <button className="p-2 hover:bg-accent rounded-md transition-colors" title="Code">
                    <Code2 className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Toggle Buttons - Floating */}
      {!leftPanelVisible && (
        <button
          onClick={() => setLeftPanelVisible(true)}
          className="fixed left-2 top-20 z-50 p-2.5 bg-card border border-border rounded-lg shadow-xl hover:shadow-2xl hover:bg-accent transition-all hover:scale-110 group"
          title="Show Left Sidebar"
        >
          <PanelLeftOpen className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      )}
      
      {!rightPanelVisible && (
        <button
          onClick={() => setRightPanelVisible(true)}
          className="fixed right-2 top-20 z-50 p-2.5 bg-card border border-border rounded-lg shadow-xl hover:shadow-2xl hover:bg-accent transition-all hover:scale-110 group"
          title="Show Right Sidebar"
        >
          <PanelRightOpen className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
        </button>
      )}

      {/* Keyboard Shortcuts Info */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 opacity-0 hover:opacity-100 transition-opacity duration-300">
        <div className="bg-popover border border-border rounded-md shadow-lg px-4 py-2 text-xs text-muted-foreground">
          <div className="flex items-center space-x-6">
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Ctrl+Z</kbd> Undo
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Ctrl+Y</kbd> Redo
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Ctrl+S</kbd> Save
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Del</kbd> Delete
            </span>
          </div>
        </div>
      </div>
    </div>);

};

export default MainVisualEditor;