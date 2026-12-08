import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { ArtemisCanvas } from 'artemis-core';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import { Sparkles, CheckCircle2 } from 'lucide-react';

const DesignCanvas = ({
  elements = [],
  selectedElements = [],
  onElementSelect,
  onElementMove,
  onElementResize,
  onElementDelete,
  onCanvasClick,
  zoomLevel = 100,
  onZoomChange,
  isGridVisible = true,
  isSnapEnabled = true,
  className = ""
}) => {
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const [dragState, setDragState] = useState(null);
  const [resizeState, setResizeState] = useState(null);
  const [selectionBox, setSelectionBox] = useState(null);
  const [panState, setPanState] = useState(null);
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });
  const [touchDistance, setTouchDistance] = useState(null);
  const [initialZoom, setInitialZoom] = useState(null);

  // Memoize scale calculation
  const scale = useMemo(() => zoomLevel / 100, [zoomLevel]);
  
  // Memoize grid size
  const gridSize = useMemo(() => 10, []);

  const handleMouseDown = useCallback((e, element) => {
    e?.stopPropagation();
    
    if (!selectedElements?.includes(element?.id)) {
      onElementSelect([element?.id]);
    }

    const rect = canvasRef?.current?.getBoundingClientRect();
    const startX = (e?.clientX - rect?.left - canvasOffset.x) / scale;
    const startY = (e?.clientY - rect?.top - canvasOffset.y) / scale;

    setDragState({
      elementId: element?.id,
      startX,
      startY,
      initialX: element?.x,
      initialY: element?.y
    });
  }, [selectedElements, onElementSelect, canvasOffset, scale]);

  const handleCanvasPanStart = useCallback((e) => {
    // Start panning with right mouse button (hold and drag)
    if (e.button === 2) {
      e.preventDefault();
      setPanState({
        startX: e.clientX,
        startY: e.clientY,
        initialOffsetX: canvasOffset.x,
        initialOffsetY: canvasOffset.y
      });
    }
  }, [canvasOffset]);

  const handleContextMenu = useCallback((e) => {
    // Prevent default context menu when panning
    if (panState) {
      e.preventDefault();
    }
  }, [panState]);

  const handleMouseMove = useCallback((e) => {
    // Handle canvas panning
    if (panState) {
      const deltaX = e.clientX - panState.startX;
      const deltaY = e.clientY - panState.startY;
      
      setCanvasOffset({
        x: panState.initialOffsetX + deltaX,
        y: panState.initialOffsetY + deltaY
      });
      return;
    }

    // Handle element dragging
    if (dragState) {
      const rect = canvasRef?.current?.getBoundingClientRect();
      const currentX = (e?.clientX - rect?.left - canvasOffset.x) / scale;
      const currentY = (e?.clientY - rect?.top - canvasOffset.y) / scale;
      
      const deltaX = currentX - dragState?.startX;
      const deltaY = currentY - dragState?.startY;
      
      let newX = dragState?.initialX + deltaX;
      let newY = dragState?.initialY + deltaY;
      
      // Snap to grid if enabled
      if (isSnapEnabled) {
        newX = Math.round(newX / gridSize) * gridSize;
        newY = Math.round(newY / gridSize) * gridSize;
      }
      
      onElementMove(dragState?.elementId, newX, newY);
    }
  }, [panState, dragState, canvasOffset, scale, isSnapEnabled, gridSize, onElementMove]);

  const handleMouseUp = useCallback(() => {
    setDragState(null);
    setResizeState(null);
    setPanState(null);
  }, []);

  const handleWheel = useCallback((e) => {
    // Zoom with mouse wheel when Ctrl is pressed or trackpad pinch
    if (e.ctrlKey) {
      e.preventDefault();
      
      const delta = -e.deltaY;
      const zoomSensitivity = 0.5;
      const newZoom = Math.max(25, Math.min(200, zoomLevel + delta * zoomSensitivity));
      
      if (onZoomChange) {
        onZoomChange(Math.round(newZoom));
      }
    }
  }, [zoomLevel, onZoomChange]);

  const getTouchDistance = useCallback((touch1, touch2) => {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }, []);

  const handleTouchStart = useCallback((e) => {
    if (e.touches.length === 2) {
      // Two finger pinch to zoom
      e.preventDefault();
      const distance = getTouchDistance(e.touches[0], e.touches[1]);
      setTouchDistance(distance);
      setInitialZoom(zoomLevel);
    }
  }, [getTouchDistance, zoomLevel]);

  const handleTouchMove = useCallback((e) => {
    if (e.touches.length === 2 && touchDistance !== null) {
      // Two finger pinch to zoom
      e.preventDefault();
      const distance = getTouchDistance(e.touches[0], e.touches[1]);
      const scale = distance / touchDistance;
      const newZoom = Math.max(25, Math.min(200, initialZoom * scale));
      
      if (onZoomChange) {
        onZoomChange(Math.round(newZoom));
      }
    }
  }, [touchDistance, initialZoom, getTouchDistance, onZoomChange]);

  const handleTouchEnd = useCallback((e) => {
    if (e.touches.length < 2) {
      setTouchDistance(null);
      setInitialZoom(null);
    }
  }, []);

  const handleCanvasClick = useCallback((e) => {
    if (e?.target === canvasRef?.current) {
      onCanvasClick();
      onElementSelect([]);
    }
  }, [onCanvasClick, onElementSelect]);

  useEffect(() => {
    const handleGlobalMouseMove = (e) => {
      // Handle canvas panning
      if (panState) {
        const deltaX = e.clientX - panState.startX;
        const deltaY = e.clientY - panState.startY;
        
        setCanvasOffset({
          x: panState.initialOffsetX + deltaX,
          y: panState.initialOffsetY + deltaY
        });
        return;
      }

      // Handle element dragging
      if (dragState) {
        const rect = canvasRef?.current?.getBoundingClientRect();
        const currentX = (e?.clientX - rect?.left - canvasOffset.x) / scale;
        const currentY = (e?.clientY - rect?.top - canvasOffset.y) / scale;
        
        const deltaX = currentX - dragState?.startX;
        const deltaY = currentY - dragState?.startY;
        
        let newX = dragState?.initialX + deltaX;
        let newY = dragState?.initialY + deltaY;
        
        // Snap to grid if enabled
        if (isSnapEnabled) {
          newX = Math.round(newX / gridSize) * gridSize;
          newY = Math.round(newY / gridSize) * gridSize;
        }
        
        onElementMove(dragState?.elementId, newX, newY);
      }
    };

    const handleGlobalMouseUp = () => {
      setDragState(null);
      setResizeState(null);
      setPanState(null);
    };

    document.addEventListener('mousemove', handleGlobalMouseMove);
    document.addEventListener('mouseup', handleGlobalMouseUp);
    
    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove);
      document.removeEventListener('mouseup', handleGlobalMouseUp);
    };
  }, [dragState, panState, canvasOffset, scale, isSnapEnabled, gridSize, onElementMove]);

  const renderElement = useCallback((element) => {
    const isSelected = selectedElements?.includes(element?.id);
    
    return (
      <div
        key={element?.id}
        className={`absolute cursor-move border-2 transition-all duration-150 ${
          isSelected ? 'border-primary bg-primary/5' : 'border-transparent hover:border-primary/50'
        }`}
        style={{
          left: `${element?.x}px`,
          top: `${element?.y}px`,
          width: `${element?.width}px`,
          height: `${element?.height}px`
        }}
        onMouseDown={(e) => handleMouseDown(e, element)}
      >
        {/* Element Content */}
        <div className="w-full h-full flex items-center justify-center bg-workspace-surface border border-workspace-border rounded-md">
          <div className="flex items-center space-x-2 text-sm text-foreground">
            <Icon name={element?.icon || 'Square'} size={16} />
            <span>{element?.name || element?.type}</span>
          </div>
        </div>
        {/* Selection Handles */}
        {isSelected && (
          <>
            {/* Resize Handles */}
            <div className="absolute -top-1 -left-1 w-3 h-3 bg-primary border border-white rounded-sm cursor-nw-resize" />
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-primary border border-white rounded-sm cursor-ne-resize" />
            <div className="absolute -bottom-1 -left-1 w-3 h-3 bg-primary border border-white rounded-sm cursor-sw-resize" />
            <div className="absolute -bottom-1 -right-1 w-3 h-3 bg-primary border border-white rounded-sm cursor-se-resize" />
            
            {/* Edge Handles */}
            <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-primary border border-white rounded-sm cursor-n-resize" />
            <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-primary border border-white rounded-sm cursor-s-resize" />
            <div className="absolute -left-1 top-1/2 -translate-y-1/2 w-3 h-3 bg-primary border border-white rounded-sm cursor-w-resize" />
            <div className="absolute -right-1 top-1/2 -translate-y-1/2 w-3 h-3 bg-primary border border-white rounded-sm cursor-e-resize" />
            
            {/* Delete Button */}
            <Button
              variant="destructive"
              size="xs"
              onClick={() => onElementDelete(element?.id)}
              iconName="X"
              iconSize={12}
              className="absolute -top-8 -right-2 w-6 h-6 p-0"
            />
          </>
        )}
      </div>
    );
  }, [selectedElements, handleMouseDown, onElementDelete]);

  // Memoize canvas style
  const canvasStyle = useMemo(() => ({
    backgroundImage: isGridVisible
      ? 'radial-gradient(circle, rgba(148, 163, 184, 0.3) 1px, transparent 1px)'
      : 'none',
    backgroundSize: '24px 24px',
    cursor: panState ? 'grabbing' : 'default'
  }), [isGridVisible, panState]);

  // Memoize transform style
  const transformStyle = useMemo(() => ({
    transform: `translate(calc(-50% + ${canvasOffset.x}px), calc(-50% + ${canvasOffset.y}px)) scale(${scale})`,
    transformOrigin: 'center center',
    minWidth: '2000px',
    minHeight: '2000px'
  }), [canvasOffset, scale]);

  return (
    <div 
      ref={containerRef}
      className={`relative flex-1 overflow-hidden bg-muted ${className}`}
    >
      {/* Main Canvas Area - Interactive workspace */}
      <div
        ref={canvasRef}
        className="absolute inset-0 w-full h-full bg-slate-50 dark:bg-slate-900"
        style={canvasStyle}
        onMouseDown={handleCanvasPanStart}
        onContextMenu={handleContextMenu}
        onClick={handleCanvasClick}
        onWheel={handleWheel}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        {/* Empty State Message - Shows when no elements */}
        {(!elements || elements?.length === 0) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="text-center max-w-6xl px-8">
              {/* Hero Section - Compact */}
              <div className="mb-8">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 via-purple-500 to-pink-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl">
                  <Icon name="Sparkles" size={28} className="text-white" />
                </div>
                <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent">
                  Welcome to Artemis
                </h1>
                <p className="text-lg text-slate-600 dark:text-slate-300 mb-2 font-semibold">
                  The most powerful visual website builder
                </p>
                <p className="text-sm text-muted-foreground max-w-2xl mx-auto">
                  Drag components from the left sidebar to start designing your dream website visually. 
                  No coding required, but code is generated automatically!
                </p>
              </div>

              {/* Feature Cards - Compact */}
              <div className="grid grid-cols-3 gap-4 mb-6 pointer-events-auto">
                <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-md p-5 rounded-xl border-2 border-blue-200/60 dark:border-blue-500/40 shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 group">
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center mb-3 mx-auto shadow-md group-hover:scale-110 transition-transform">
                    <Icon name="Layout" size={24} className="text-white" />
                  </div>
                  <h3 className="font-bold text-sm mb-1 text-slate-900 dark:text-slate-50">Drag & Drop Editor</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Intuitive visual editor with real-time preview and precise positioning
                  </p>
                </div>

                <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-md p-5 rounded-xl border-2 border-purple-200/60 dark:border-purple-500/40 shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 group">
                  <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center mb-3 mx-auto shadow-md group-hover:scale-110 transition-transform">
                    <Icon name="Code2" size={24} className="text-white" />
                  </div>
                  <h3 className="font-bold text-sm mb-1 text-slate-900 dark:text-slate-50">Clean Code Output</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    Production-ready React/TypeScript code generated automatically
                  </p>
                </div>

                <div className="bg-white/90 dark:bg-slate-800/90 backdrop-blur-md p-5 rounded-xl border-2 border-pink-200/60 dark:border-pink-500/40 shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 group">
                  <div className="w-12 h-12 bg-gradient-to-br from-pink-500 to-pink-600 rounded-lg flex items-center justify-center mb-3 mx-auto shadow-md group-hover:scale-110 transition-transform">
                    <Icon name="Zap" size={24} className="text-white" />
                  </div>
                  <h3 className="font-bold text-sm mb-1 text-slate-900 dark:text-slate-50">Instant Preview</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    See your changes instantly with hot reload in real-time
                  </p>
                </div>
              </div>

              {/* Quick Start Guide - Horizontal Compact */}
              <div className="bg-gradient-to-br from-slate-100 to-slate-50 dark:from-slate-900/80 dark:to-slate-800/80 backdrop-blur-md p-5 rounded-2xl border-2 border-slate-200 dark:border-slate-700 shadow-lg pointer-events-auto">
                <div className="flex items-center justify-center gap-2 mb-4">
                  <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-500 rounded-lg flex items-center justify-center">
                    <Icon name="Rocket" size={16} className="text-white" />
                  </div>
                  <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
                    Quick Start Guide
                  </h3>
                </div>
                
                <div className="grid grid-cols-4 gap-3">
                  <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:shadow-md transition-all">
                    <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center mb-2 mx-auto">
                      <Icon name="Plus" size={18} className="text-white" />
                    </div>
                    <p className="font-bold text-xs text-slate-900 dark:text-slate-50 mb-1">Add Components</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">Drag from left panel</p>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:shadow-md transition-all">
                    <div className="w-9 h-9 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center mb-2 mx-auto">
                      <Icon name="Settings2" size={18} className="text-white" />
                    </div>
                    <p className="font-bold text-xs text-slate-900 dark:text-slate-50 mb-1">Customize</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">Edit in right panel</p>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:shadow-md transition-all">
                    <div className="w-9 h-9 bg-gradient-to-br from-pink-500 to-pink-600 rounded-lg flex items-center justify-center mb-2 mx-auto">
                      <Icon name="Eye" size={18} className="text-white" />
                    </div>
                    <p className="font-bold text-xs text-slate-900 dark:text-slate-50 mb-1">Preview</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">See live result</p>
                  </div>

                  <div className="bg-white/80 dark:bg-slate-800/80 p-4 rounded-lg border border-slate-200 dark:border-slate-700 hover:shadow-md transition-all">
                    <div className="w-9 h-9 bg-gradient-to-br from-green-500 to-green-600 rounded-lg flex items-center justify-center mb-2 mx-auto">
                      <Icon name="Download" size={18} className="text-white" />
                    </div>
                    <p className="font-bold text-xs text-slate-900 dark:text-slate-50 mb-1">Export</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-400">Download code</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Canvas Content with Pan/Zoom Transform */}
        <div
          className="absolute top-1/2 left-1/2"
          style={transformStyle}
        >
          {/* Artboard - Main working area */}
          <div 
            className="absolute top-1/2 left-1/2 bg-white dark:bg-slate-800 shadow-2xl border border-slate-200 dark:border-slate-700"
            style={{
              width: '1920px',
              height: '1080px',
              transform: 'translate(-50%, -50%)'
            }}
          >
            {/* Artboard Label */}
            <div className="absolute -top-8 left-0 text-xs text-muted-foreground font-medium">
              Artboard • 1920 × 1080
            </div>
            
            {/* Render Elements */}
            {elements?.map(renderElement)}
          </div>
        </div>

        {/* Artemis Canvas Integration - Hidden for now, will be visible later */}
        {/* <div className="absolute inset-0 pointer-events-none opacity-0">
          <ArtemisCanvas />
        </div> */}
      </div>

      {/* Canvas Info */}
      <div className="absolute bottom-4 right-4 bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-800 dark:to-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-4 py-2.5 shadow-lg pointer-events-none z-10">
        <div className="flex items-center gap-4 text-xs">
          <span className="text-slate-600 dark:text-slate-400">Elements: <span className="font-semibold text-blue-600 dark:text-blue-400">{elements?.length}</span></span>
          <span className="w-px h-4 bg-slate-300 dark:bg-slate-600"></span>
          <span className="text-slate-600 dark:text-slate-400">Selected: <span className="font-semibold text-purple-600 dark:text-purple-400">{selectedElements?.length}</span></span>
          <span className="w-px h-4 bg-slate-300 dark:bg-slate-600"></span>
          <span className="text-slate-600 dark:text-slate-400">Zoom: <span className="font-semibold text-green-600 dark:text-green-400">{zoomLevel}%</span></span>
          <span className="w-px h-4 bg-slate-300 dark:bg-slate-600"></span>
          <div className="flex items-center gap-1.5 px-2 py-1 bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/20 dark:border-emerald-500/30 rounded-md">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span className="font-semibold text-emerald-700 dark:text-emerald-300">Artemis Core Ready</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DesignCanvas;