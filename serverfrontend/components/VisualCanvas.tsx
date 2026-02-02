/**
 * @fileoverview Visual Canvas with Rulers, Grid, and Spacing Overlays
 * @module components/VisualCanvas
 * 
 * Interactive canvas with Tailwind 4px grid system, rulers, and spacing visualizer
 */

import React, { useState, useRef, useEffect } from 'react';
import type { Element as CanvasElement } from '../types/canvas';

interface VisualCanvasProps {
  elements: CanvasElement[];
  selectedElementId: string | null;
  onSelectElement: (id: string) => void;
  onUpdateElement: (id: string, updates: Partial<CanvasElement>) => void;
}

export function VisualCanvas({ elements, selectedElementId, onSelectElement, onUpdateElement }: VisualCanvasProps) {
  const [showGrid, setShowGrid] = useState(true);
  const [showRulers, setShowRulers] = useState(true);
  const [showSpacing, setShowSpacing] = useState(true);
  const [hoveredElementId, setHoveredElementId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(100);
  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedElement = elements.find(el => el.id === selectedElementId);
  const hoveredElement = elements.find(el => el.id === hoveredElementId);

  return (
    <div className="flex-1 bg-gray-900 relative overflow-hidden">
      {/* Toolbar */}
      <div className="absolute top-4 left-1/2 transform -translate-x-1/2 z-20 bg-gray-800 rounded-lg shadow-xl border border-gray-700 px-4 py-2 flex items-center gap-4">
        {/* Zoom Controls */}
        <div className="flex items-center gap-2 border-r border-gray-700 pr-4">
          <button
            onClick={() => setZoom(Math.max(50, zoom - 10))}
            className="p-2 hover:bg-gray-700 rounded transition-colors"
            title="Zoom Out"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
            </svg>
          </button>
          <span className="text-sm font-medium min-w-[60px] text-center">{zoom}%</span>
          <button
            onClick={() => setZoom(Math.min(200, zoom + 10))}
            className="p-2 hover:bg-gray-700 rounded transition-colors"
            title="Zoom In"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
            </svg>
          </button>
          <button
            onClick={() => setZoom(100)}
            className="text-xs text-gray-400 hover:text-gray-300 px-2 py-1 hover:bg-gray-700 rounded transition-colors"
          >
            Reset
          </button>
        </div>

        {/* View Toggles */}
        <div className="flex items-center gap-2">
          <ToggleButton
            label="Grid"
            active={showGrid}
            onClick={() => setShowGrid(!showGrid)}
            icon="⊞"
          />
          <ToggleButton
            label="Rulers"
            active={showRulers}
            onClick={() => setShowRulers(!showRulers)}
            icon="📏"
          />
          <ToggleButton
            label="Spacing"
            active={showSpacing}
            onClick={() => setShowSpacing(!showSpacing)}
            icon="↔"
          />
        </div>
      </div>

      {/* Canvas Container */}
      <div className="relative w-full h-full overflow-auto">
        {/* Horizontal Ruler */}
        {showRulers && (
          <div className="absolute top-0 left-0 right-0 h-8 bg-gray-850 border-b border-gray-700 z-10 flex items-end">
            {Array.from({ length: 200 }, (_, i) => i * 50).map(pos => (
              <div
                key={pos}
                className="absolute bottom-0 flex flex-col items-center"
                style={{ left: `${pos * zoom / 100}px` }}
              >
                <div className="h-3 w-px bg-gray-600" />
                <span className="text-[9px] text-gray-500 mt-0.5">{pos}</span>
              </div>
            ))}
          </div>
        )}

        {/* Vertical Ruler */}
        {showRulers && (
          <div className="absolute top-0 left-0 bottom-0 w-8 bg-gray-850 border-r border-gray-700 z-10 flex justify-end">
            {Array.from({ length: 200 }, (_, i) => i * 50).map(pos => (
              <div
                key={pos}
                className="absolute left-0 flex items-center"
                style={{ top: `${pos * zoom / 100}px` }}
              >
                <div className="w-3 h-px bg-gray-600" />
                <span className="text-[9px] text-gray-500 ml-0.5 -rotate-90 origin-left">{pos}</span>
              </div>
            ))}
          </div>
        )}

        {/* Main Canvas */}
        <div
          ref={canvasRef}
          className="relative"
          style={{
            marginLeft: showRulers ? '32px' : '0',
            marginTop: showRulers ? '32px' : '0',
            minWidth: '1920px',
            minHeight: '1080px',
            transform: `scale(${zoom / 100})`,
            transformOrigin: 'top left'
          }}
        >
          {/* Grid Overlay */}
          {showGrid && (
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                backgroundImage: `
                  linear-gradient(to right, rgba(59, 130, 246, 0.1) 1px, transparent 1px),
                  linear-gradient(to bottom, rgba(59, 130, 246, 0.1) 1px, transparent 1px)
                `,
                backgroundSize: '4px 4px' // Tailwind 1 unit = 4px
              }}
            />
          )}

          {/* Elements */}
          {elements.map(element => (
            <div
              key={element.id}
              onClick={() => onSelectElement(element.id)}
              onMouseEnter={() => setHoveredElementId(element.id)}
              onMouseLeave={() => setHoveredElementId(null)}
              className={`absolute cursor-pointer transition-all ${
                selectedElementId === element.id ? 'ring-2 ring-blue-500' : ''
              } ${
                hoveredElementId === element.id ? 'ring-2 ring-blue-300 ring-opacity-50' : ''
              }`}
              style={{
                left: `${element.position?.left || 0}px`,
                top: `${element.position?.top || 0}px`,
                width: `${element.size?.width || 200}px`,
                height: `${element.size?.height || 100}px`,
                ...element.styles
              }}
            >
              <RenderElement element={element} />

              {/* Spacing Overlay (shown on hover) */}
              {showSpacing && hoveredElementId === element.id && (
                <SpacingOverlay element={element} />
              )}
            </div>
          ))}

          {/* Selection Info */}
          {selectedElement && (
            <div className="absolute -top-8 left-0 bg-blue-600 text-white px-3 py-1 rounded text-xs font-medium">
              {selectedElement.type} • {selectedElement.size?.width}x{selectedElement.size?.height}
            </div>
          )}
        </div>
      </div>

      {/* Empty State */}
      {elements.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="text-center text-gray-600">
            <svg className="w-24 h-24 mx-auto mb-4 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
            <p className="text-lg font-medium">Empty Canvas</p>
            <p className="text-sm mt-2">Drag components from the library to start designing</p>
          </div>
        </div>
      )}
    </div>
  );
}

