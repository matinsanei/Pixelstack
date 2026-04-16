'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { useMermaid } from '../hooks/useMermaid';
import { useGraphStore } from '../store/graphStore';
import { graphToMermaid } from '../lib/graph-to-mermaid';
import { Loader2, AlertCircle, RefreshCw } from 'lucide-react';

export function GraphCanvas() {
  const { graph, selectNode } = useGraphStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const isPanning = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  const diagram = graphToMermaid(graph);
  
  const { svgContent, isRendering, error, rerender } = useMermaid({
    diagram,
    containerId: 'graph-canvas',
  });

  // inject SVG و bind کردن event ها
  useEffect(() => {
    if (!containerRef.current || !svgContent) return;
    
    containerRef.current.innerHTML = svgContent;
    
    const svg = containerRef.current.querySelector('svg');
    if (!svg) return;

    // مهم: در ورژن 10.x ممکنه max-width روی svg تنظیم شده باشه
    svg.removeAttribute('width');
    svg.removeAttribute('height');
    svg.style.width = '100%';
    svg.style.height = '100%';
    svg.style.maxWidth = 'none';
    svg.style.overflow = 'visible';

    // bind کردن node click events
    // در mermaid 10.x class های node به شکل .node هستن
    const nodeElements = svg.querySelectorAll('.node');
    
    nodeElements.forEach((nodeEl) => {
      const el = nodeEl as SVGGElement;
      el.style.cursor = 'pointer';
      
      const handleClick = (e: Event) => {
        e.stopPropagation();
        
        // mermaid 10.x: id معمولاً به شکل "flowchart-{nodeId}-{number}" هست
        const rawId = el.id || '';
        const match = rawId.match(/^flowchart-(.+)-\d+$/);
        const nodeId = match ? match[1] : rawId;
        
        if (nodeId) selectNode(nodeId);
      };
      
      const handleMouseEnter = () => {
        el.style.filter = 'brightness(1.3) drop-shadow(0 0 10px rgba(167,139,250,0.6))';
        el.style.transition = 'filter 0.2s ease';
      };
      
      const handleMouseLeave = () => {
        el.style.filter = '';
      };
      
      el.addEventListener('click', handleClick);
      el.addEventListener('mouseenter', handleMouseEnter);
      el.addEventListener('mouseleave', handleMouseLeave);
    });

    // کلیک روی background برای deselect
    svg.addEventListener('click', () => selectNode(null));
    
  }, [svgContent, selectNode]);

  // zoom با scroll
  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const scaleFactor = e.deltaY > 0 ? 0.92 : 1.08;
    setZoom(prev => {
      const next = prev * scaleFactor;
      return Math.min(Math.max(next, 0.2), 4);
    });
  }, []);

  // pan با middle click یا alt+drag
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    const isMiddleClick = e.button === 1;
    const isAltDrag = e.button === 0 && e.altKey;
    
    if (isMiddleClick || isAltDrag) {
      isPanning.current = true;
      lastMouse.current = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    }
  }, []);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isPanning.current) return;
    const dx = e.clientX - lastMouse.current.x;
    const dy = e.clientY - lastMouse.current.y;
    setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
    lastMouse.current = { x: e.clientX, y: e.clientY };
  }, []);

  const handleMouseUp = useCallback(() => {
    isPanning.current = false;
  }, []);

  const resetView = useCallback(() => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  }, []);

  return (
    <div className="relative flex-1 overflow-hidden bg-[#0A0A0F]">
      {/* Dot grid background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          backgroundImage: 'radial-gradient(circle, #252540 1px, transparent 1px)',
          backgroundSize: '28px 28px',
          opacity: 0.4,
        }}
      />
      
      {/* Gradient overlay لبه‌ها */}
      <div
        className="absolute inset-0 pointer-events-none z-10"
        style={{
          background: `
            radial-gradient(ellipse at center, transparent 60%, #0A0A0F 100%)
          `,
        }}
      />

      {/* Canvas area */}
      <div
        className="absolute inset-0"
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        style={{ 
          cursor: isPanning.current ? 'grabbing' : 'default',
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            width: '100%',
            height: '100%',
            // فقط وقتی pan نمیکنیم transition داشته باشیم
            transition: isPanning.current ? 'none' : 'transform 0.05s ease-out',
          }}
        >
          {/* SVG output از mermaid */}
          <div
            ref={containerRef}
            className="w-full h-full"
            style={{
              // استایل‌های مربوط به mermaid output
              // در ورژن 10.x بعضی استایل‌ها باید override بشن
            }}
          />
        </div>
      </div>

      {/* Loading overlay */}
      {isRendering && (
        <div className="absolute inset-0 flex items-center justify-center z-20 bg-[#0A0A0F]/60 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <div className="w-12 h-12 rounded-full border-2 border-violet-500/20 border-t-violet-500 animate-spin" />
              <Loader2 className="w-5 h-5 text-violet-400 absolute inset-0 m-auto animate-pulse" />
            </div>
            <span className="text-xs text-slate-500">Rendering graph...</span>
          </div>
        </div>
      )}

      {/* Error overlay */}
      {error && !isRendering && (
        <div className="absolute inset-0 flex items-center justify-center z-20">
          <div className="flex flex-col items-center gap-4 p-8 rounded-2xl border border-red-500/20 bg-red-950/10 backdrop-blur-sm max-w-sm text-center">
            <div className="w-12 h-12 rounded-full bg-red-500/10 border border-red-500/20 flex items-center justify-center">
              <AlertCircle className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <p className="text-sm font-medium text-red-300 mb-1">Render Error</p>
              <p className="text-xs text-slate-500 leading-relaxed font-mono">{error}</p>
            </div>
            <button
              onClick={rerender}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/40 text-red-300 text-xs font-medium transition-all"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry Render
            </button>
          </div>
        </div>
      )}

      {/* Zoom controls */}
      <div className="absolute bottom-6 right-6 flex flex-col gap-1.5 z-30">
        <button
          onClick={() => setZoom(prev => Math.min(prev * 1.25, 4))}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#13131A]/90 backdrop-blur-sm border border-[#2A2A3A] hover:border-violet-500/40 text-slate-400 hover:text-violet-300 transition-all text-base font-light"
          title="Zoom In"
        >
          +
        </button>
        <button
          onClick={resetView}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#13131A]/90 backdrop-blur-sm border border-[#2A2A3A] hover:border-violet-500/40 text-slate-500 hover:text-violet-300 transition-all text-sm"
          title="Reset View"
        >
          ⊙
        </button>
        <button
          onClick={() => setZoom(prev => Math.max(prev * 0.8, 0.2))}
          className="w-8 h-8 flex items-center justify-center rounded-lg bg-[#13131A]/90 backdrop-blur-sm border border-[#2A2A3A] hover:border-violet-500/40 text-slate-400 hover:text-violet-300 transition-all text-base font-light"
          title="Zoom Out"
        >
          −
        </button>
      </div>

      {/* Zoom percentage */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-30">
        <span className="text-xs text-slate-600 bg-[#13131A]/80 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-[#2A2A3A]">
          {Math.round(zoom * 100)}%
        </span>
      </div>

      {/* Keyboard hint */}
      <div className="absolute bottom-6 left-6 z-30 flex items-center gap-3">
        <span className="text-xs text-slate-700">
          Scroll to zoom
        </span>
        <span className="text-slate-800">·</span>
        <span className="text-xs text-slate-700">
          Alt + Drag to pan
        </span>
      </div>
    </div>
  );
}
