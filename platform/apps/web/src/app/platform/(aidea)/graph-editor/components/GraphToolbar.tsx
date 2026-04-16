'use client';

import { 
  Plus, Minus, GitBranch, Undo2, Redo2, Download, 
  RotateCcw, Settings2, ChevronDown, Share2
} from 'lucide-react';
import { useGraphStore } from '../store/graphStore';
import { useState } from 'react';

const DIRECTION_OPTIONS = [
  { value: 'LR', label: 'Left → Right' },
  { value: 'TB', label: 'Top → Bottom' },
  { value: 'BT', label: 'Bottom → Top' },
  { value: 'RL', label: 'Right → Left' },
] as const;

export function GraphToolbar() {
  const { 
    graph, toggleAddNode, toggleAddEdge, toggleExport,
    undo, redo, resetGraph, setDirection,
    history
  } = useGraphStore();

  const [dirOpen, setDirOpen] = useState(false);
  const canUndo = history.past.length > 0;
  const canRedo = history.future.length > 0;

  return (
    <div className="h-14 border-b border-[#1A1A2E] bg-[#0D0D14] flex items-center px-4 gap-2">
      {/* Graph title */}
      <div className="flex items-center gap-2 mr-4">
        <GitBranch className="w-4 h-4 text-violet-400" />
        <span className="text-sm font-medium text-slate-200">{graph.name}</span>
        <span className="text-xs text-slate-600 bg-[#1A1A2E] px-2 py-0.5 rounded-full">
          {graph.nodes.length}N · {graph.edges.length}E
        </span>
      </div>

      <div className="h-5 w-px bg-[#2A2A3A] mx-1" />

      {/* Add controls */}
      <button
        onClick={toggleAddNode}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/30 hover:border-violet-500/60 text-violet-300 text-xs font-medium transition-all"
      >
        <Plus className="w-3.5 h-3.5" />
        Node
      </button>
      
      <button
        onClick={toggleAddEdge}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/30 hover:border-blue-500/60 text-blue-300 text-xs font-medium transition-all"
      >
        <Plus className="w-3.5 h-3.5" />
        Edge
      </button>

      <div className="h-5 w-px bg-[#2A2A3A] mx-1" />

      {/* History */}
      <button
        onClick={undo}
        disabled={!canUndo}
        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#1A1A2E] text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        title="Undo (Ctrl+Z)"
      >
        <Undo2 className="w-4 h-4" />
      </button>
      
      <button
        onClick={redo}
        disabled={!canRedo}
        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-[#1A1A2E] text-slate-400 hover:text-slate-200 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
        title="Redo (Ctrl+Y)"
      >
        <Redo2 className="w-4 h-4" />
      </button>

      <div className="h-5 w-px bg-[#2A2A3A] mx-1" />

      {/* Direction selector */}
      <div className="relative">
        <button
          onClick={() => setDirOpen(!dirOpen)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#13131A] hover:bg-[#1A1A2E] border border-[#2A2A3A] hover:border-[#3A3A5A] text-slate-300 text-xs transition-all"
        >
          <Settings2 className="w-3.5 h-3.5 text-slate-500" />
          {DIRECTION_OPTIONS.find(d => d.value === graph.direction)?.label}
          <ChevronDown className="w-3 h-3 text-slate-600" />
        </button>
        
        {dirOpen && (
          <div className="absolute top-full mt-1 left-0 z-50 bg-[#13131A] border border-[#2A2A3A] rounded-xl overflow-hidden shadow-2xl shadow-black/50 min-w-[150px]">
            {DIRECTION_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => { setDirection(opt.value); setDirOpen(false); }}
                className={`w-full text-left px-3 py-2 text-xs transition-colors ${
                  graph.direction === opt.value 
                    ? 'bg-violet-600/20 text-violet-300' 
                    : 'text-slate-400 hover:bg-[#1A1A2E] hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex-1" />

      {/* Right actions */}
      <button
        onClick={resetGraph}
        className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-all"
        title="Reset Graph"
      >
        <RotateCcw className="w-4 h-4" />
      </button>
      
      <button
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg hover:bg-[#1A1A2E] border border-[#2A2A3A] hover:border-[#3A3A5A] text-slate-400 hover:text-slate-200 text-xs transition-all"
      >
        <Share2 className="w-3.5 h-3.5" />
        Share
      </button>
      
      <button
        onClick={toggleExport}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600/80 to-blue-600/80 hover:from-violet-500/80 hover:to-blue-500/80 text-white text-xs font-medium transition-all"
      >
        <Download className="w-3.5 h-3.5" />
        Export
      </button>
    </div>
  );
}