// Helper Components
function ToggleButton({ label, active, onClick, icon }: { label: string; active: boolean; onClick: () => void; icon: string }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
        active
          ? 'bg-blue-600 text-white'
          : 'bg-gray-700 text-gray-400 hover:bg-gray-600 hover:text-gray-300'
      }`}
    >
      <span className="mr-1.5">{icon}</span>
      {label}
    </button>
  );
}

function RenderElement({ element }: { element: CanvasElement }) {
  switch (element.type) {
    case 'button':
      return (
        <button className="w-full h-full bg-blue-600 text-white rounded font-medium hover:bg-blue-700 transition-colors">
          {element.props?.label || 'Button'}
        </button>
      );
    case 'text':
      return (
        <div className="w-full h-full flex items-center">
          {element.props?.content || 'Text Content'}
        </div>
      );
    case 'image':
      return (
        <div className="w-full h-full bg-gray-800 flex items-center justify-center text-gray-600">
          <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        </div>
      );
    case 'container':
      return (
        <div className="w-full h-full border-2 border-dashed border-gray-600 rounded flex items-center justify-center text-gray-600">
          Container
        </div>
      );
    default:
      return (
        <div className="w-full h-full bg-gray-800 border border-gray-700 rounded flex items-center justify-center text-gray-500">
          {element.type}
        </div>
      );
  }
}

function SpacingOverlay({ element }: { element: CanvasElement }) {
  const styles = element.styles || {};
  const padding = {
    top: styles.paddingTop || 0,
    right: styles.paddingRight || 0,
    bottom: styles.paddingBottom || 0,
    left: styles.paddingLeft || 0
  };
  const margin = {
    top: styles.marginTop || 0,
    right: styles.marginRight || 0,
    bottom: styles.marginBottom || 0,
    left: styles.marginLeft || 0
  };

  return (
    <>
      {/* Padding Overlay (Blue) */}
      {(padding.top > 0 || padding.right > 0 || padding.bottom > 0 || padding.left > 0) && (
        <div className="absolute inset-0 pointer-events-none">
          {padding.top > 0 && (
            <div
              className="absolute top-0 left-0 right-0 bg-blue-400 bg-opacity-20 border-t-2 border-blue-400"
              style={{ height: `${padding.top * 4}px` }}
            >
              <span className="text-[10px] text-blue-600 font-mono absolute top-0 left-1/2 transform -translate-x-1/2">
                {padding.top}
              </span>
            </div>
          )}
          {padding.right > 0 && (
            <div
              className="absolute top-0 right-0 bottom-0 bg-blue-400 bg-opacity-20 border-r-2 border-blue-400"
              style={{ width: `${padding.right * 4}px` }}
            >
              <span className="text-[10px] text-blue-600 font-mono absolute top-1/2 right-0 transform -translate-y-1/2 rotate-90">
                {padding.right}
              </span>
            </div>
          )}
          {padding.bottom > 0 && (
            <div
              className="absolute bottom-0 left-0 right-0 bg-blue-400 bg-opacity-20 border-b-2 border-blue-400"
              style={{ height: `${padding.bottom * 4}px` }}
            >
              <span className="text-[10px] text-blue-600 font-mono absolute bottom-0 left-1/2 transform -translate-x-1/2">
                {padding.bottom}
              </span>
            </div>
          )}
          {padding.left > 0 && (
            <div
              className="absolute top-0 left-0 bottom-0 bg-blue-400 bg-opacity-20 border-l-2 border-blue-400"
              style={{ width: `${padding.left * 4}px` }}
            >
              <span className="text-[10px] text-blue-600 font-mono absolute top-1/2 left-0 transform -translate-y-1/2 -rotate-90">
                {padding.left}
              </span>
            </div>
          )}
        </div>
      )}

      {/* Margin Overlay (Orange) - Outside element */}
      {(margin.top > 0 || margin.right > 0 || margin.bottom > 0 || margin.left > 0) && (
        <div className="absolute pointer-events-none" style={{
          top: `-${margin.top * 4}px`,
          right: `-${margin.right * 4}px`,
          bottom: `-${margin.bottom * 4}px`,
          left: `-${margin.left * 4}px`
        }}>
          {margin.top > 0 && (
            <div
              className="absolute top-0 left-0 right-0 bg-orange-400 bg-opacity-10 border-t-2 border-orange-400 border-dashed"
              style={{ height: `${margin.top * 4}px` }}
            >
              <span className="text-[10px] text-orange-600 font-mono absolute top-0 left-1/2 transform -translate-x-1/2">
                {margin.top}
              </span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
