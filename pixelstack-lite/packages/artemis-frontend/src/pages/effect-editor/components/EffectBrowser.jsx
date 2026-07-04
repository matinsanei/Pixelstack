/**
 * Effect Browser Component
 * Browse and select effect plugins
 */

import React, { useState } from 'react';
import { Sparkles, Filter, Wand2, Box, Zap, Play, Star } from 'lucide-react';
import { useEffectEngine } from '@artemis/effects';

const CATEGORY_ICONS = {
  transform: Box,
  filter: Filter,
  shader: Sparkles,
  particle: Zap,
  animation: Play,
  physics: Wand2,
  interaction: Zap,
};

const CATEGORY_COLORS = {
  transform: 'text-blue-600',
  filter: 'text-purple-600',
  shader: 'text-pink-600',
  particle: 'text-yellow-600',
  animation: 'text-green-600',
  physics: 'text-orange-600',
  interaction: 'text-red-600',
};

export default function EffectBrowser({ onSelectPlugin }) {
  const { getAllPlugins } = useEffectEngine();
  const [activeTab, setActiveTab] = useState('plugins'); // 'plugins' or 'presets'
  
  // Get all registered plugins
  const allPlugins = getAllPlugins();
  
  // Group plugins by category
  const categories = {};
  allPlugins.forEach((plugin) => {
    if (!categories[plugin.category]) {
      categories[plugin.category] = [];
    }
    categories[plugin.category].push(plugin);
  });

  // If no plugins registered, show message
  if (allPlugins.length === 0) {
    return (
      <div className="p-8 text-center">
        <Sparkles className="w-12 h-12 mx-auto text-gray-400 mb-3" />
        <p className="text-sm text-gray-600 dark:text-gray-400">
          No effect plugins available
        </p>
        <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
          Register plugins to get started
        </p>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col">
      {/* Tabs */}
      <div className="flex border-b border-gray-200 dark:border-slate-700">
        <button
          onClick={() => setActiveTab('plugins')}
          className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === 'plugins'
              ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-600 dark:border-purple-400'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <div className="flex items-center justify-center gap-1">
            <Sparkles className="w-3 h-3" />
            <span>Plugins ({allPlugins.length})</span>
          </div>
        </button>
        <button
          onClick={() => setActiveTab('presets')}
          className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
            activeTab === 'presets'
              ? 'text-purple-600 dark:text-purple-400 border-b-2 border-purple-600 dark:border-purple-400'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          <div className="flex items-center justify-center gap-1">
            <Star className="w-3 h-3" />
            <span>Presets</span>
          </div>
        </button>
      </div>

      {/* Content */}
      {activeTab === 'plugins' ? renderPlugins() : renderPresets()}
    </div>
  );

  function renderPlugins() {
    if (allPlugins.length === 0) {
      return (
        <div className="p-8 text-center">
          <Sparkles className="w-12 h-12 mx-auto text-gray-400 mb-3" />
          <p className="text-sm text-gray-600 dark:text-gray-400">
            No effect plugins available
          </p>
          <p className="text-xs text-gray-500 dark:text-gray-500 mt-1">
            Register plugins to get started
          </p>
        </div>
      );
    }

    return (
      <div className="p-3 space-y-4 overflow-y-auto custom-scrollbar">
        {Object.entries(categories).map(([categoryName, plugins]) => {
          const Icon = CATEGORY_ICONS[categoryName] || Sparkles;
          const color = CATEGORY_COLORS[categoryName] || 'text-gray-600';
          
          return (
            <div key={categoryName} className="space-y-2">
              <div className="flex items-center gap-2">
                <Icon className={`w-4 h-4 ${color}`} />
                <h3 className="text-xs font-semibold text-gray-900 dark:text-white uppercase tracking-wider">
                  {categoryName}
                </h3>
                <span className="text-xs text-gray-500 dark:text-gray-400">
                  ({plugins.length})
                </span>
              </div>
              <div className="space-y-1">
                {plugins.map((plugin) => (
                  <button
                    key={plugin.id}
                    onClick={() => onSelectPlugin(plugin.id)}
                    className="w-full p-2 rounded-md text-left hover:bg-gray-100 dark:hover:bg-slate-700 group transition-colors"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-900 dark:text-white group-hover:text-purple-600 dark:group-hover:text-purple-400">
                        {plugin.name}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">+</span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                      {plugin.description}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      {plugin.gpu && (
                        <span className="inline-block px-1.5 py-0.5 text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded">
                          GPU
                        </span>
                      )}
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        {plugin.properties.length} props
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  function renderPresets() {
    return (
      <div className="p-8 text-center text-gray-400 dark:text-gray-500">
        <Star className="w-12 h-12 mx-auto mb-3" />
        <p className="text-sm">Presets Coming Soon</p>
        <p className="text-xs mt-1">Save your favorite effect combinations</p>
      </div>
    );
  }
}
