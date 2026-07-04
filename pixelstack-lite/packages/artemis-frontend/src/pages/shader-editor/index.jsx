/**
 * Shader Editor - Main Page (Final)
 * Clean, professional layout with editable properties
 */

import React, { useState, useCallback } from 'react';
import { Sparkles, Save, Download, Grid3x3, Zap, Settings, Code2, Eye } from 'lucide-react';
import NodeCanvas from './components/NodeCanvas';
import NodeLibrary from './components/NodeLibrary';
import ShaderPreview from './components/ShaderPreview';
import CodeViewer from './components/CodeViewer';
import PropertyPanel from './components/PropertyPanel';
import PresetLibrary from './components/PresetLibrary';
import shaderPresets from './utils/shaderPresets';

export default function ShaderEditor() {
  const [selectedNode, setSelectedNode] = useState(null);
  const [shaderCode, setShaderCode] = useState('');
  const [previewShape, setPreviewShape] = useState('plane');
  const [showGrid, setShowGrid] = useState(true);
  const [activeTab, setActiveTab] = useState('preview');
  const canvasRef = React.useRef(null);

  const handleLoadPreset = useCallback((presetId) => {
    const preset = shaderPresets.find(p => p.id === presetId);
    if (preset && canvasRef.current) {
      canvasRef.current.loadPreset(preset);
    }
  }, []);

  const handleExport = useCallback(() => {
    console.log('Exporting shader:', shaderCode);
  }, [shaderCode]);

  const handleSave = useCallback(() => {
    console.log('Saving shader graph');
  }, []);

  return (
    <div className="h-full flex flex-col bg-slate-900">
      {/* Header */}
      <header className="flex-shrink-0 h-14 border-b border-slate-700 bg-slate-800 flex items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <Sparkles className="w-5 h-5 text-purple-400" />
          <h1 className="text-lg font-semibold text-white">Shader Editor</h1>
          <span className="text-xs text-slate-400">Visual Node-Based GLSL Editor</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowGrid(!showGrid)}
            className={`px-3 py-1.5 text-sm rounded-md border ${
              showGrid 
                ? 'border-purple-500 bg-purple-500/20 text-purple-300' 
                : 'border-slate-600 text-slate-300'
            } hover:bg-slate-700 flex items-center gap-2 transition-colors`}
          >
            <Grid3x3 className="w-4 h-4" />
            Grid
          </button>

          <div className="w-px h-6 bg-slate-600 mx-1" />

          <button
            onClick={handleSave}
            className="px-3 py-1.5 text-sm rounded-md border border-slate-600 hover:bg-slate-700 text-slate-300 flex items-center gap-2 transition-colors"
          >
            <Save className="w-4 h-4" />
            Save
          </button>

          <button
            onClick={handleExport}
            className="px-3 py-1.5 text-sm rounded-md bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-2 transition-colors"
          >
            <Download className="w-4 h-4" />
            Export
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar */}
        <div className="w-64 border-r border-slate-700 bg-slate-800 flex flex-col overflow-hidden">
          <div className="p-3 border-b border-slate-700 flex-shrink-0">
            <h2 className="text-sm font-semibold text-white mb-1">Node Library</h2>
            <p className="text-xs text-slate-400">Drag nodes to canvas</p>
          </div>
          <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 #1e293b' }}>
            <NodeLibrary />
          </div>
          <div className="flex-shrink-0">
            <PresetLibrary onLoadPreset={handleLoadPreset} />
          </div>
        </div>

        {/* Center - Canvas */}
        <div className="flex-1 flex flex-col bg-slate-900 min-w-0">
          <div className="flex-1 relative">
            <NodeCanvas
              ref={canvasRef}
              showGrid={showGrid}
              onNodeSelect={setSelectedNode}
              onCodeGenerate={setShaderCode}
            />
          </div>

          {/* Stats Bar */}
          <div className="h-8 border-t border-slate-700 bg-slate-800/90 backdrop-blur-sm flex items-center justify-between px-4 flex-shrink-0">
            <div className="flex items-center gap-4 text-xs text-slate-400">
              <span className="font-mono">
                Nodes: <span className="text-purple-400 font-bold">0</span>
              </span>
              <span>
                Connections: <span className="text-purple-400 font-bold">0</span>
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <Zap className="w-3 h-3 text-green-400" />
              <span className="text-slate-400">Real-time Compilation</span>
            </div>
          </div>
        </div>

        {/* Right Sidebar - Tabs */}
        <div className="w-[420px] border-l border-slate-700 bg-slate-800 flex flex-col overflow-hidden">
          {/* Tab Headers */}
          <div className="flex-shrink-0 border-b border-slate-700 bg-slate-800/50 flex">
            <button
              onClick={() => setActiveTab('preview')}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                activeTab === 'preview'
                  ? 'border-purple-500 text-purple-300 bg-slate-900/30'
                  : 'border-transparent text-slate-400 hover:text-slate-300 hover:bg-slate-900/20'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Eye className="w-4 h-4" />
                Preview
              </div>
            </button>
            <button
              onClick={() => setActiveTab('properties')}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                activeTab === 'properties'
                  ? 'border-purple-500 text-purple-300 bg-slate-900/30'
                  : 'border-transparent text-slate-400 hover:text-slate-300 hover:bg-slate-900/20'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Settings className="w-4 h-4" />
                Properties
              </div>
            </button>
            <button
              onClick={() => setActiveTab('code')}
              className={`flex-1 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                activeTab === 'code'
                  ? 'border-purple-500 text-purple-300 bg-slate-900/30'
                  : 'border-transparent text-slate-400 hover:text-slate-300 hover:bg-slate-900/20'
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <Code2 className="w-4 h-4" />
                Code
              </div>
            </button>
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-hidden flex flex-col min-h-0">
            {activeTab === 'preview' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-slate-700 flex items-center justify-between bg-slate-800/50 flex-shrink-0">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                    <h3 className="text-sm font-semibold text-white">Live Preview</h3>
                  </div>
                  <select
                    value={previewShape}
                    onChange={(e) => setPreviewShape(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-md border border-slate-600 bg-slate-900 text-slate-300 hover:border-slate-500 transition-colors"
                  >
                    <option value="plane">Plane</option>
                    <option value="sphere">Sphere</option>
                    <option value="cube">Cube</option>
                  </select>
                </div>
                <div className="flex-1 bg-slate-900 relative">
                  <ShaderPreview shaderCode={shaderCode} shape={previewShape} />
                </div>
                <div className="p-4 border-t border-slate-700 bg-slate-800/30 flex-shrink-0">
                  <div className="text-xs text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Shape:</span>
                      <span className="text-slate-300 font-medium capitalize">{previewShape}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Rendering:</span>
                      <span className="text-green-400 font-medium">WebGL</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'properties' && (
              <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 #1e293b' }}>
                <PropertyPanel 
                  selectedNode={selectedNode}
                  onUpdateNode={(nodeId, properties) => {
                    if (canvasRef.current) {
                      canvasRef.current.updateNodeProperties(nodeId, properties);
                    }
                  }}
                />
              </div>
            )}

            {activeTab === 'code' && (
              <div className="flex-1 flex flex-col overflow-hidden">
                <CodeViewer code={shaderCode} />
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
