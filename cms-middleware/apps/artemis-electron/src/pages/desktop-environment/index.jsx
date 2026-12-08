// src/pages/desktop-environment/index.jsx
import React, { useEffect, useCallback } from 'react';
import { useDesktopStore } from './../../styles/desktopStore';
import { Window } from '../../components/desktop/Window'; // We created this in the previous step
import './DesktopEnvironment.css'; // We will create this CSS file

// ============================================================================
// == Application Imports
// == Import all page components that should behave as desktop applications.
// ============================================================================
import CodeEditorPage from '../code-editor';
import ShaderEditorPage from '../shader-editor';
import NodeLogicEditorPage from '../node-logic-editor';
import FileManagementInterfacePage from '../file-management-interface';
import ComponentLibraryPanel from '../component-library-panel';
import ProjectDashboard from '../project-dashboard';

// ============================================================================
// == Helper Component: DesktopIcon
// == A simple component to represent an application on the desktop.
// ============================================================================
const DesktopIcon = ({ appId, name, onDoubleClick }) => (
  <div className="desktop-icon" onDoubleClick={onDoubleClick} title={`Double-click to open ${name}`}>
    {/* A generic icon placeholder. You can replace this with a real icon component. */}
    <div className="icon-placeholder">📄</div> 
    <span className="icon-label">{name}</span>
  </div>
);

// ============================================================================
// == Helper Component: Taskbar
// == Displays running applications and provides a way to focus them.
// ============================================================================
const Taskbar = () => {
    const { windows, focusWindow } = useDesktopStore();
    
    return (
        <div className="taskbar">
            <div className="start-menu-placeholder">🚀</div>
            <div className="running-apps">
                {windows.map(win => (
                    <button 
                        key={win.id} 
                        className={`taskbar-item ${win.isFocused ? 'focused' : ''}`}
                        onClick={() => focusWindow(win.id)}
                        title={win.title}
                    >
                        {win.title}
                    </button>
                ))}
            </div>
            <div className="system-tray">
                <span>{new Date().toLocaleTimeString('fa-IR', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
        </div>
    );
};


// ============================================================================
// == Main Component: DesktopEnvironment
// == The orchestrator for the entire windowing system.
// ============================================================================
export const DesktopEnvironment = () => {
  const { windows, apps, registerApp, openWindow } = useDesktopStore();

  // Register all available "apps" on the initial component mount.
  // This effect should only run once.
  useEffect(() => {
    console.log("Registering desktop applications...");
    registerApp('code-editor', 'Code Editor', CodeEditorPage, { width: 1024, height: 768 });
    registerApp('shader-editor', 'Shader Editor', ShaderEditorPage, { width: 1280, height: 800 });
    registerApp('node-logic-editor', 'Logic Editor', NodeLogicEditorPage, { width: 1200, height: 720 });
    registerApp('file-manager', 'File Manager', FileManagementInterfacePage, { width: 900, height: 600 });
    registerApp('component-library', 'Component Library', ComponentLibraryPanel, { width: 400, height: 700 });
    registerApp('project-dashboard', 'Projects', ProjectDashboard, { width: 1100, height: 750 });

    // Add other pages you want to turn into apps here.
  }, [registerApp]); // registerApp is stable and won't cause re-renders.

  const handleOpenApp = useCallback((appId) => {
    openWindow(appId);
  }, [openWindow]);

  return (
    <div className="desktop-environment">
      {/* ===== Desktop Icons ===== */}
      <div className="desktop-icons-container">
        {Object.entries(apps).map(([appId, appConfig]) => (
          <DesktopIcon
            key={appId}
            appId={appId}
            name={appConfig.name}
            onDoubleClick={() => handleOpenApp(appId)}
          />
        ))}
      </div>

      {/* ===== Window Rendering Area ===== */}
      <div className="desktop-canvas">
        {windows.map((instance) => {
          // Find the component associated with the window instance.
          const AppComponent = apps[instance.appId]?.component;

          // Render the window only if the component is found.
          if (!AppComponent) {
            console.warn(`Component for appId "${instance.appId}" not found.`);
            return null;
          }

          return (
            <Window key={instance.id} instance={instance}>
              <AppComponent />
            </Window>
          );
        })}
      </div>
      
      {/* ===== Taskbar ===== */}
     <Taskbar />
    </div>
  );
};

export default DesktopEnvironment;
