/**
 * Enhanced MainVisualEditor with Phase 11 Integration
 * Shows how to integrate all new components
 */

import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

// Existing components
import DesignCanvas from './components/DesignCanvas';
import ComponentLibrary from './components/ComponentLibrary';
import CanvasBrowser from '../../components/CanvasBrowser';

// Phase 11: New Components
import { useEditorStore } from '../../stores/editorStore';
import SmartGuides from '../../components/SmartGuides';
import DynamicPropertyInspector from '../../components/DynamicPropertyInspector';
import LogicBindingPanel from '../../components/LogicBindingPanel';
import PublishProgressOverlay from '../../components/PublishProgressOverlay';
import LivePreviewMirror from '../../components/LivePreviewMirror';

import { 
  Smartphone, Monitor, Tablet, Sparkles, Eye, Save
} from 'lucide-react';

const MainVisualEditorEnhanced = () => {
  useNavigate();

  // Zustand Store
  const {
    elements,
    selectedElements,
    snapping,
    inspectorOpen,
    inspectorElement,
    logicPanelOpen,
    publishStatus,
    livePreviewEnabled,
    hmrConnected,
    zoomLevel,
    gridVisible,
    deviceMode,
    selectElements,
    deleteElement,
    moveElement,
    resizeElement,
    undo,
    redo,
    canUndo,
    canRedo,
    enableSnapping,
    updateSnapGuides,
    openInspector,
    closeInspector,
    closeLogicPanel,
    publish,
    preview,
    saveCanvas,
    loadCanvas,
    toggleLivePreview,
    setZoom,
    toggleGrid,
    setDeviceMode,
  } = useEditorStore();

  // UI State
  const [leftPanelVisible] = useState(true);
  const [canvasOffset] = useState({ x: 0, y: 0 });
  const [containerSize] = useState({ width: 1920, height: 1080 });
  
  // Phase 12: View Mode (Design vs Live Browser)
  const [viewMode, setViewMode] = useState<'design' | 'browser'>('browser');

  // Load canvas state on mount
  useEffect(() => {
    loadCanvas();
  }, []);

  // Handle element selection
  const handleElementSelect = (elementIds: string[]) => {
    selectElements(elementIds);
    
    // Open inspector for single selection
    if (elementIds.length === 1) {
      const element = elements.find(el => el.id === elementIds[0]);
      if (element) {
        openInspector(element);
      }
    }
  };

  // Handle element move with snapping
  const handleElementMove = async (id: string, x: number, y: number) => {
    // Update snap guides during drag
    await updateSnapGuides(id, x, y);
    
    // Move element (snapping applied in store)
    await moveElement(id, x, y);
  };

  // Handle element resize
  const handleElementResize = async (id: string, width: number, height: number) => {
    await resizeElement(id, width, height);
  };

  // Handle element delete
  const handleElementDelete = async (id: string) => {
    await deleteElement(id);
  };

  // Handle canvas click - deselect elements
  const handleCanvasClick = () => {
    selectElements([]);
    closeInspector();
  };

  // Handle publish
  const handlePublish = async () => {
    await publish();
  };

  // Handle preview
  const handlePreview = async () => {
    await preview();
  };

  // Handle save
  const handleSave = async () => {
    await saveCanvas();
  };

  return (
    <div className="h-screen flex flex-col bg-gray-900 text-white overflow-hidden">
      {/* Top Toolbar */}
      <div className="h-14 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <h1 className="text-lg font-bold">Artemis Visual Editor</h1>
          
          {/* HMR Status */}
          {hmrConnected && (
            <div className="flex items-center gap-1 px-2 py-1 bg-green-950 border border-green-800 rounded text-xs text-green-400">
              <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
              HMR Connected
            </div>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {/* Undo/Redo */}
          <button
            onClick={undo}
            disabled={!canUndo}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors text-sm"
          >
            Undo
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed rounded transition-colors text-sm"
          >
            Redo
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Save */}
          <button
            onClick={handleSave}
            className="px-3 py-1.5 bg-gray-700 hover:bg-gray-600 rounded transition-colors flex items-center gap-2 text-sm"
          >
            <Save className="w-4 h-4" />
            Save
          </button>

          {/* Preview */}
          <button
            onClick={handlePreview}
            className="px-3 py-1.5 bg-blue-700 hover:bg-blue-600 rounded transition-colors flex items-center gap-2 text-sm"
          >
            <Eye className="w-4 h-4" />
            Preview
          </button>

          {/* Publish */}
          <button
            onClick={handlePublish}
            className="px-4 py-1.5 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 rounded transition-all flex items-center gap-2 text-sm font-medium"
          >
            <Sparkles className="w-4 h-4" />
            Publish
          </button>

          <div className="w-px h-6 bg-gray-700" />

          {/* Live Preview Toggle */}
          <button
            onClick={toggleLivePreview}
            className={`
              px-3 py-1.5 rounded transition-all flex items-center gap-2 text-sm
              ${livePreviewEnabled 
                ? 'bg-green-600 hover:bg-green-700' 
                : 'bg-gray-700 hover:bg-gray-600'
              }
            `}
          >
            <Monitor className="w-4 h-4" />
            Live Mirror
          </button>
          
          <div className="w-px h-6 bg-gray-700 mx-2" />
          
          {/* Phase 12: Mode Switcher */}
          <div className="flex items-center bg-gray-700 rounded p-1">
            <button
              onClick={() => setViewMode('design')}
              className={`
                px-3 py-1 rounded text-xs font-medium transition-colors
                ${viewMode === 'design' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}
              `}
            >
              Design
            </button>
            <button
              onClick={() => setViewMode('browser')}
              className={`
                px-3 py-1 rounded text-xs font-medium transition-colors
                ${viewMode === 'browser' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}
              `}
            >
              Live Browser
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Component Library */}
        {leftPanelVisible && (
          <div className="w-64 bg-gray-800 border-r border-gray-700 overflow-y-auto">
            <ComponentLibrary 
              onComponentDrag={(component: any) => {
                // Handle component drag from library
                console.log('Component dragged:', component);
              }}
              onClose={() => {
                // Handle library close if needed
              }}
            />
          </div>
        )}

        {/* Center: Canvas Area */}
        <div className="flex-1 flex flex-col relative">
          {/* Canvas Controls */}
          <div className="h-12 bg-gray-800 border-b border-gray-700 flex items-center justify-between px-4">
            <div className="flex items-center gap-2">
              {/* Zoom Control */}
              <button
                onClick={() => setZoom(Math.max(25, zoomLevel - 25))}
                className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded"
              >
                -
              </button>
              <span className="text-sm w-12 text-center">{zoomLevel}%</span>
              <button
                onClick={() => setZoom(Math.min(200, zoomLevel + 25))}
                className="px-2 py-1 bg-gray-700 hover:bg-gray-600 rounded"
              >
                +
              </button>

              {/* Grid Toggle */}
              <button
                onClick={toggleGrid}
                className={`
                  px-3 py-1 rounded text-sm transition-colors
                  ${gridVisible ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}
                `}
              >
                Grid
              </button>

              {/* Snap Toggle */}
              <button
                onClick={() => enableSnapping(!snapping.enabled)}
                className={`
                  px-3 py-1 rounded text-sm transition-colors
                  ${snapping.enabled ? 'bg-blue-600' : 'bg-gray-700 hover:bg-gray-600'}
                `}
              >
                Snap
              </button>
            </div>

            {/* Device Mode */}
            <div className="flex items-center gap-1 bg-gray-700 rounded p-1">
              {[
                { mode: 'mobile', Icon: Smartphone },
                { mode: 'tablet', Icon: Tablet },
                { mode: 'desktop', Icon: Monitor },
              ].map(({ mode, Icon }) => (
                <button
                  key={mode}
                  onClick={() => setDeviceMode(mode as any)}
                  className={`
                    p-2 rounded transition-colors
                    ${deviceMode === mode ? 'bg-blue-600' : 'hover:bg-gray-600'}
                  `}
                >
                  <Icon className="w-4 h-4" />
                </button>
              ))}
            </div>
          </div>

          {/* Canvas */}
          <div className="flex-1 relative overflow-hidden bg-gray-900">
            {viewMode === 'browser' ? (
              <CanvasBrowser 
                onDOMTreeUpdate={(tree) => console.log('DOM Tree Updated:', tree)}
                onElementSelected={(el) => {
                  console.log('Selected from Browser:', el);
                  // Optionally sync with inspector here
                }}
              />
            ) : (
              <>
                <DesignCanvas
                  elements={elements as any}
                  selectedElements={selectedElements as any}
                  onElementSelect={handleElementSelect}
                  onElementMove={handleElementMove}
                  onElementResize={handleElementResize}
                  onElementDelete={handleElementDelete}
                  onCanvasClick={handleCanvasClick}
                  zoomLevel={zoomLevel}
                  onZoomChange={setZoom}
                  isGridVisible={gridVisible}
                  isSnapEnabled={snapping.enabled}
                />

                {/* Smart Guides Overlay */}
                <SmartGuides
                  guides={snapping.guides}
                  canvasOffset={canvasOffset}
                  scale={zoomLevel / 100}
                  containerWidth={containerSize.width}
                  containerHeight={containerSize.height}
                />
              </>
            )}
          </div>
        </div>

        {/* Right Panel: Live Preview (when enabled) */}
        {livePreviewEnabled && (
          <div className="w-1/2 border-l border-gray-700">
            <LivePreviewMirror previewUrl="http://localhost:3000" />
          </div>
        )}
      </div>

      {/* Property Inspector (Slide-in Panel) */}
      <DynamicPropertyInspector
        isOpen={inspectorOpen}
        element={inspectorElement}
        onClose={closeInspector}
      />

      {/* Logic Binding Panel (Modal) */}
      <LogicBindingPanel
        isOpen={logicPanelOpen}
        element={inspectorElement}
        onClose={closeLogicPanel}
      />

      {/* Publish Progress Overlay */}
      <PublishProgressOverlay
        status={publishStatus}
        onClose={() => {
          // Reset status handled by store
        }}
      />
    </div>
  );
};

export default MainVisualEditorEnhanced;
