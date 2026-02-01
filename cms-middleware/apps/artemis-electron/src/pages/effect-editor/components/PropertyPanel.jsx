/**
 * Property Panel Component
 * Edit effect properties
 */

import React from 'react';
import { Settings } from 'lucide-react';
import { useEffectEngine } from '@artemis/effects';

export default function PropertyPanel({ effectId, stackId }) {
  const { getStack, getPlugin, updateEffect } = useEffectEngine();
  
  if (!effectId || !stackId) {
    return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">
        <Settings className="w-12 h-12 mx-auto mb-3" />
        <p className="text-sm">No effect selected</p>
        <p className="text-xs mt-1">Select an effect to edit its properties</p>
      </div>
    );
  }

  const stack = getStack(stackId);
  const effect = stack?.effects.find((e) => e.id === effectId);
  
  if (!effect) {
    return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">
        <p className="text-sm">Effect not found</p>
      </div>
    );
  }

  const plugin = getPlugin(effect.pluginId);
  
  if (!plugin) {
    return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">
        <p className="text-sm">Plugin not found</p>
      </div>
    );
  }

  const handlePropertyChange = (propertyId, value) => {
    console.log('🎚️ Property changed:', {
      effectId,
      propertyId,
      value,
      pluginName: plugin.name
    });
    
    updateEffect(stackId, effectId, {
      properties: {
        ...effect.properties,
        [propertyId]: value,
      },
    });
  };

  const handleOpacityChange = (value) => {
    console.log('🎚️ Opacity changed:', {
      effectId,
      oldValue: effect.opacity,
      newValue: value
    });
    
    updateEffect(stackId, effectId, { opacity: value });
  };

  const handlePresetClick = (preset) => {
    console.log('🎨 Applying preset:', preset.name);
    
    updateEffect(stackId, effectId, {
      properties: {
        ...effect.properties,
        ...preset.values,
      },
    });
  };

  return (
    <div className="p-4 space-y-4">
      {/* Effect Info */}
      <div className="pb-3 border-b border-gray-200 dark:border-slate-700">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
          {plugin.name}
        </h3>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          {plugin.description}
        </p>
      </div>

      {/* Quick Presets */}
      {plugin.presets && plugin.presets.length > 0 && (
        <div className="pb-3 border-b border-gray-200 dark:border-slate-700">
          <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">
            Quick Presets
          </label>
          <div className="grid grid-cols-2 gap-2">
            {plugin.presets.map((preset) => (
              <button
                key={preset.name}
                onClick={() => handlePresetClick(preset)}
                className="px-2 py-1.5 text-xs rounded-md border border-gray-300 dark:border-slate-600 hover:bg-purple-50 dark:hover:bg-purple-900/20 hover:border-purple-400 dark:hover:border-purple-600 transition-colors text-gray-700 dark:text-gray-300"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Opacity Control */}
      <div>
        <label className="flex items-center justify-between text-xs font-medium text-gray-700 dark:text-gray-300 mb-1.5">
          <span>Opacity</span>
          <span className="text-gray-500 dark:text-gray-400">
            {Math.round(effect.opacity * 100)}%
          </span>
        </label>
        <input
          type="range"
          min="0"
          max="1"
          step="0.01"
          value={effect.opacity}
          onChange={(e) => handleOpacityChange(parseFloat(e.target.value))}
          className="w-full h-2 bg-gray-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-600"
        />
      </div>

      {/* Properties */}
      <div className="space-y-3">
        {plugin.properties.map((property) => {
          const currentValue = effect.properties[property.id] ?? property.value;
          
          // Check conditional visibility
          if (property.visibleWhen) {
            const conditionMet = Object.entries(property.visibleWhen).every(
              ([key, value]) => effect.properties[key] === value
            );
            if (!conditionMet) return null;
          }
          
          return (
            <div key={property.id} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  {property.name}
                </label>
                <span className="text-xs text-gray-500 dark:text-gray-400 font-mono">
                  {typeof currentValue === 'number' ? currentValue.toFixed(property.step < 1 ? 1 : 0) : currentValue}
                  {property.unit || ''}
                </span>
              </div>

              {(property.type === 'range' || property.type === 'number') && (
                <input
                  type="range"
                  min={property.min}
                  max={property.max}
                  step={property.step || 1}
                  value={currentValue}
                  onChange={(e) => handlePropertyChange(property.id, parseFloat(e.target.value))}
                  className="w-full h-2 bg-gray-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-purple-600"
                />
              )}

              {property.type === 'select' && (
                <select
                  value={currentValue}
                  onChange={(e) => handlePropertyChange(property.id, e.target.value)}
                  className="w-full px-2 py-1.5 text-xs rounded border border-gray-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-gray-900 dark:text-white"
                >
                  {property.options?.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              )}

              {property.type === 'color' && (
                <input
                  type="color"
                  value={currentValue}
                  onChange={(e) => handlePropertyChange(property.id, e.target.value)}
                  className="w-full h-8 rounded border border-gray-300 dark:border-slate-600"
                />
              )}

              {property.type === 'checkbox' && (
                <input
                  type="checkbox"
                  checked={currentValue}
                  onChange={(e) => handlePropertyChange(property.id, e.target.checked)}
                  className="rounded border-gray-300 dark:border-slate-600 text-purple-600"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
