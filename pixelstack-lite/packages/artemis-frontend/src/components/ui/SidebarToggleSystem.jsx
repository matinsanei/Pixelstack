import React, { useState, useEffect } from 'react';
import Icon from '../AppIcon';
import Button from './Button';

const SidebarToggleSystem = ({ 
  leftPanelVisible = true, 
  rightPanelVisible = false,
  onLeftPanelToggle,
  onRightPanelToggle,
  leftPanelContent = "Component Library",
  rightPanelContent = "Properties",
  className = ""
}) => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const handleLeftToggle = () => {
    if (onLeftPanelToggle) {
      onLeftPanelToggle(!leftPanelVisible);
    }
  };

  const handleRightToggle = () => {
    if (onRightPanelToggle) {
      onRightPanelToggle(!rightPanelVisible);
    }
  };

  return (
    <>
      {/* Left Panel Toggle */}
      <div className={`fixed left-0 top-1/2 -translate-y-1/2 z-60 transition-all duration-300 ease-out ${className} ${leftPanelVisible ? 'translate-x-80' : 'translate-x-0'}`}>
        <div className="relative">
          {/* Toggle Button */}
          <button
            onClick={handleLeftToggle}
            className={`
              h-16 w-5 rounded-r-lg
              bg-workspace-surface dark:bg-slate-700
              hover:bg-workspace-hover dark:hover:bg-slate-600
              border border-l-0 border-workspace-border dark:border-slate-600
              shadow-lg hover:shadow-xl
              flex items-center justify-center
              transition-all duration-200 ease-out
              hover:w-6
              group
            `}
            title={leftPanelVisible ? `Hide ${leftPanelContent}` : `Show ${leftPanelContent}`}
          >
            <Icon 
              name={leftPanelVisible ? "ChevronLeft" : "ChevronRight"} 
              size={14} 
              className="text-muted-foreground group-hover:text-foreground transition-colors" 
            />
          </button>

          {/* Content Preview on Hover (Desktop Only) */}
          {!isMobile && !leftPanelVisible && (
            <div className="absolute left-8 top-0 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none">
              <div className="bg-popover border border-border rounded-md shadow-lg p-3 min-w-48 animate-fade-in">
                <div className="flex items-center space-x-2 text-sm text-foreground">
                  <Icon name="Package" size={16} className="text-muted-foreground" />
                  <span className="font-medium">{leftPanelContent}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Click to show panel
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Panel Toggle */}
      <div className={`fixed right-0 top-1/2 -translate-y-1/2 z-60 transition-all duration-300 ease-out ${className} ${rightPanelVisible ? '-translate-x-80' : 'translate-x-0'}`}>
        <div className="relative">
          {/* Toggle Button */}
          <button
            onClick={handleRightToggle}
            className={`
              h-16 w-5 rounded-l-lg
              bg-workspace-surface dark:bg-slate-700
              hover:bg-workspace-hover dark:hover:bg-slate-600
              border border-r-0 border-workspace-border dark:border-slate-600
              shadow-lg hover:shadow-xl
              flex items-center justify-center
              transition-all duration-200 ease-out
              hover:w-6
              group
            `}
            title={rightPanelVisible ? `Hide ${rightPanelContent}` : `Show ${rightPanelContent}`}
          >
            <Icon 
              name={rightPanelVisible ? "ChevronRight" : "ChevronLeft"} 
              size={14} 
              className="text-muted-foreground group-hover:text-foreground transition-colors" 
            />
          </button>

          {/* Content Preview on Hover (Desktop Only) */}
          {!isMobile && !rightPanelVisible && (
            <div className="absolute right-8 top-0 opacity-0 hover:opacity-100 transition-opacity duration-300 pointer-events-none">
              <div className="bg-popover border border-border rounded-md shadow-lg p-3 min-w-48 animate-fade-in">
                <div className="flex items-center space-x-2 text-sm text-foreground">
                  <Icon name="Settings" size={16} className="text-muted-foreground" />
                  <span className="font-medium">{rightPanelContent}</span>
                </div>
                <p className="text-xs text-muted-foreground mt-1">
                  Click to show panel
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Overlay Triggers */}
      {isMobile && (
        <>
          {/* Left Panel Mobile Trigger */}
          <div className="fixed bottom-4 left-4 z-60 md:hidden">
            <Button
              variant="default"
              size="lg"
              onClick={handleLeftToggle}
              className="rounded-full w-14 h-14 shadow-floating"
              iconName="Package"
              iconSize={20}
            />
          </div>

          {/* Right Panel Mobile Trigger */}
          <div className="fixed bottom-4 right-4 z-60 md:hidden">
            <Button
              variant="outline"
              size="lg"
              onClick={handleRightToggle}
              className="rounded-full w-14 h-14 shadow-floating bg-workspace-surface"
              iconName="Settings"
              iconSize={20}
            />
          </div>
        </>
      )}

      {/* Keyboard Shortcuts Hint */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 opacity-0 hover:opacity-100 transition-opacity duration-300">
        <div className="bg-popover border border-border rounded-md shadow-lg px-3 py-2 text-xs text-muted-foreground">
          <div className="flex items-center space-x-4">
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Ctrl</kbd> + 
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs ml-1">1</kbd> Components
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Ctrl</kbd> + 
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs ml-1">2</kbd> Properties
            </span>
          </div>
        </div>
      </div>
    </>
  );
};

export default SidebarToggleSystem;