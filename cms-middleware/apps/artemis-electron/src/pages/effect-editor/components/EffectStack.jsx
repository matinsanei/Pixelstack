/**
 * Effect Stack Component
 * Display and manage effect stack
 */

import React from 'react';
import { GripVertical, Eye, EyeOff, Trash2, ChevronDown } from 'lucide-react';
import { useEffectEngine } from '@artemis/effects';

export default function EffectStack({ stackId, selectedEffectId, onSelectEffect }) {
  const { getStack, getPlugin, toggleEffect, removeEffect } = useEffectEngine();
  
  const stack = stackId ? getStack(stackId) : null;
  const effects = stack?.effects || [];

  const handleToggle = (e, effectId) => {
    e.stopPropagation();
    if (stackId) {
      const effect = effects.find(eff => eff.id === effectId);
      console.log('👁️ Toggle effect:', {
        effectId,
        currentState: effect?.enabled,
        newState: !effect?.enabled
      });
      toggleEffect(stackId, effectId);
    }
  };

  const handleRemove = (e, effectId) => {
    e.stopPropagation();
    if (stackId) {
      const effect = effects.find(eff => eff.id === effectId);
      console.log('🗑️ Removing effect:', {
        effectId,
        pluginId: effect?.pluginId
      });
      removeEffect(stackId, effectId);
      if (selectedEffectId === effectId) {
        onSelectEffect(null);
      }
    }
  };

  if (!stackId || effects.length === 0) {
    return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500 animate-fade-in">
        <p className="text-sm">No effects added yet</p>
        <p className="text-xs mt-1">Click on a plugin to add it</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-gray-200 dark:divide-slate-700">
      {effects.map((effect, index) => {
        const plugin = getPlugin(effect.pluginId);
        const pluginName = plugin?.name || 'Unknown Effect';
        
        return (
          <div
            key={effect.id}
            style={{ animationDelay: `${index * 50}ms` }}
            className={`p-3 hover:bg-gray-50 dark:hover:bg-slate-700/50 cursor-pointer transition-all duration-200 animate-slide-in ${
              selectedEffectId === effect.id ? 'bg-purple-50 dark:bg-purple-900/20 border-l-2 border-purple-600' : ''
            }`}
            onClick={() => onSelectEffect(effect.id)}
          >
            <div className="flex items-center gap-2">
              <button className="p-1 cursor-move hover:bg-gray-200 dark:hover:bg-slate-600 rounded">
                <GripVertical className="w-3 h-3 text-gray-400" />
              </button>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between">
                  <h4 className={`text-sm font-medium truncate ${
                    effect.enabled 
                      ? 'text-gray-900 dark:text-white' 
                      : 'text-gray-400 dark:text-gray-500 line-through'
                  }`}>
                    {pluginName}
                  </h4>
                  <ChevronDown className="w-3 h-3 text-gray-400" />
                </div>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  {Object.keys(effect.properties).length} properties
                </p>
                {effect.opacity < 1 && (
                  <span className="inline-block mt-1 text-xs text-gray-500">
                    {Math.round(effect.opacity * 100)}% opacity
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  onClick={(e) => handleToggle(e, effect.id)}
                  className="p-1 hover:bg-gray-200 dark:hover:bg-slate-600 rounded"
                  title={effect.enabled ? 'Disable effect' : 'Enable effect'}
                >
                  {effect.enabled ? (
                    <Eye className="w-3.5 h-3.5 text-green-600 dark:text-green-400" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-gray-400" />
                  )}
                </button>
                <button
                  onClick={(e) => handleRemove(e, effect.id)}
                  className="p-1 hover:bg-red-100 dark:hover:bg-red-900/30 rounded"
                  title="Remove effect"
                >
                  <Trash2 className="w-3.5 h-3.5 text-red-600 dark:text-red-400" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
