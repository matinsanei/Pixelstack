import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../AppIcon';
import Button from './Button';

const CustomTitleBar = ({ 
  title = "Artemis",
  onModeSwitch, 
  canSave = false, 
  previewMode = false, 
  hasUnsavedChanges = false,
  onSave,
  onUndo,
  onRedo,
  canUndo = false,
  canRedo = false,
  isDarkMode = false,
  onToggleDarkMode,
  // Canvas-specific controls
  zoomLevel = 100,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  isGridVisible = false,
  onToggleGrid,
  isSnapEnabled = false,
  onToggleSnap
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isMaximized, setIsMaximized] = useState(false);
  const [isElectron, setIsElectron] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);

  const currentPath = location?.pathname;

  const navigationItems = [
    {
      path: '/main-visual-editor',
      label: 'Canvas',
      icon: 'Layout',
      description: 'Visual design workspace'
    },
    {
      path: '/code-editor',
      label: 'Code Editor',
      icon: 'Code',
      description: 'Monaco code editor'
    },
    {
      path: '/component-playground',
      label: 'Playground',
      icon: 'Sparkles',
      description: 'Component playground'
    },
    {
      path: '/effect-editor',
      label: 'Effects',
      icon: 'Wand2',
      description: 'Visual effect editor'
    },
    {
      path: '/shader-editor',
      label: 'Shaders',
      icon: 'Sparkles',
      description: 'Visual shader editor'
    },
    {
      path: '/component-library-panel',
      label: 'Components',
      icon: 'Package',
      description: 'Component library'
    },
    {
      path: '/node-logic-editor',
      label: 'Logic',
      icon: 'GitBranch',
      description: 'Node-based logic editor'
    },
    {
      path: '/preview-mode',
      label: 'Preview',
      icon: 'Eye',
      description: 'Live preview mode'
    },
    {
      path: '/project-dashboard',
      label: 'Dashboard',
      icon: 'LayoutDashboard',
      description: 'Project dashboard'
    },
    {
      path: '/settings',
      label: 'Settings',
      icon: 'Settings',
      description: 'Application settings'
    }
  ];

  const moreItems = [
    {
      path: '/project-structure-panel',
      label: 'Project Structure',
      icon: 'FolderTree',
      description: 'Project organization'
    },
    {
      path: '/file-management-interface',
      label: 'Files',
      icon: 'Files',
      description: 'File management'
    },
    {
      path: '/project-dashboard',
      label: 'Dashboard',
      icon: 'LayoutDashboard',
      description: 'Project dashboard'
    },
    {
      path: '/settings',
      label: 'Settings',
      icon: 'Settings',
      description: 'Application settings'
    }
  ];

  useEffect(() => {
    // Check if running in Electron
    if (window.electronEnv?.isElectron) {
      setIsElectron(true);
      
      // Get initial window state
      window.electron.window.getState().then(state => {
        setIsMaximized(state.isMaximized);
      });

      // Listen for window state changes
      window.electron.window.onStateChanged((state) => {
        setIsMaximized(state.isMaximized);
      });
    }
  }, []);

  const handleMinimize = () => {
    if (isElectron) {
      window.electron.window.minimize();
    }
  };

  const handleMaximize = () => {
    if (isElectron) {
      window.electron.window.maximize();
    }
  };

  const handleClose = () => {
    if (isElectron) {
      window.electron.window.close();
    }
  };

  const handleNavigation = (path) => {
    if (onModeSwitch) {
      onModeSwitch(path);
    }
    navigate(path);
  };

  const handleSave = () => {
    if (onSave && canSave) {
      onSave();
    }
  };

  const handleUndo = () => {
    if (onUndo && canUndo) {
      onUndo();
    }
  };

  const handleRedo = () => {
    if (onRedo && canRedo) {
      onRedo();
    }
  };

  // Don't render if not in Electron
  if (!isElectron) {
    return null;
  }

  return (
    <div className="h-10 bg-white dark:bg-slate-900 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between select-none flex-shrink-0 transition-colors" style={{ WebkitAppRegion: 'drag' }}>
      {/* Left Section - Logo, Navigation */}
      <div className="flex items-center space-x-3 pl-3" style={{ WebkitAppRegion: 'drag' }}>
        {/* Logo */}
        <div className="flex items-center space-x-2" style={{ WebkitAppRegion: 'no-drag' }}>
          <img 
            src="/pixelstack-logo.png" 
            alt="PixelStack Logo" 
            className="w-8 h-8 object-cover"
            style={{ imageRendering: '-webkit-optimize-contrast' }}
          />
          <span className="text-gray-800 dark:text-gray-100 text-sm font-semibold tracking-tight">PixelStack</span>
        </div>

        {/* Navigation */}
        <nav className="flex items-center space-x-1" style={{ WebkitAppRegion: 'no-drag' }}>
          {navigationItems?.map((item) => (
            <Button
              key={item?.path}
              variant={currentPath === item?.path ? "default" : "ghost"}
              size="sm"
              onClick={() => handleNavigation(item?.path)}
              iconName={item?.icon}
              iconPosition="left"
              iconSize={14}
              className="h-7 px-2 text-xs"
            >
              {item?.label}
            </Button>
          ))}
        </nav>
      </div>

      {/* Center Section - Editor Controls */}
      <div className="flex items-center space-x-1" style={{ WebkitAppRegion: 'no-drag' }}>
        {currentPath === '/main-visual-editor' && (
          <>
            {/* History Controls */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleUndo}
              disabled={!canUndo}
              iconName="Undo2"
              iconSize={14}
              className="h-7 px-2"
              title="Undo (Ctrl+Z)"
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={handleRedo}
              disabled={!canRedo}
              iconName="Redo2"
              iconSize={14}
              className="h-7 px-2"
              title="Redo (Ctrl+Y)"
            />
            
            <div className="w-px h-5 bg-border mx-1" />
            
            {/* Grid & Snap Controls */}
            <Button
              variant={isGridVisible ? "default" : "ghost"}
              size="sm"
              onClick={onToggleGrid}
              iconName="Grid3X3"
              iconSize={14}
              className="h-7 px-2"
              title="Toggle Grid"
            />
            <Button
              variant={isSnapEnabled ? "default" : "ghost"}
              size="sm"
              onClick={onToggleSnap}
              iconName="Magnet"
              iconSize={14}
              className="h-7 px-2"
              title="Toggle Snap"
            />
            
            <div className="w-px h-5 bg-border mx-1" />
            
            {/* Zoom Controls */}
            <Button
              variant="ghost"
              size="sm"
              onClick={onZoomOut}
              iconName="ZoomOut"
              iconSize={14}
              className="h-7 px-2"
              title="Zoom Out"
            />
            <div className="px-2 py-1 bg-accent/50 rounded text-xs font-medium min-w-[50px] text-center">
              {zoomLevel}%
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={onZoomIn}
              iconName="ZoomIn"
              iconSize={14}
              className="h-7 px-2"
              title="Zoom In"
            />
            <Button
              variant="ghost"
              size="sm"
              onClick={onResetZoom}
              iconName="RotateCcw"
              iconSize={14}
              className="h-7 px-2"
              title="Reset Zoom"
            />
            
            <div className="w-px h-5 bg-border mx-1" />
          </>
        )}

        {/* Save & Preview Buttons */}
        {hasUnsavedChanges && (
          <div className="flex items-center space-x-1 text-xs text-muted-foreground mr-2">
            <div className="w-1.5 h-1.5 bg-orange-500 rounded-full animate-pulse" />
            <span>Unsaved</span>
          </div>
        )}
        
        <Button
          variant={hasUnsavedChanges ? "default" : "ghost"}
          size="sm"
          onClick={handleSave}
          disabled={!canSave}
          iconName="Save"
          iconPosition="left"
          iconSize={14}
          className="h-7 px-2 text-xs"
        >
          Save
        </Button>
        
        {currentPath === '/main-visual-editor' && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate('/preview-mode')}
            iconName="Eye"
            iconPosition="left"
            iconSize={14}
            className="h-7 px-2 text-xs"
          >
            Preview
          </Button>
        )}
      </div>

      {/* Window Controls - Right Side */}
      <div className="flex items-center h-full">
        {/* Dark Mode Toggle */}
        <button
          onClick={onToggleDarkMode}
          className="h-full w-11 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex items-center justify-center group"
          style={{ WebkitAppRegion: 'no-drag' }}
          title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
        >
          <Icon 
            name={isDarkMode ? "Sun" : "Moon"} 
            size={16} 
            className="text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-100"
            strokeWidth={2}
          />
        </button>

        <div className="w-px h-5 bg-border mx-1" />

        {/* Minimize Button */}
        <button
          onClick={handleMinimize}
          className="h-full w-11 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center group"
          style={{ WebkitAppRegion: 'no-drag' }}
          title="Minimize"
        >
          <Icon 
            name="Minus" 
            size={14} 
            className="text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-100"
            strokeWidth={2.5}
          />
        </button>

        {/* Maximize/Restore Button */}
        <button
          onClick={handleMaximize}
          className="h-full w-11 hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center group"
          style={{ WebkitAppRegion: 'no-drag' }}
          title={isMaximized ? "Restore" : "Maximize"}
        >
          {isMaximized ? (
            <Icon 
              name="Minimize2" 
              size={14} 
              className="text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-100"
              strokeWidth={2.5}
            />
          ) : (
            <Icon 
              name="Square" 
              size={14} 
              className="text-gray-600 dark:text-gray-400 group-hover:text-gray-900 dark:group-hover:text-gray-100"
              strokeWidth={2.5}
            />
          )}
        </button>

        {/* Close Button */}
        <button
          onClick={handleClose}
          className="h-full w-11 hover:bg-red-500 dark:hover:bg-red-600 transition-colors flex items-center justify-center group"
          style={{ WebkitAppRegion: 'no-drag' }}
          title="Close"
        >
          <Icon 
            name="X" 
            size={14} 
            className="text-gray-600 group-hover:text-white"
            strokeWidth={2.5}
          />
        </button>
      </div>
    </div>
  );
};

export default CustomTitleBar;
