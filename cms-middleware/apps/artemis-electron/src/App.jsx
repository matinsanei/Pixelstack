import React, { useState } from "react";
import { BrowserRouter } from "react-router-dom";
import Routes from "./Routes";
import CustomTitleBar from "./components/ui/CustomTitleBar";
import { useDarkMode } from "./hooks/useDarkMode";
import ErrorBoundary from "./components/ErrorBoundary";

function App() {
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const { isDarkMode, toggleDarkMode } = useDarkMode();
  
  // Canvas controls state
  const [zoomLevel, setZoomLevel] = useState(100);
  const [isGridVisible, setIsGridVisible] = useState(true);
  const [isSnapEnabled, setIsSnapEnabled] = useState(true);

  const handleSave = () => {
    console.log("Saving...");
    setHasUnsavedChanges(false);
  };

  const handleUndo = () => {
    console.log("Undo");
  };

  const handleRedo = () => {
    console.log("Redo");
  };

  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 10, 200));
  };

  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 10, 10));
  };

  const handleResetZoom = () => {
    setZoomLevel(100);
  };

  const handleToggleGrid = () => {
    setIsGridVisible(prev => !prev);
  };

  const handleToggleSnap = () => {
    setIsSnapEnabled(prev => !prev);
  };

  return (
    <ErrorBoundary>
      <BrowserRouter>
        <div className="h-screen overflow-hidden flex flex-col bg-background text-foreground">
          <CustomTitleBar 
            canSave={true}
            hasUnsavedChanges={hasUnsavedChanges}
            onSave={handleSave}
            onUndo={handleUndo}
            onRedo={handleRedo}
            canUndo={canUndo}
            canRedo={canRedo}
            isDarkMode={isDarkMode}
            onToggleDarkMode={toggleDarkMode}
            zoomLevel={zoomLevel}
            onZoomIn={handleZoomIn}
            onZoomOut={handleZoomOut}
            onResetZoom={handleResetZoom}
            isGridVisible={isGridVisible}
            onToggleGrid={handleToggleGrid}
            isSnapEnabled={isSnapEnabled}
            onToggleSnap={handleToggleSnap}
          />
          <div className="flex-1 overflow-hidden">
            <Routes />
          </div>
        </div>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
