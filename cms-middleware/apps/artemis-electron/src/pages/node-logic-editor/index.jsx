import React, { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import ModeTransitionController from '../../components/ui/ModeTransitionController';
import NodePalette from './components/NodePalette';
import NodeCanvas from './components/NodeCanvas';
import NodePropertiesPanel from './components/NodePropertiesPanel';
import NodeToolbar from './components/NodeToolbar';

import Button from '../../components/ui/Button';

const NodeLogicEditor = () => {
  const navigate = useNavigate();
  const [selectedNode, setSelectedNode] = useState(null);
  const [leftPanelVisible, setLeftPanelVisible] = useState(true);
  const [rightPanelVisible, setRightPanelVisible] = useState(true);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  // Handle mode switching
  const handleModeSwitch = useCallback((mode) => {
    const modeRoutes = {
      '/main-visual-editor': '/main-visual-editor',
      '/component-library-panel': '/component-library-panel',
      '/node-logic-editor': '/node-logic-editor',
      '/project-structure-panel': '/project-structure-panel',
      '/file-management-interface': '/file-management-interface',
      '/preview-mode': '/preview-mode'
    };
    
    if (modeRoutes?.[mode]) {
      navigate(modeRoutes?.[mode]);
    }
  }, [navigate]);

  // Node operations
  const handleNodeSelect = useCallback((node) => {
    setSelectedNode(node);
    if (!rightPanelVisible) {
      setRightPanelVisible(true);
    }
  }, [rightPanelVisible]);

  const handleNodeUpdate = useCallback((updatedNode) => {
    setSelectedNode(updatedNode);
    setHasUnsavedChanges(true);
    // Here you would update the node in your flow state
  }, []);

  const handleNodeDrag = useCallback((nodeData) => {
    // Handle node drag from palette
    console.log('Node dragged:', nodeData);
  }, []);

  // Toolbar operations
  const handleSave = useCallback(() => {
    // Implement save logic
    setHasUnsavedChanges(false);
    console.log('Saving logic flow...');
  }, []);

  const handleLoad = useCallback(() => {
    // Implement load logic
    console.log('Loading logic flow...');
  }, []);

  const handleExport = useCallback(() => {
    // Implement export logic
    console.log('Exporting logic flow...');
  }, []);

  const handleUndo = useCallback(() => {
    // Implement undo logic
    setCanRedo(true);
    console.log('Undo operation...');
  }, []);

  const handleRedo = useCallback(() => {
    // Implement redo logic
    setCanUndo(true);
    console.log('Redo operation...');
  }, []);

  const handleValidate = useCallback(async () => {
    // Implement validation logic
    return new Promise((resolve) => {
      setTimeout(() => {
        resolve({ success: true, message: 'Logic flow validation completed successfully' });
      }, 1500);
    });
  }, []);

  // Panel toggle handlers
  const handleLeftPanelToggle = useCallback((visible) => {
    setLeftPanelVisible(visible);
  }, []);

  const handleRightPanelToggle = useCallback((visible) => {
    setRightPanelVisible(visible);
    if (!visible) {
      setSelectedNode(null);
    }
  }, []);

  return (
    <div className="h-screen bg-background flex flex-col overflow-hidden">
      {/* Mode Transition Controller */}
      <ModeTransitionController
        currentMode="logic"
        onModeChange={handleModeSwitch}
      />
      {/* Toolbar */}
      <NodeToolbar
        onSave={handleSave}
        onLoad={handleLoad}
        onExport={handleExport}
        onUndo={handleUndo}
        onRedo={handleRedo}
        canUndo={canUndo}
        canRedo={canRedo}
        onValidate={handleValidate}
      />
      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel - Node Palette */}
        <div className={`
          transition-all duration-300 ease-in-out border-r border-workspace-border
          ${leftPanelVisible ? 'w-80' : 'w-0'}
          ${leftPanelVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}
        `}>
          <NodePalette
            onNodeDrag={handleNodeDrag}
            className="h-full"
          />
        </div>

        {/* Center Panel - Canvas */}
        <div className="flex-1 relative">
          <NodeCanvas
            onNodeSelect={handleNodeSelect}
            selectedNode={selectedNode}
            className="h-full"
          />

          {/* Canvas Overlay Controls */}
          <div className="absolute top-4 left-4 z-10">
            <div className="flex flex-col space-y-2">
              {/* Left Panel Toggle */}
              <Button
                variant={leftPanelVisible ? "default" : "outline"}
                size="sm"
                onClick={() => handleLeftPanelToggle(!leftPanelVisible)}
                iconName={leftPanelVisible ? "PanelLeftClose" : "PanelLeftOpen"}
                iconSize={16}
                className="w-10 h-10 p-0 shadow-md"
                title={leftPanelVisible ? "Hide Node Palette" : "Show Node Palette"}
              />
            </div>
          </div>

          <div className="absolute top-4 right-4 z-10">
            <div className="flex flex-col space-y-2">
              {/* Right Panel Toggle */}
              <Button
                variant={rightPanelVisible ? "default" : "outline"}
                size="sm"
                onClick={() => handleRightPanelToggle(!rightPanelVisible)}
                iconName={rightPanelVisible ? "PanelRightClose" : "PanelRightOpen"}
                iconSize={16}
                className="w-10 h-10 p-0 shadow-md"
                title={rightPanelVisible ? "Hide Properties Panel" : "Show Properties Panel"}
              />
            </div>
          </div>
        </div>

        {/* Right Panel - Properties */}
        <div className={`
          transition-all duration-300 ease-in-out
          ${rightPanelVisible ? 'w-80' : 'w-0'}
          ${rightPanelVisible ? 'opacity-100' : 'opacity-0 pointer-events-none'}
        `}>
          <NodePropertiesPanel
            selectedNode={selectedNode}
            onNodeUpdate={handleNodeUpdate}
            onClose={() => setRightPanelVisible(false)}
            className="h-full"
          />
        </div>
      </div>
      {/* Status Bar */}
      <div className="h-8 bg-workspace-panel border-t border-workspace-border px-4 flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center space-x-4">
          <span>Node Logic Editor</span>
          <span>•</span>
          <span>Ready</span>
          {hasUnsavedChanges && (
            <>
              <span>•</span>
              <span className="text-warning">Unsaved changes</span>
            </>
          )}
        </div>
        <div className="flex items-center space-x-4">
          <span>Zoom: 100%</span>
          <span>•</span>
          <span>Grid: On</span>
          <span>•</span>
          <span>{new Date()?.toLocaleTimeString()}</span>
        </div>
      </div>
      {/* Keyboard Shortcuts Help */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 opacity-0 hover:opacity-100 transition-opacity duration-300">
        <div className="bg-popover border border-border rounded-md shadow-lg px-3 py-2 text-xs text-muted-foreground">
          <div className="flex items-center space-x-4">
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Space</kbd> + Drag to Pan
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Ctrl</kbd> + 
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs ml-1">S</kbd> Save
            </span>
            <span>
              <kbd className="px-1 py-0.5 bg-muted rounded text-xs">Del</kbd> Delete Selected
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NodeLogicEditor;