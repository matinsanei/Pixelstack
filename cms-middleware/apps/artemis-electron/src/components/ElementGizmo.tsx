/**
 * Element Gizmo Overlay
 * Phase 12: Universal Canvas & DOM Interceptor
 * 
 * High-z-index overlay for element selection, highlighting, and resizing
 * Drawn on parent window (not inside iframe) to avoid iframe restrictions
 */

import { useState, useEffect, useRef } from 'react';
import { InteractionManager } from '../utils/InteractionManager';

interface ElementBounds {
  x: number;
  y: number;
  width: number;
  height: number;
  top: number;
  left: number;
  right: number;
  bottom: number;
}

interface SelectedElement {
  id: string;
  tag: string;
  classes: string[];
  bounds: ElementBounds;
  text?: string;
}

interface ElementGizmoProps {
  selectedElement: SelectedElement | null;
  hoveredElement: SelectedElement | null;
  iframeRect: DOMRect | null;
  onResizeStart?: () => void;
  onResize?: (width: number, height: number) => void;
  onResizeEnd?: () => void;
}

const ElementGizmo = ({
  selectedElement,
  hoveredElement,
  iframeRect,
  onResizeStart,
  onResize,
  onResizeEnd
}: ElementGizmoProps) => {
  const [isDragging, setIsDragging] = useState(false);
  const [dragHandle, setDragHandle] = useState<string | null>(null);
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const [startSize, setStartSize] = useState({ width: 0, height: 0 });
  
  // Ghost Dragging State
  const [ghostBounds, setGhostBounds] = useState<ElementBounds | null>(null);
  
  const overlayRef = useRef<HTMLDivElement>(null);

  // Handle resize drag start
  const handleResizeStart = (e: React.MouseEvent, handle: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!selectedElement) return;

    setIsDragging(true);
    setDragHandle(handle);
    setStartPos({ x: e.clientX, y: e.clientY });
    setStartSize({
      width: selectedElement.bounds.width,
      height: selectedElement.bounds.height
    });

    onResizeStart?.();
  };

  // Handle mouse move (resize) - Global event listener
  useEffect(() => {
    if (!isDragging || !dragHandle || !selectedElement) return;

    const handleMouseMove = (e: MouseEvent) => {
      e.preventDefault();
      
      const deltaX = e.clientX - startPos.x;
      const deltaY = e.clientY - startPos.y;

      let newWidth = startSize.width;
      let newHeight = startSize.height;

      // Calculate new dimensions based on handle
      switch (dragHandle) {
        case 'se': // Southeast - grow from top-left
          newWidth = startSize.width + deltaX;
          newHeight = startSize.height + deltaY;
          break;
        case 'sw': // Southwest - grow from top-right
          newWidth = startSize.width - deltaX;
          newHeight = startSize.height + deltaY;
          break;
        case 'ne': // Northeast - grow from bottom-left
          newWidth = startSize.width + deltaX;
          newHeight = startSize.height - deltaY;
          break;
        case 'nw': // Northwest - grow from bottom-right
          newWidth = startSize.width - deltaX;
          newHeight = startSize.height - deltaY;
          break;
      }

      // Apply Magnetic Snapping (Phase 15)
      const snapped = InteractionManager.snapDimensions(newWidth, newHeight);
      
      // Enforce minimum size
      const finalWidth = Math.max(20, snapped.width);
      const finalHeight = Math.max(20, snapped.height);

      // Calculate visual offset for ghost (how much the top-left corner moves)
      let ghostOffsetX = 0;
      let ghostOffsetY = 0;
      
      if (dragHandle.includes('w')) {
        // When resizing from left, element appears to move left
        ghostOffsetX = startSize.width - finalWidth;
      }
      if (dragHandle.includes('n')) {
        // When resizing from top, element appears to move up
        ghostOffsetY = startSize.height - finalHeight;
      }

      // Update Ghost State for visual feedback
      if (iframeRect) {
        setGhostBounds({
          x: selectedElement.bounds.x + ghostOffsetX,
          y: selectedElement.bounds.y + ghostOffsetY,
          width: finalWidth,
          height: finalHeight
        } as any);
      }

      // Send real update to parent
      onResize?.(finalWidth, finalHeight);
    };

    const handleMouseUp = (e: MouseEvent) => {
      e.preventDefault();
      setIsDragging(false);
      setDragHandle(null);
      setGhostBounds(null);
      onResizeEnd?.();
    };

    // Attach to document to capture events even when mouse leaves element
    document.addEventListener('mousemove', handleMouseMove, true);
    document.addEventListener('mouseup', handleMouseUp, true);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove, true);
      document.removeEventListener('mouseup', handleMouseUp, true);
    };
  }, [isDragging, dragHandle, startPos, startSize, selectedElement, onResize, onResizeEnd, iframeRect]);

  // Render selection box
  const renderSelectionBox = (element: SelectedElement, isSelected: boolean) => {
    // Phase 15.5: Fix Drag & Drop - Global Drag Shield
    // When dragging, we render a fixed full-screen div to capture all mouse events
    // This prevents the iframe from "swallowing" events if the mouse moves too fast
    
    // If dragging, use ghost bounds for visuals to ensure smoothness
    const currentBounds = (isSelected && isDragging && ghostBounds) 
      ? { ...element.bounds, ...ghostBounds } // Merge
      : element.bounds;
      
    const bounds = {
      x: (iframeRect?.left || 0) + currentBounds.x,
      y: (iframeRect?.top || 0) + currentBounds.y,
      width: currentBounds.width,
      height: currentBounds.height,
      top: (iframeRect?.top || 0) + currentBounds.y,
      left: (iframeRect?.left || 0) + currentBounds.x,
    }; // Simplify for render
    
    // const bounds = getAbsoluteBounds(element); // We construct manually above based on override
    if (bounds.width === 0) return null;

    return (
        <div
          key={element.id}
          className={`absolute pointer-events-none ${isSelected ? 'z-50' : 'z-40'}`}
          style={{
            top: bounds.top,
            left: bounds.left,
            width: bounds.width,
            height: bounds.height,
            border: isSelected ? '1px solid #3b82f6' : '1px solid #10b981', // Phase 15.5: Thinner border
            background: isSelected 
              ? 'rgba(59, 130, 246, 0.05)' 
              : 'rgba(16, 185, 129, 0.05)',
            transition: isDragging ? 'none' : 'all 0.1s cubic-bezier(0.16, 1, 0.3, 1)' // Quick ease-out
          }}
        >
          {/* Element Tag Label (Cleaner) */}
          {isSelected && (
            <div
            className={`
              absolute -top-6 left-0 px-1.5 py-0.5 text-[10px] font-mono rounded shadow-sm flex items-center gap-2
              bg-blue-600 text-white
            `}
            style={{
              // Reposition if close to top
              top: bounds.y < 30 ? '100%' : -24,
              marginTop: bounds.y < 30 ? 4 : 0
            }}
          >
            <span className="font-bold">{element.tag}</span>
            <span className="opacity-75">{InteractionManager.quantizeWidth(bounds.width)}</span>
          </div>
          )}

          {/* Resize Handles */}
          {isSelected && (
            <>
              {/* All 4 Corner Handles */}
              {['nw', 'ne', 'sw', 'se'].map(handle => (
                <div
                  key={handle}
                  className="absolute bg-white border-2 border-blue-600 shadow-lg pointer-events-auto z-10 hover:scale-125 transition-transform"
                  style={{
                    width: 12,
                    height: 12,
                    top: handle.includes('n') ? -6 : 'auto',
                    bottom: handle.includes('s') ? -6 : 'auto',
                    left: handle.includes('w') ? -6 : 'auto',
                    right: handle.includes('e') ? -6 : 'auto',
                    cursor: `${handle}-resize`,
                    borderRadius: 2
                  }}
                  onMouseDown={(e) => handleResizeStart(e, handle)}
                />
              ))}

              {/* LIVE Size Indicator */}
              <div className="absolute -bottom-8 right-0 px-2 py-0.5 text-xs font-mono bg-gray-900 text-white rounded shadow-lg border border-gray-700">
                {Math.round(bounds.width)} × {Math.round(bounds.height)}
              </div>
            </>
          )}
        </div>
    );
  };

  return (
    <div
      ref={overlayRef}
      className="fixed inset-0 pointer-events-none"
      style={{ zIndex: 9999 }}
    >
      {/* Global Drag Overlay - Captures all mouse events during resize */}
      {isDragging && (
        <div
          className="fixed inset-0 pointer-events-auto z-[10000]"
          style={{
            cursor: dragHandle ? `${dragHandle}-resize` : 'default',
            background: 'transparent'
          }}
        />
      )}

      {/* Hover Highlight (Green) */}
      {hoveredElement && hoveredElement.id !== selectedElement?.id && 
        renderSelectionBox(hoveredElement, false)
      }

      {/* Selection Highlight (Blue) with Resize Handles */}
      {selectedElement && renderSelectionBox(selectedElement, true)}
    </div>
  );
};

export default ElementGizmo;
