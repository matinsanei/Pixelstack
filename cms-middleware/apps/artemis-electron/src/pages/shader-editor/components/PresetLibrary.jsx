/**
 * Preset Library - Load shader presets
 */

import React from 'react';
import { Sparkles, Clock, Palette, Zap } from 'lucide-react';

const presets = [
  {
    id: 'simple-uv',
    name: 'Simple UV',
    icon: 'Sparkles',
    description: 'UV coordinates as color',
    difficulty: 'Beginner',
  },
  {
    id: 'animated-gradient',
    name: 'Animated Gradient',
    icon: 'Clock',
    description: 'Time-based animation',
    difficulty: 'Beginner',
  },
  {
    id: 'color-mix',
    name: 'Color Mix',
    icon: 'Palette',
    description: 'Mix two colors',
    difficulty: 'Beginner',
  },
];

export default function PresetLibrary({ onLoadPreset }) {
  const iconMap = {
    Sparkles,
    Clock,
    Palette,
    Zap,
  };

  return (
    <div className="border-t border-slate-700 bg-slate-900/50 max-h-80 overflow-y-auto" style={{ scrollbarWidth: 'thin', scrollbarColor: '#475569 #0f172a' }}>
      <div className="p-3 sticky top-0 bg-slate-900/90 backdrop-blur-sm border-b border-slate-700/50">
        <h3 className="text-xs font-semibold text-white uppercase tracking-wide">Quick Start</h3>
      </div>
      <div className="p-2 space-y-1.5">
        {presets.map((preset) => {
          const Icon = iconMap[preset.icon] || Sparkles;
          return (
            <button
              key={preset.id}
              onClick={() => onLoadPreset(preset.id)}
              className="w-full p-2.5 rounded-md bg-slate-800/50 hover:bg-slate-700 border border-slate-700/50 hover:border-purple-500/50 transition-all group text-left"
            >
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded bg-purple-500/20 flex items-center justify-center flex-shrink-0 group-hover:bg-purple-500/30 transition-colors">
                  <Icon className="w-3.5 h-3.5 text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-white group-hover:text-purple-300 transition-colors truncate">
                    {preset.name}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {preset.description}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
      
      <div className="p-2 border-t border-slate-700/50">
        <div className="p-2 bg-blue-500/10 border border-blue-500/20 rounded-md">
          <div className="flex items-start gap-2">
            <Zap className="w-3 h-3 text-blue-400 flex-shrink-0 mt-0.5" />
            <p className="text-[10px] text-blue-300/90 leading-relaxed">
              Click a preset to load it instantly. Modify nodes to create your own shader!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
