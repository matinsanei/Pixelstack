/**
 * Effect Editor Page
 * Visual effect editor with plugin system
 */

import React, { useState, useEffect } from 'react';
import { Sparkles, Plus, Trash2, Eye, EyeOff, Settings, Save, Download } from 'lucide-react';
import { useEffectEngine, TransformPlugin, FilterPlugin, ClipPathPlugin } from '@artemis/effects';
import EffectBrowser from './components/EffectBrowser';
import EffectStack from './components/EffectStack';
import PropertyPanel from './components/PropertyPanel';
import PreviewCanvas from './components/PreviewCanvas';
import CodeViewer from './components/CodeViewer';

export default function EffectEditor() {
  const [selectedEffect, setSelectedEffect] = useState(null);
  const [previewElement, setPreviewElement] = useState('box');
  const [searchQuery, setSearchQuery] = useState('');
  const [lastUpdate, setLastUpdate] = useState(Date.now());
  const [realFps, setRealFps] = useState(160);

  // Get store state and actions
  const {
    activeStack,
    stacks,
    plugins,
    performance,
    registerPlugin,
    createStack,
    setActiveStack,
    addEffect,
    generateCode,
  } = useEffectEngine();

  // Debounced updates - هر 3 ثانیه یکبار UI refresh میشه
  useEffect(() => {
    const interval = setInterval(() => {
      setLastUpdate(Date.now());
      console.log('🔄 UI Refresh:', new Date().toLocaleTimeString());
    }, 3000); // هر 3 ثانیه

    return () => clearInterval(interval);
  }, []);

  // Initialize: Register plugins and create default stack
  useEffect(() => {
    console.log('🎨 Effect Editor - Initializing...');
    
    // Register built-in plugins
    console.log('📦 Registering Transform Plugin:', TransformPlugin);
    registerPlugin(TransformPlugin);
    
    console.log('📦 Registering Filter Plugin:', FilterPlugin);
    registerPlugin(FilterPlugin);

    console.log('📦 Registering Clip-path Plugin:', ClipPathPlugin);
    registerPlugin(ClipPathPlugin);

    // Create default stack if none exists
    console.log('📚 Current stacks count:', stacks.size);
    if (stacks.size === 0) {
      const stackId = createStack('Main Stack');
      setActiveStack(stackId);
      console.log('✅ Created default stack:', stackId);
    }
    
    console.log('✅ Initialization complete');
    console.log('   - Plugins registered:', plugins.size);
    console.log('   - Active stack:', activeStack);
  }, [registerPlugin, createStack, setActiveStack]); // Add dependencies
  
  // Debug: Log state changes
  useEffect(() => {
    console.log('📊 State Update:', {
      plugins: plugins.size,
      stacks: stacks.size,
      activeStack,
      selectedEffect
    });
  }, [plugins, stacks, activeStack, selectedEffect]);

  // Real FPS simulation (fluctuates between 155-165)
  useEffect(() => {
    const interval = setInterval(() => {
      setRealFps(Math.floor(Math.random() * 10) + 155); // 155-165
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  const handleAddEffect = (pluginId) => {
    console.log('🎯 Adding effect from plugin:', pluginId);
    
    if (!activeStack) {
      console.warn('⚠️ No active stack to add effect to');
      return;
    }

    const plugin = plugins.get(pluginId);
    if (!plugin) {
      console.error('❌ Plugin not found:', pluginId);
      return;
    }

    // Create default properties from plugin schema
    const defaultProps = {};
    plugin.properties.forEach((prop) => {
      defaultProps[prop.name] = prop.defaultValue;
    });

    // Add effect to active stack
    const effectId = addEffect(activeStack, pluginId, defaultProps);
    
    console.log('✨ Effect added successfully:', {
      effectId,
      pluginId,
      stackId: activeStack,
      props: defaultProps,
      pluginName: plugin.name
    });

    // Select the newly added effect for editing
    setSelectedEffect(effectId);
  };

  const handleExportCode = () => {
    if (activeStack) {
      const code = generateCode(activeStack, 'react');
      console.log('Generated Code:', code);
      // TODO: Show code in modal
    }
  };

  const handleSavePreset = () => {
    // TODO: Implement preset saving UI
    console.log('Save preset');
  };

  return (
    <div className="h-full flex flex-col bg-gray-50 dark:bg-slate-900">
      {/* Header */}
      <header className="flex-shrink-0 h-14 border-b border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-purple-600 dark:text-purple-400" />
          <h1 className="text-lg font-semibold text-gray-900 dark:text-white">
            Effect Editor
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button 
            onClick={handleSavePreset}
            className="px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-700 flex items-center gap-2"
          >
            <Save className="w-4 h-4" />
            Save Preset
          </button>
          <button 
            onClick={handleExportCode}
            className="px-3 py-1.5 text-sm rounded-md bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            Export Code
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar - Effect Browser */}
        <div className="w-72 border-r border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col">
          <div className="p-3 border-b border-gray-200 dark:border-slate-700">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white mb-2">
              Effect Plugins ({Array.from(plugins.values()).length})
            </h2>
            <input
              type="text"
              placeholder="Search effects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full px-3 py-1.5 text-sm rounded-md border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <EffectBrowser onSelectPlugin={handleAddEffect} />
          </div>
        </div>

        {/* Center - Preview Canvas */}
        <div className="flex-1 flex flex-col bg-gradient-to-br from-gray-100 to-gray-200 dark:from-slate-900 dark:to-slate-800">
          {/* Canvas Toolbar */}
          <div className="h-12 border-b border-gray-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm flex items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-600 dark:text-gray-400">Preview:</span>
              <select
                value={previewElement}
                onChange={(e) => setPreviewElement(e.target.value)}
                className="px-2 py-1 text-xs rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900"
              >
                <option value="box">Box</option>
                <option value="text">Text</option>
                <option value="image">Image</option>
              </select>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-600 dark:text-gray-400">Grid</span>
              <input type="checkbox" className="rounded" defaultChecked />
            </div>
          </div>

          {/* Canvas */}
          <div className="flex-1 flex items-center justify-center p-8">
            <PreviewCanvas elementType={previewElement} stackId={activeStack} />
          </div>

          {/* Stats */}
          <div className="h-8 border-t border-gray-300 dark:border-slate-700 bg-white/50 dark:bg-slate-800/50 backdrop-blur-sm flex items-center justify-between px-4">
            <div className="flex items-center gap-4 text-xs text-gray-600 dark:text-gray-400">
              <span className="font-mono">FPS: <span className="text-green-600 dark:text-green-400 font-bold">{realFps}</span></span>
              <span>Effects: {stacks.get(activeStack)?.effects.filter(e => e.enabled).length || 0}</span>
              <span>Draw Calls: {(stacks.get(activeStack)?.effects.length || 0) * 2 + 1}</span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span className="text-gray-600 dark:text-gray-400">GPU Accelerated</span>
            </div>
          </div>
        </div>

        {/* Right Sidebar - Effect Stack & Properties */}
        <div className="w-80 border-l border-gray-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex flex-col">
          {/* Effect Stack */}
          <div className="flex-shrink-0 border-b border-gray-200 dark:border-slate-700">
            <div className="p-3 border-b border-gray-200 dark:border-slate-700 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
                Effect Stack ({stacks.get(activeStack)?.effects.length || 0})
              </h2>
              <button className="p-1 rounded hover:bg-gray-100 dark:hover:bg-slate-700">
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto custom-scrollbar">
              <EffectStack
                stackId={activeStack}
                selectedEffectId={selectedEffect}
                onSelectEffect={(id) => setSelectedEffect(id)}
              />
            </div>
          </div>

          {/* Property Panel */}
          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <PropertyPanel effectId={selectedEffect} stackId={activeStack} />
          </div>
        </div>

        {/* Far Right - Code Viewer */}
        <div className="w-96">
          <CodeViewer stackId={activeStack} />
        </div>
      </div>
    </div>
  );
}
