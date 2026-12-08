import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import Icon from '../AppIcon';
import Button from './Button';

const ModeTransitionController = ({
  currentMode = 'editor',
  onModeChange,
  workspaceState = {},
  onWorkspaceStateChange,
  className = ""
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [breadcrumbs, setBreadcrumbs] = useState([]);

  const modes = {
    'editor': {
      path: '/main-visual-editor',
      label: 'Visual Editor',
      icon: 'Layout',
      description: 'Design interface'
    },
    'logic': {
      path: '/node-logic-editor',
      label: 'Logic Editor',
      icon: 'GitBranch',
      description: 'Node-based programming'
    },
    'files': {
      path: '/file-management-interface',
      label: 'File Manager',
      icon: 'Files',
      description: 'Project files'
    },
    'preview': {
      path: '/preview-mode',
      label: 'Preview',
      icon: 'Eye',
      description: 'Live preview'
    },
    'components': {
      path: '/component-library-panel',
      label: 'Components',
      icon: 'Package',
      description: 'Component library'
    },
    'structure': {
      path: '/project-structure-panel',
      label: 'Structure',
      icon: 'FolderTree',
      description: 'Project organization'
    }
  };

  useEffect(() => {
    // Update breadcrumbs based on current location
    const currentPath = location?.pathname;
    const currentModeKey = Object.keys(modes)?.find(key => modes?.[key]?.path === currentPath);
    
    if (currentModeKey) {
      const newBreadcrumbs = [
        { label: 'Workspace', path: '/main-visual-editor', icon: 'Home' },
        { 
          label: modes?.[currentModeKey]?.label, 
          path: currentPath, 
          icon: modes?.[currentModeKey]?.icon,
          current: true 
        }
      ];
      setBreadcrumbs(newBreadcrumbs);
    }
  }, [location?.pathname]);

  const handleModeTransition = async (targetMode) => {
    if (isTransitioning || currentMode === targetMode) return;

    setIsTransitioning(true);

    try {
      // Preserve workspace state
      if (onWorkspaceStateChange) {
        onWorkspaceStateChange({
          ...workspaceState,
          previousMode: currentMode,
          timestamp: Date.now()
        });
      }

      // Trigger mode change callback
      if (onModeChange) {
        await onModeChange(targetMode);
      }

      // Navigate to new mode
      const targetPath = modes?.[targetMode]?.path;
      if (targetPath) {
        navigate(targetPath);
      }

    } catch (error) {
      console.error('Mode transition failed:', error);
    } finally {
      setTimeout(() => setIsTransitioning(false), 300);
    }
  };

  const handleBackToEditor = () => {
    handleModeTransition('editor');
  };

  const getCurrentMode = () => {
    const currentPath = location?.pathname;
    return Object.keys(modes)?.find(key => modes?.[key]?.path === currentPath) || 'editor';
  };

  const currentModeKey = getCurrentMode();
  const currentModeData = modes?.[currentModeKey];
  const isFullScreenMode = ['logic', 'files']?.includes(currentModeKey);

  return (
    <div className={`mode-transition-controller ${className}`}>
      {/* Breadcrumb Navigation */}
      {breadcrumbs?.length > 1 && (
        <div className="flex items-center space-x-2 px-6 py-3 bg-workspace-panel border-b border-workspace-border">
          <nav className="flex items-center space-x-2 text-sm">
            {breadcrumbs?.map((crumb, index) => (
              <React.Fragment key={`breadcrumb-${crumb?.path}-${index}`}>
                {index > 0 && (
                  <Icon name="ChevronRight" size={14} className="text-muted-foreground" />
                )}
                <button
                  onClick={() => !crumb?.current && navigate(crumb?.path)}
                  className={`
                    flex items-center space-x-1 px-2 py-1 rounded-md transition-colors
                    ${crumb?.current 
                      ? 'text-foreground font-medium bg-workspace-hover' 
                      : 'text-muted-foreground hover:text-foreground hover:bg-workspace-hover'
                    }
                  `}
                  disabled={crumb?.current}
                >
                  <Icon name={crumb?.icon} size={14} />
                  <span>{crumb?.label}</span>
                </button>
              </React.Fragment>
            ))}
          </nav>

          {/* Mode Actions */}
          <div className="flex items-center space-x-2 ml-auto">
            {isFullScreenMode && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleBackToEditor}
                iconName="ArrowLeft"
                iconPosition="left"
                iconSize={14}
                className="h-8"
              >
                Back to Editor
              </Button>
            )}

            {/* Mode Status */}
            <div className="flex items-center space-x-2 px-3 py-1 bg-workspace-surface border border-workspace-border rounded-md">
              <div className={`w-2 h-2 rounded-full ${isTransitioning ? 'bg-warning animate-pulse' : 'bg-success'}`} />
              <span className="text-xs text-muted-foreground">
                {isTransitioning ? 'Switching...' : currentModeData?.description}
              </span>
            </div>
          </div>
        </div>
      )}
      {/* Quick Mode Switcher */}
      <div className="fixed bottom-6 right-6 z-50">
        <div className="flex flex-col space-y-2">
          {/* Mode Toggle Buttons */}
          <div className="flex flex-col space-y-1 bg-workspace-surface border border-workspace-border rounded-lg shadow-floating p-2">
            {Object.entries(modes)?.map(([key, mode]) => {
              const isActive = currentModeKey === key;
              const isDisabled = isTransitioning;

              return (
                <Button
                  key={key}
                  variant={isActive ? "default" : "ghost"}
                  size="sm"
                  onClick={() => handleModeTransition(key)}
                  disabled={isDisabled}
                  iconName={mode?.icon}
                  iconSize={16}
                  className={`
                    w-10 h-10 p-0 transition-all duration-200
                    ${isActive ? 'shadow-md' : 'hover:shadow-sm'}
                  `}
                  title={`${mode?.label} - ${mode?.description}`}
                />
              );
            })}
          </div>

          {/* Transition Status */}
          {isTransitioning && (
            <div className="bg-workspace-surface border border-workspace-border rounded-lg shadow-floating p-3 animate-fade-in">
              <div className="flex items-center space-x-2 text-sm">
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                <span className="text-muted-foreground">Switching modes...</span>
              </div>
            </div>
          )}
        </div>
      </div>
      {/* Transition Overlay */}
      {isTransitioning && (
        <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40 flex items-center justify-center">
          <div className="bg-workspace-surface border border-workspace-border rounded-lg shadow-xl p-6 animate-scale-in">
            <div className="flex items-center space-x-3">
              <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <div>
                <p className="text-sm font-medium text-foreground">Switching to {modes?.[currentModeKey]?.label}</p>
                <p className="text-xs text-muted-foreground">Preserving workspace state...</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ModeTransitionController;