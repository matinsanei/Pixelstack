import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { Play, Code, Eye, Settings, Smartphone, Tablet, Monitor, Package, Sliders, Info } from 'lucide-react';
import { useStore } from 'artemis-core/src/store';
import PropsPanel from './components/PropsPanel';
import LivePreview from './components/LivePreview';
import CodeView from './components/CodeView';
import ComponentSelector, { sampleComponents } from './components/ComponentSelector';
import DeviceSelector from './components/DeviceSelector';

/**
 * Component Playground - Live preview with props editing
 * Month 4 Week 3-4 implementation
 */
export default function ComponentPlayground() {
  const [viewMode, setViewMode] = useState('preview'); // 'preview' | 'code' | 'split'
  const [selectedComponent, setSelectedComponent] = useState(null);
  const [componentProps, setComponentProps] = useState({});
  const [deviceMode, setDeviceMode] = useState('desktop'); // 'desktop' | 'tablet' | 'mobile'
  const [leftPanelTab, setLeftPanelTab] = useState('components'); // 'components' | 'props' | 'info'
  
  // Set default component on mount
  useEffect(() => {
    if (!selectedComponent && sampleComponents.length > 0) {
      const defaultComp = sampleComponents[0]; // Select first component (button)
      setSelectedComponent(defaultComp);
      setComponentProps(defaultComp.props || {});
    }
  }, [selectedComponent]);
  
  const elements = useStore((state) => state.elements);
  const selectedIds = useStore((state) => state.selectedElementIds);
  
  // Get selected component from store
  const activeComponent = useMemo(() => {
    if (selectedIds.length === 1) {
      return elements.get(selectedIds[0]);
    }
    return selectedComponent;
  }, [selectedIds, elements, selectedComponent]);

  // Handle prop changes with hot reload
  const handlePropChange = useCallback((propName, value) => {
    setComponentProps((prev) => ({
      ...prev,
      [propName]: value,
    }));
  }, []);

  // Handle component selection
  const handleComponentSelect = useCallback((component) => {
    setSelectedComponent(component);
    setComponentProps(component?.props || {});
    // Auto-switch to props tab when component selected
    setLeftPanelTab('props');
  }, []);

  return (
    <div className="flex h-screen bg-gray-50 dark:bg-gray-900">
      {/* Left Panel - Tabbed Interface */}
      <div className="w-80 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex-shrink-0 p-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white flex items-center gap-2">
            <Play className="w-5 h-5 text-blue-500" />
            Playground
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
            Build and preview components
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex-shrink-0 flex border-b border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-gray-850">
          <button
            onClick={() => setLeftPanelTab('components')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-all relative ${
              leftPanelTab === 'components'
                ? 'text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-800'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-750'
            }`}
          >
            <Package className="w-4 h-4 inline mr-2" />
            Components
            {leftPanelTab === 'components' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500"></div>
            )}
          </button>
          
          <button
            onClick={() => setLeftPanelTab('props')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-all relative ${
              leftPanelTab === 'props'
                ? 'text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-800'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-750'
            }`}
          >
            <Sliders className="w-4 h-4 inline mr-2" />
            Properties
            {leftPanelTab === 'props' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500"></div>
            )}
          </button>

          <button
            onClick={() => setLeftPanelTab('info')}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-all relative ${
              leftPanelTab === 'info'
                ? 'text-blue-600 dark:text-blue-400 bg-white dark:bg-gray-800'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white hover:bg-gray-100 dark:hover:bg-gray-750'
            }`}
          >
            <Info className="w-4 h-4 inline mr-2" />
            Info
            {leftPanelTab === 'info' && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500"></div>
            )}
          </button>
        </div>

        {/* Tab Content - Scrollable */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          {/* Components Tab */}
          {leftPanelTab === 'components' && (
            <div className="p-4">
              <ComponentSelector
                selectedComponent={activeComponent}
                onSelect={handleComponentSelect}
              />
            </div>
          )}

          {/* Props Tab */}
          {leftPanelTab === 'props' && (
            <div>
              {activeComponent ? (
                <PropsPanel
                  component={activeComponent}
                  props={componentProps}
                  onChange={handlePropChange}
                />
              ) : (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  <Sliders className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium mb-1">No Component Selected</p>
                  <p className="text-xs">Select a component to edit its properties</p>
                </div>
              )}
            </div>
          )}

          {/* Info Tab */}
          {leftPanelTab === 'info' && (
            <div className="p-6">
              {activeComponent ? (
                <div className="space-y-6">
                  {/* Component Header */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-2">
                      {activeComponent.name}
                    </h3>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      {activeComponent.metadata?.description || 'No description available'}
                    </p>
                  </div>

                  {/* Component Details */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-700">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Type</span>
                      <span className="text-sm text-gray-900 dark:text-white font-mono">{activeComponent.type}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-700">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Category</span>
                      <span className="text-sm text-gray-900 dark:text-white">{activeComponent.category}</span>
                    </div>
                    <div className="flex items-center justify-between py-2 border-b border-gray-200 dark:border-gray-700">
                      <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase">Props</span>
                      <span className="text-sm text-gray-900 dark:text-white">
                        {Object.keys(activeComponent.metadata?.props || {}).length} properties
                      </span>
                    </div>
                  </div>

                  {/* Usage Example */}
                  <div>
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">Usage</h4>
                    <div className="bg-gray-900 dark:bg-black rounded-lg p-4 text-xs font-mono text-gray-300 overflow-x-auto">
                      <div className="text-pink-400">&lt;{activeComponent.name}</div>
                      {Object.entries(activeComponent.props || {}).map(([key, value]) => (
                        <div key={key} className="ml-4">
                          <span className="text-purple-400">{key}</span>
                          <span className="text-white">=</span>
                          <span className="text-green-400">"{String(value)}"</span>
                        </div>
                      ))}
                      <div className="text-pink-400">/&gt;</div>
                    </div>
                  </div>

                  {/* Quick Actions */}
                  <div className="pt-4 space-y-2">
                    <button className="w-full px-4 py-2.5 bg-blue-500 hover:bg-blue-600 text-white text-sm font-medium rounded-lg transition-colors">
                      Add to Canvas
                    </button>
                    <button className="w-full px-4 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-900 dark:text-white text-sm font-medium rounded-lg transition-colors">
                      Export Code
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center text-gray-500 dark:text-gray-400">
                  <Info className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm font-medium mb-1">No Component Selected</p>
                  <p className="text-xs">Select a component to view details</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Main Content - Preview/Code View */}
      <div className="flex-1 flex flex-col">
        {/* Toolbar */}
        <div className="h-14 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between px-4">
          {/* View Mode Switcher */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode('preview')}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                viewMode === 'preview'
                  ? 'bg-blue-500 text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <Eye className="w-4 h-4 inline mr-1" />
              Preview
            </button>
            <button
              onClick={() => setViewMode('code')}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                viewMode === 'code'
                  ? 'bg-blue-500 text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              <Code className="w-4 h-4 inline mr-1" />
              Code
            </button>
            <button
              onClick={() => setViewMode('split')}
              className={`px-3 py-1.5 rounded text-sm font-medium transition-colors ${
                viewMode === 'split'
                  ? 'bg-blue-500 text-white'
                  : 'text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
              }`}
            >
              Split
            </button>
          </div>

          {/* Device Mode Selector */}
          <DeviceSelector
            deviceMode={deviceMode}
            onChange={setDeviceMode}
          />
        </div>

        {/* Preview/Code Content */}
        <div className="flex-1 overflow-hidden">
          {viewMode === 'preview' && (
            <LivePreview
              component={activeComponent}
              props={componentProps}
              deviceMode={deviceMode}
            />
          )}
          
          {viewMode === 'code' && (
            <CodeView
              component={activeComponent}
              props={componentProps}
            />
          )}
          
          {viewMode === 'split' && (
            <div className="flex h-full">
              <div className="flex-1 border-r border-gray-200 dark:border-gray-700">
                <LivePreview
                  component={activeComponent}
                  props={componentProps}
                  deviceMode={deviceMode}
                />
              </div>
              <div className="flex-1">
                <CodeView
                  component={activeComponent}
                  props={componentProps}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
