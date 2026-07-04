/**
 * Property Panel - Enhanced with Editable Properties
 * Edit node properties with sliders, color pickers, and inputs
 */

import React, { useState, useCallback } from 'react';
import { Settings, Info, Sliders, Palette, Hash } from 'lucide-react';

export default function PropertyPanel({ selectedNode, onUpdateNode }) {
  const [localProperties, setLocalProperties] = useState({});

  const handlePropertyChange = useCallback((propertyName, value) => {
    setLocalProperties(prev => ({
      ...prev,
      [propertyName]: value,
    }));

    // Update node in parent
    if (onUpdateNode && selectedNode) {
      onUpdateNode(selectedNode.id, {
        ...selectedNode.data.properties,
        [propertyName]: value,
      });
    }
  }, [selectedNode, onUpdateNode]);

  if (!selectedNode) {
    return (
      <div className="p-6 h-full flex items-center justify-center">
        <div className="text-center text-slate-500">
          <Settings className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p className="text-sm font-medium">No node selected</p>
          <p className="text-xs mt-1.5 text-slate-600">
            Click a node on the canvas to edit its properties
          </p>
        </div>
      </div>
    );
  }

  const properties = selectedNode.data?.properties || {};
  const nodeType = selectedNode.type;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-4 border-b border-slate-700 bg-slate-800/50 flex-shrink-0">
        <div className="flex items-center gap-2 mb-1">
          <Settings className="w-4 h-4 text-purple-400" />
          <h3 className="text-sm font-semibold text-white">Node Properties</h3>
        </div>
        <div className="text-xs text-slate-400">
          {selectedNode.data?.label || selectedNode.type}
        </div>
      </div>

      {/* Properties */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4" style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 #1e293b' }}>
        {/* Basic Info */}
        <div className="space-y-3">
          <div className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Basic Info</div>
          
          {/* Node ID */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Node ID
            </label>
            <input
              type="text"
              value={selectedNode.id}
              readOnly
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-600 bg-slate-900 text-slate-500 font-mono"
            />
          </div>

          {/* Node Type */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Type
            </label>
            <input
              type="text"
              value={selectedNode.type}
              readOnly
              className="w-full px-3 py-2 text-xs rounded-md border border-slate-600 bg-slate-900 text-slate-500 capitalize"
            />
          </div>

          {/* Position */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Position
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">X</label>
                <input
                  type="number"
                  value={Math.round(selectedNode.position.x)}
                  readOnly
                  className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-600 bg-slate-900 text-slate-500 font-mono"
                />
              </div>
              <div>
                <label className="block text-[10px] text-slate-500 mb-1">Y</label>
                <input
                  type="number"
                  value={Math.round(selectedNode.position.y)}
                  readOnly
                  className="w-full px-2 py-1.5 text-xs rounded-md border border-slate-600 bg-slate-900 text-slate-500 font-mono"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Custom Properties */}
        {nodeType === 'color' && (
          <div className="space-y-3 pt-3 border-t border-slate-700">
            <div className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 text-purple-400" />
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Color Properties</div>
            </div>

            {/* Red */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-400">Red</label>
                <span className="text-xs text-slate-500 font-mono">
                  {(localProperties.r ?? properties.r ?? 1).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={localProperties.r ?? properties.r ?? 1}
                onChange={(e) => handlePropertyChange('r', parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-red-500"
              />
            </div>

            {/* Green */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-400">Green</label>
                <span className="text-xs text-slate-500 font-mono">
                  {(localProperties.g ?? properties.g ?? 0).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={localProperties.g ?? properties.g ?? 0}
                onChange={(e) => handlePropertyChange('g', parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-green-500"
              />
            </div>

            {/* Blue */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-400">Blue</label>
                <span className="text-xs text-slate-500 font-mono">
                  {(localProperties.b ?? properties.b ?? 0).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={localProperties.b ?? properties.b ?? 0}
                onChange={(e) => handlePropertyChange('b', parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
              />
            </div>

            {/* Alpha */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-medium text-slate-400">Alpha</label>
                <span className="text-xs text-slate-500 font-mono">
                  {(localProperties.a ?? properties.a ?? 1).toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={localProperties.a ?? properties.a ?? 1}
                onChange={(e) => handlePropertyChange('a', parseFloat(e.target.value))}
                className="w-full h-2 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-500"
              />
            </div>

            {/* Color Preview */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">Preview</label>
              <div
                className="w-full h-12 rounded-md border-2 border-slate-600"
                style={{
                  backgroundColor: `rgba(${
                    Math.round((localProperties.r ?? properties.r ?? 1) * 255)
                  }, ${
                    Math.round((localProperties.g ?? properties.g ?? 0) * 255)
                  }, ${
                    Math.round((localProperties.b ?? properties.b ?? 0) * 255)
                  }, ${
                    localProperties.a ?? properties.a ?? 1
                  })`
                }}
              />
            </div>
          </div>
        )}

        {/* Math Node Properties */}
        {(nodeType === 'add' || nodeType === 'multiply' || nodeType === 'subtract' || nodeType === 'divide') && (
          <div className="space-y-3 pt-3 border-t border-slate-700">
            <div className="flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5 text-green-400" />
              <div className="text-xs font-semibold text-slate-300 uppercase tracking-wide">Operation</div>
            </div>

            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-md">
              <div className="text-xs text-green-300">
                <p className="font-medium mb-1">
                  {nodeType === 'add' && 'Addition: A + B'}
                  {nodeType === 'subtract' && 'Subtraction: A - B'}
                  {nodeType === 'multiply' && 'Multiplication: A × B'}
                  {nodeType === 'divide' && 'Division: A ÷ B'}
                </p>
                <p className="text-[10px] text-green-300/80">
                  Connect input values to perform the operation
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Info */}
        <div className="pt-3 border-t border-slate-700">
          <div className="flex items-start gap-2 p-3 bg-blue-500/10 border border-blue-500/20 rounded-md">
            <Info className="w-3.5 h-3.5 text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-blue-300">
              <p className="font-medium mb-1">Node Properties</p>
              <p className="text-[10px] text-blue-300/80 leading-relaxed">
                Adjust properties using the controls above. Changes are applied in real-time to the shader.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
