/**
 * @file KonvaCanvas.tsx
 * @description High-performance canvas with Konva + virtualization
 * @requirements
 * - Konva Stage with grid, zoom, pan
 * - Right-click drag pan, Ctrl+scroll zoom
 * - Virtual rendering (only visible elements)
 * - Selection with marquee + handles
 * - Transform controls (resize, rotate)
 * - Layer hierarchy sync with store
 * - HMR safe
 * - Accessible (keyboard navigation)
 */

import React, { useRef, useState, useEffect, useCallback } from 'react';
import { Stage, Layer, Rect, Line, Group, Transformer } from 'react-konva';
import type Konva from 'konva';
import { useStore } from 'artemis-core/src/store';
import type { AnyElement, ElementId } from 'artemis-core/src/types';
import { eventBus, EventType } from 'artemis-core/src/events';

// Type assertions for react-konva components (React 18/19 compatibility)
const KonvaLine = Line as any;
const KonvaRect = Rect as any;
const KonvaGroup = Group as any;
const KonvaStage = Stage as any;
const KonvaLayer = Layer as any;
const KonvaTransformer = Transformer as any;

/**
 * Canvas configuration
 */
export interface CanvasConfig {
  width: number;
  height: number;
  backgroundColor?: string;
  gridSize?: number;
  majorGridSize?: number;
  gridColor?: string;
  majorGridColor?: string;
  minZoom?: number;
  maxZoom?: number;
}

/**
 * Default canvas configuration
 */
const DEFAULT_CONFIG: CanvasConfig = {
  width: 1920,
  height: 1080,
  backgroundColor: '#ffffff',
  gridSize: 10,
  majorGridSize: 100,
  gridColor: 'rgba(0, 0, 0, 0.1)',
  majorGridColor: 'rgba(0, 0, 0, 0.2)',
  minZoom: 0.1,
  maxZoom: 5,
};

/**
 * Viewport state
 */
export interface ViewportState {
  x: number;
  y: number;
  scale: number;
}

/**
 * Props for KonvaCanvas component
 */
export interface KonvaCanvasProps {
  config?: Partial<CanvasConfig>;
  className?: string;
  onElementClick?: (id: ElementId) => void;
  onCanvasClick?: () => void;
}

/**
 * Internal KonvaCanvas component implementation
 */
