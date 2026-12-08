/**
 * Visual Editor with Live Browser
 * Phase 12: Universal Canvas & DOM Interceptor
 * 
 * Main editor page with CanvasBrowser integration
 */

import { useState, useRef, useEffect } from 'react';
import { Save, Eye, Sparkles, Code, Paintbrush, Grid, MousePointer2, Magnet } from 'lucide-react';
import CanvasBrowser from '../../components/CanvasBrowser';
import DOMTreeViewer from '../../components/DOMTreeViewer';
import ElementGizmo from '../../components/ElementGizmo';
import StyleInspector from '../../components/inspector/StyleInspector';
import GridOverlay from '../../components/GridOverlay';

interface DOMNode {
  id: string;
  tag: string;
  classes: string[];
  attributes: Record<string, string>;
  text: string;
  bounds: DOMRect;
  visible: boolean;
  children: DOMNode[];
  computedStyles?: Record<string, string>; // Add this for inspector
}

const VisualEditorLive = () => {
  const [domTree, setDOMTree] = useState<DOMNode | null>(null);
  const [selectedElement, setSelectedElement] = useState<any>(null);
  const [hoveredElement, setHoveredElement] = useState<any>(null);
  const [iframeRect, setIframeRect] = useState<DOMRect | null>(null);
  const [activeRightPanel, setActiveRightPanel] = useState<'tree' | 'style'>('style');
  
  // UX Controls - All OFF by default
  const [showGrid, setShowGrid] = useState(false);
  const [showSmartGuides, setShowSmartGuides] = useState(false);
  const [highlightHover, setHighlightHover] = useState(false);
  const [showHelpers, setShowHelpers] = useState(false);

  const canvasBrowserRef = useRef<any>(null);
  const iframeContainerRef = useRef<HTMLDivElement>(null);

  // Update iframe rect on resize
  useEffect(() => {
    // Phase 15.5: Better sizing sync
    const updateIframeRect = () => {
      if (iframeContainerRef.current) {
        const iframe = iframeContainerRef.current.querySelector('iframe');
        if (iframe) {
          setIframeRect(iframe.getBoundingClientRect());
        }
      }
    };

    updateIframeRect();
    window.addEventListener('resize', updateIframeRect);
    window.addEventListener('scroll', updateIframeRect);
    
    // Also listen for iframe load if possible
    
    const interval = setInterval(updateIframeRect, 200); // Faster polling for smoother overlay

    return () => {
      window.removeEventListener('resize', updateIframeRect);
      window.removeEventListener('scroll', updateIframeRect);
      clearInterval(interval);
    };
  }, []);

  // Handle DOM tree update from iframe
  const handleDOMTreeUpdate = (tree: DOMNode) => {
    console.log('📦 DOM Tree updated:', tree);
    setDOMTree(tree);
  };

  // Handle element selection from iframe
  const handleElementSelected = (element: any) => {
    console.log('✅ Element selected:', element);
    setSelectedElement(element);
  };

  // Handle element hover from iframe
  const handleElementHovered = (element: any) => {
    setHoveredElement(element);
  };

  // Handle node selection from tree viewer
  const handleTreeNodeSelect = (node: DOMNode) => {
    console.log('🎯 Tree node selected:', node);
    
    // Send command to iframe to select this element
    const canvasBrowser = canvasBrowserRef.current as any;
    if (canvasBrowser?.selectElement) {
      canvasBrowser.selectElement(node.id);
    }

    setSelectedElement({
      id: node.id,
      tag: node.tag,
      classes: node.classes,
      bounds: node.bounds,
      text: node.text
    });
  };

  // Handle node hover from tree viewer
  const handleTreeNodeHover = (node: DOMNode | null) => {
    if (node) {
      setHoveredElement({
        id: node.id,
        tag: node.tag,
        classes: node.classes,
        bounds: node.bounds
      });

      // Highlight in iframe
      const canvasBrowser = canvasBrowserRef.current as any;
      if (canvasBrowser?.sendCommand) {
        canvasBrowser.sendCommand('highlight-element', { id: node.id });
      }
    } else {
      setHoveredElement(null);
      
      // Remove highlight
      const canvasBrowser = canvasBrowserRef.current as any;
      if (canvasBrowser?.sendCommand) {
        canvasBrowser.sendCommand('remove-highlight');
      }
    }
  };

  // Handle resize from gizmo
  const handleResize = (width: number, height: number) => {
    if (!selectedElement) return;

    console.log('🔧 Resizing element:', selectedElement.id, width, height);

    // Send style update to iframe - just width/height for now
    const canvasBrowser = canvasBrowserRef.current as any;
    if (canvasBrowser?.updateElementStyle) {
      canvasBrowser.updateElementStyle(selectedElement.id, {
        width: `${width}px`,
        height: `${height}px`
      });
    }

    // Update local state immediately for smooth gizmo feedback
    setSelectedElement({
      ...selectedElement,
      bounds: {
        ...selectedElement.bounds,
        width,
        height
      }
    });
  };

  // Handle resize end - request updated DOM tree to sync real bounds
  const handleResizeEnd = () => {
    console.log('✅ Resize ended, requesting DOM tree update');
    
    const canvasBrowser = canvasBrowserRef.current as any;
    if (canvasBrowser?.requestDOMTree) {
      canvasBrowser.requestDOMTree();
    }
  };

  return (
    <div className="h-screen flex flex-col bg-gray-900 text-white overflow-hidden">
      {/* Top Toolbar */}
      <div className="h-14 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold">🎯 Artemis Live Browser</h1>
          <span className="px-2 py-1 bg-purple-600 text-xs rounded font-medium">
            Phase 12
          </span>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          <button
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded transition-colors flex items-center gap-2 text-sm"
          >
            <Save className="w-4 h-4" />
            Save
          </button>

          <button
            className="px-3 py-1.5 bg-blue-700 hover:bg-blue-600 rounded transition-colors flex items-center gap-2 text-sm"
          >
            <Eye className="w-4 h-4" />
            Preview
          </button>

          <button
            className="px-4 py-1.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 rounded transition-all flex items-center gap-2 text-sm font-medium"
          >
            <Sparkles className="w-4 h-4" />
            Export Code
          </button>

          <div className="w-px h-6 bg-gray-700" />
          
          {/* Master Toggle */}
          <button
            onClick={() => {
              const newState = !showHelpers;
              setShowHelpers(newState);
              setShowGrid(newState);
              setHighlightHover(newState);
            }}
            className={`
              px-3 py-1.5 rounded transition-colors flex items-center gap-2 text-sm font-medium
              ${showHelpers ? 'bg-green-600 text-white' : 'bg-gray-700 hover:bg-gray-600 text-gray-300'}
            `}
            title="Toggle All Helpers (H)"
          >
            {showHelpers ? '👁️ ON' : '👁️‍🗨️ OFF'}
          </button>
          
          <div className="w-px h-6 bg-gray-700" />
          
          <div className="flex bg-gray-700 rounded p-1 gap-1">
             {/* Grid Toggle */}
             <button
              onClick={() => setShowGrid(!showGrid)}
              className={`
                p-1.5 rounded transition-colors
                ${showGrid ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-600'}
              `}
              title="Toggle Grid (G)"
            >
              <Grid className="w-4 h-4" />
            </button>
            
            {/* Smart Guides Toggle */}
            <button
              onClick={() => setShowSmartGuides(!showSmartGuides)}
              className={`
                 p-1.5 rounded transition-colors
                ${showSmartGuides ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-600'}
              `}
              title="Smart Guides"
            >
              <Magnet className="w-4 h-4" />
            </button>
            
            {/* Hover Highlight Toggle */}
            <button
              onClick={() => setHighlightHover(!highlightHover)}
              className={`
                 p-1.5 rounded transition-colors
                ${highlightHover ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white hover:bg-gray-600'}
              `}
              title="Highlight Hover"
            >
              <MousePointer2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex bg-gray-700 rounded p-1">
             <button
              onClick={() => setActiveRightPanel('tree')}
              className={`
                px-3 py-1.5 rounded transition-colors flex items-center gap-2 text-sm
                ${activeRightPanel === 'tree' ? 'bg-blue-600' : 'hover:bg-gray-600'}
              `}
              title="DOM Tree"
            >
              <Code className="w-4 h-4" />
            </button>
            <button
              onClick={() => setActiveRightPanel('style')}
              className={`
                px-3 py-1.5 rounded transition-colors flex items-center gap-2 text-sm
                ${activeRightPanel === 'style' ? 'bg-blue-600' : 'hover:bg-gray-600'}
              `}
              title="Style Inspector"
            >
              <Paintbrush className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Center: Canvas Browser */}
        <div ref={iframeContainerRef} className="flex-1 flex flex-col relative bg-gray-950 overflow-auto">
          {showGrid && <GridOverlay visible={true} />}
          <CanvasBrowser
            ref={canvasBrowserRef}
            onDOMTreeUpdate={handleDOMTreeUpdate}
            onElementSelected={handleElementSelected}
            onElementHovered={handleElementHovered}
          />
        </div>

        {/* Right Panel: DOM Tree / Style Inspector */}
        <div className="w-80 border-l border-gray-700 bg-gray-800 flex flex-col">
          {activeRightPanel === 'tree' ? (
            <DOMTreeViewer
              tree={domTree}
              selectedId={selectedElement?.id}
              onSelectNode={handleTreeNodeSelect}
              onHoverNode={handleTreeNodeHover}
            />
          ) : (
            <StyleInspector
              selectedElement={selectedElement}
              onUpdateStyle={(id, prop, val) => {
                 const canvasBrowser = canvasBrowserRef.current as any;
                 if (canvasBrowser?.updateElementStyle) {
                   canvasBrowser.updateElementStyle(id, { [prop]: val });
                 }
              }}
              onUpdateText={(id, text) => {
                 const canvasBrowser = canvasBrowserRef.current as any;
                 if (canvasBrowser?.sendCommand) {
                   canvasBrowser.sendCommand('update-element-text', { id, text });
                 }
              }}
              onUpdateClasses={(id, classes) => {
                 const canvasBrowser = canvasBrowserRef.current as any;
                 if (canvasBrowser?.sendCommand) {
                   canvasBrowser.sendCommand('update-element-classes', { id, classes });
                 }
              }}
            />
          )}
        </div>
      </div>

      {/* Element Gizmo Overlay */}
      <ElementGizmo
        selectedElement={selectedElement}
        hoveredElement={highlightHover ? hoveredElement : null}
        iframeRect={iframeRect}
        onResize={handleResize}
        onResizeEnd={handleResizeEnd}
      />

      {/* Status Bar */}
      <div className="h-8 bg-gray-800 border-t border-gray-700 flex items-center justify-between px-4 text-xs text-gray-400">
        <div className="flex items-center gap-4">
          {selectedElement && (
            <>
              <span>
                Selected: <span className="text-blue-400 font-mono">{selectedElement.tag}</span>
              </span>
              {selectedElement.classes.length > 0 && (
                <span className="text-green-400 font-mono">
                  .{selectedElement.classes.join('.')}
                </span>
              )}
              <span>
                {Math.round(selectedElement.bounds.width)} × {Math.round(selectedElement.bounds.height)}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-4">
          {domTree && (
            <span>
              {countNodes(domTree)} elements in DOM
            </span>
          )}
          <span className="text-green-500">● Live</span>
        </div>
      </div>
    </div>
  );
};

// Helper: Count total nodes in tree
function countNodes(node: DOMNode): number {
  return 1 + (node.children?.reduce((sum, child) => sum + countNodes(child), 0) || 0);
}

export default VisualEditorLive;