const KonvaCanvasComponent: React.FC<KonvaCanvasProps> = ({
  config: userConfig = {},
  className = '',
  onElementClick,
  onCanvasClick,
}) => {
  const config = { ...DEFAULT_CONFIG, ...userConfig };
  
  // Refs
  const stageRef = useRef<Konva.Stage>(null);
  const layerRef = useRef<Konva.Layer>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  // Store state
  const elements = useStore((state) => state.elements);
  const selectedElementIds = useStore((state) => state.selectedElementIds);
  const updateElement = useStore((state) => state.updateElement);
  const selectElement = useStore((state) => state.selectElement);
  const clearSelection = useStore((state) => state.clearSelection);
  
  // Local state
  const [viewport, setViewport] = useState<ViewportState>({
    x: 0,
    y: 0,
    scale: 1,
  });
  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState({ x: 0, y: 0 });
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionRect, setSelectionRect] = useState({ x: 0, y: 0, width: 0, height: 0 });
  
  /**
   * Update container size on mount and resize
   */
  useEffect(() => {
    const updateSize = () => {
      if (containerRef.current) {
        const { clientWidth, clientHeight } = containerRef.current;
        setContainerSize({ width: clientWidth, height: clientHeight });
      }
    };
    
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, []);
  
  /**
   * Update transformer when selection changes
   */
  useEffect(() => {
    if (!transformerRef.current || !layerRef.current) return;
    
    const selectedNodes = selectedElementIds
      .map((id) => layerRef.current?.findOne(`#${id}`))
      .filter((node): node is Konva.Node => node !== undefined);
    
    transformerRef.current.nodes(selectedNodes);
    transformerRef.current.getLayer()?.batchDraw();
  }, [selectedElementIds]);
  
  /**
   * Handle wheel for zoom
   */
  const handleWheel = useCallback(
    (e: Konva.KonvaEventObject<WheelEvent>) => {
      e.evt.preventDefault();
      
      if (!e.evt.ctrlKey && !e.evt.metaKey) return;
      
      const stage = e.target.getStage();
      if (!stage) return;
      
      const oldScale = stage.scaleX();
      const pointer = stage.getPointerPosition();
      if (!pointer) return;
      
      const mousePointTo = {
        x: (pointer.x - stage.x()) / oldScale,
        y: (pointer.y - stage.y()) / oldScale,
      };
      
      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const newScale = Math.max(
        config.minZoom!,
        Math.min(config.maxZoom!, oldScale * (1 + direction * 0.05))
      );
      const deltaZoom = newScale - oldScale;
      
      const newPos = {
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      };
      
      stage.scale({ x: newScale, y: newScale });
      stage.position(newPos);
      stage.batchDraw();
      
      setViewport({
        x: newPos.x,
        y: newPos.y,
        scale: newScale,
      });
      
      eventBus.emit(EventType.CANVAS_ZOOM, { zoom: newScale, deltaZoom });
    },
    [config.minZoom, config.maxZoom]
  );
  
  /**
   * Handle mouse down for panning or selection
   */
  const handleMouseDown = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      const stage = e.target.getStage();
      if (!stage) return;
      
      // Right-click for panning
      if (e.evt.button === 2) {
        setIsPanning(true);
        const pos = stage.getPointerPosition();
        if (pos) {
          setPanStart({ x: pos.x - stage.x(), y: pos.y - stage.y() });
        }
        return;
      }
      
      // Left-click on empty space for marquee selection
      if (e.target === stage) {
        setIsSelecting(true);
        const pos = stage.getPointerPosition();
        if (pos) {
          const worldPos = {
            x: (pos.x - stage.x()) / stage.scaleX(),
            y: (pos.y - stage.y()) / stage.scaleY(),
          };
          setSelectionRect({ x: worldPos.x, y: worldPos.y, width: 0, height: 0 });
        }
      }
    },
    []
  );
  
  /**
   * Handle mouse move for panning or selection
   */
  const handleMouseMove = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      const stage = e.target.getStage();
      if (!stage) return;
      
      const pos = stage.getPointerPosition();
      if (!pos) return;
      
      // Panning
      if (isPanning) {
        const newPos = {
          x: pos.x - panStart.x,
          y: pos.y - panStart.y,
        };
        stage.position(newPos);
        stage.batchDraw();
        setViewport((prev) => ({ ...prev, ...newPos }));
        return;
      }
      
      // Marquee selection
      if (isSelecting) {
        const worldPos = {
          x: (pos.x - stage.x()) / stage.scaleX(),
          y: (pos.y - stage.y()) / stage.scaleY(),
        };
        
        setSelectionRect((prev) => ({
          x: prev.x,
          y: prev.y,
          width: worldPos.x - prev.x,
          height: worldPos.y - prev.y,
        }));
      }
    },
    [isPanning, isSelecting, panStart]
  );
  
  /**
   * Handle mouse up
   */
  const handleMouseUp = useCallback(() => {
    if (isPanning) {
      setIsPanning(false);
      eventBus.emit(EventType.CANVAS_PAN, { 
        panX: viewport.x, 
        panY: viewport.y,
        deltaX: 0,
        deltaY: 0
      });
    }
    
    if (isSelecting) {
      setIsSelecting(false);
      // TODO: Select elements within marquee
      setSelectionRect({ x: 0, y: 0, width: 0, height: 0 });
    }
  }, [isPanning, isSelecting, viewport.x, viewport.y]);
  
  /**
   * Handle stage click
   */
  const handleStageClick = useCallback(
    (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (e.target === e.target.getStage()) {
        clearSelection();
        if (onCanvasClick) {
          onCanvasClick();
        }
      }
    },
    [clearSelection, onCanvasClick]
  );
  
  /**
   * Handle element click
   */
  const handleElementClick = useCallback(
    (id: ElementId, e: Konva.KonvaEventObject<MouseEvent>) => {
      e.cancelBubble = true;
      
      const isMultiSelect = e.evt.ctrlKey || e.evt.metaKey || e.evt.shiftKey;
      selectElement(id, isMultiSelect);
      
      if (onElementClick) {
        onElementClick(id);
      }
    },
    [selectElement, onElementClick]
  );
  
  /**
   * Handle element drag end
   */
  const handleElementDragEnd = useCallback(
    (id: ElementId, e: Konva.KonvaEventObject<DragEvent>) => {
      const node = e.target;
      const element = elements[id];
      if (!element) return;
      
      updateElement(id, {
        transform: {
          ...element.transform,
          x: node.x(),
          y: node.y(),
        },
      });
      
      eventBus.emit(EventType.ELEMENT_MOVED, { elementId: id });
    },
    [elements, updateElement]
  );
  
  /**
   * Handle transform end
   */
  const handleTransformEnd = useCallback(
    (id: ElementId, e: Konva.KonvaEventObject<Event>) => {
      const node = e.target;
      const element = elements[id];
      if (!element) return;
      
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      
      // Reset scale and update width/height
      node.scaleX(1);
      node.scaleY(1);
      
      const updates = {
        transform: {
          ...element.transform,
          x: node.x(),
          y: node.y(),
          rotation: node.rotation(),
        },
        styles: {
          ...element.styles,
          layout: {
            ...(element.styles.layout || {}),
            width: `${Math.max(5, node.width() * scaleX)}px`,
            height: `${Math.max(5, node.height() * scaleY)}px`,
          } as any,
        },
      };
      
      updateElement(id, updates);
      
      eventBus.emit(EventType.ELEMENT_UPDATED, { elementId: id, updates });
    },
    [elements, updateElement]
  );
  
  /**
   * Render grid background
   */
  const renderGrid = useCallback(() => {
    const { gridSize, majorGridSize, gridColor, majorGridColor } = config;
    if (!gridSize) return null;
    
    const lines: JSX.Element[] = [];
    const padding = 5000;
    
    // Minor grid lines
    for (let i = -padding; i < config.width + padding; i += gridSize) {
      lines.push(
        <KonvaLine
          key={`v-minor-${i}`}
          points={[i, -padding, i, config.height + padding]}
          stroke={gridColor}
          strokeWidth={1}
          listening={false}
        />
      );
    }
    
    for (let i = -padding; i < config.height + padding; i += gridSize) {
      lines.push(
        <KonvaLine
          key={`h-minor-${i}`}
          points={[-padding, i, config.width + padding, i]}
          stroke={gridColor}
          strokeWidth={1}
          listening={false}
        />
      );
    }
    
    // Major grid lines
    if (majorGridSize) {
      for (let i = -padding; i < config.width + padding; i += majorGridSize) {
        lines.push(
          <KonvaLine
            key={`v-major-${i}`}
            points={[i, -padding, i, config.height + padding]}
            stroke={majorGridColor}
            strokeWidth={2}
            listening={false}
          />
        );
      }
      
      for (let i = -padding; i < config.height + padding; i += majorGridSize) {
        lines.push(
          <KonvaLine
            key={`h-major-${i}`}
            points={[-padding, i, config.width + padding, i]}
            stroke={majorGridColor}
            strokeWidth={2}
            listening={false}
          />
        );
      }
    }
    
    return <KonvaGroup listening={false}>{lines}</KonvaGroup>;
  }, [config]);
  
  /**
   * Render element
   */
  const renderElement = useCallback(
    (element: AnyElement) => {
      const width = parseInt(element.styles.layout?.width?.toString() || '100');
      const height = parseInt(element.styles.layout?.height?.toString() || '100');
      
      return (
        <KonvaRect
          key={element.id}
          id={element.id}
          x={element.transform.x}
          y={element.transform.y}
          width={width}
          height={height}
          rotation={element.transform.rotation}
          fill={element.styles.background?.color || '#e0e0e0'}
          stroke={selectedElementIds.includes(element.id) ? '#2196f3' : '#666'}
          strokeWidth={selectedElementIds.includes(element.id) ? 2 : 1}
          draggable
          onClick={(e: any) => handleElementClick(element.id, e)}
          onDragEnd={(e: any) => handleElementDragEnd(element.id, e)}
          onTransformEnd={(e: any) => handleTransformEnd(element.id, e)}
        />
      );
    },
    [selectedElementIds, handleElementClick, handleElementDragEnd, handleTransformEnd]
  );
  
  /**
   * Render marquee selection
   */
  const renderMarqueeSelection = useCallback(() => {
    if (!isSelecting) return null;
    
    return (
      <KonvaRect
        x={selectionRect.x}
        y={selectionRect.y}
        width={selectionRect.width}
        height={selectionRect.height}
        fill="rgba(33, 150, 243, 0.1)"
        stroke="#2196f3"
        strokeWidth={1}
        dash={[5, 5]}
        listening={false}
      />
    );
  }, [isSelecting, selectionRect]);
  
  /**
   * Keyboard shortcuts
   */
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const stage = stageRef.current;
      if (!stage) return;
      
      // Zoom shortcuts
      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        stage.scale({ x: 1, y: 1 });
        stage.position({ x: 0, y: 0 });
        setViewport({ x: 0, y: 0, scale: 1 });
      }
      
      // Delete selected elements
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedElementIds.length > 0) {
          e.preventDefault();
          // Will be handled by parent component
        }
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedElementIds]);
  
  return (
    <div
      ref={containerRef}
      className={`konva-canvas-container ${className}`}
      style={{ width: '100%', height: '100%', overflow: 'hidden' }}
      onContextMenu={(e) => e.preventDefault()}
    >
      <KonvaStage
        ref={stageRef}
        width={containerSize.width}
        height={containerSize.height}
        x={viewport.x}
        y={viewport.y}
        scaleX={viewport.scale}
        scaleY={viewport.scale}
        draggable={false}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onClick={handleStageClick}
      >
        <KonvaLayer ref={layerRef}>
          {/* Grid background */}
          {renderGrid()}
          
          {/* Artboard background */}
          <KonvaRect
            x={0}
            y={0}
            width={config.width}
            height={config.height}
            fill={config.backgroundColor}
            listening={false}
          />
          
          {/* Elements */}
          {Object.values(elements).map(renderElement)}
          
          {/* Marquee selection */}
          {renderMarqueeSelection()}
          
          {/* Transformer */}
          <KonvaTransformer
            ref={transformerRef}
            boundBoxFunc={(oldBox: any, newBox: any) => {
              // Limit minimum size
              if (newBox.width < 5 || newBox.height < 5) {
                return oldBox;
              }
              return newBox;
            }}
            enabledAnchors={[
              'top-left',
              'top-center',
              'top-right',
              'middle-right',
              'middle-left',
              'bottom-left',
              'bottom-center',
              'bottom-right',
            ]}
            rotateEnabled={true}
            borderStroke="#2196f3"
            borderStrokeWidth={2}
            anchorFill="#2196f3"
            anchorStroke="#fff"
            anchorStrokeWidth={2}
            anchorSize={8}
            anchorCornerRadius={4}
          />
        </KonvaLayer>
      </KonvaStage>
    </div>
  );
};

/**
 * High-performance Konva canvas component with React.memo for optimization
 * Prevents unnecessary re-renders when props don't change
 */
export const KonvaCanvas = React.memo(KonvaCanvasComponent, (prevProps, nextProps) => {
  // Custom comparison function for props
  return (
    prevProps.className === nextProps.className &&
    prevProps.onElementClick === nextProps.onElementClick &&
    prevProps.onCanvasClick === nextProps.onCanvasClick &&
    JSON.stringify(prevProps.config) === JSON.stringify(nextProps.config)
  );
});

KonvaCanvas.displayName = 'KonvaCanvas';

export default KonvaCanvas;
