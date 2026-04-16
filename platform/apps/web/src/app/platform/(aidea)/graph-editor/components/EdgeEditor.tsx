'use client';

import { useState } from 'react';
import { X, GitMerge } from 'lucide-react';
import { useGraphStore } from '../store/graphStore';
import { EdgeType } from '../lib/graph-types';

const EDGE_TYPES: { value: EdgeType; label: string; style: string }[] = [
  { value: 'flow',       label: 'Flow',       style: '==>' },
  { value: 'dependency', label: 'Dependency', style: '.->' },
  { value: 'default',    label: 'Default',    style: '-->' },
  { value: 'reference',  label: 'Reference',  style: '--o' },
];

export function EdgeEditor() {
  const { isAddEdgeOpen, toggleAddEdge, addEdge, graph } = useGraphStore();
  const [source, setSource] = useState('');
  const [target, setTarget] = useState('');
  const [type, setType] = useState<EdgeType>('flow');
  const [label, setLabel] = useState('');

  if (!isAddEdgeOpen) return null;

  const handleSubmit = () => {
    if (!source || !target || source === target) return;
    addEdge({ source, target, type, label: label || undefined });
    toggleAddEdge();
    setSource(''); setTarget(''); setLabel('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-[420px] bg-[#0D0D14] border border-[#2A2A3A] rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
        <div className="flex items-center justify-between p-5 border-b border-[#1A1A2E]">
          <div className="flex items-center gap-2">
            <GitMerge className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-200">Add Edge</h2>
          </div>
          <button onClick={toggleAddEdge} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#1A1A2E] text-slate-500 hover:text-slate-300 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Source → Target */}
          <div className="grid grid-cols-[1fr,auto,1fr] items-end gap-2">
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Source</label>
              <select
                value={source}
                onChange={e => setSource(e.target.value)}
                className="w-full bg-[#13131A] border border-[#2A2A3A] focus:border-blue-500/50 rounded-xl px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors"
              >
                <option value="">Select...</option>
                {graph.nodes.map(n => (
                  <option key={n.id} value={n.id}>{n.label}</option>
                ))}
              </select>
            </div>
            <div className="pb-2.5 text-slate-600 text-lg">→</div>
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Target</label>
              <select
                value={target}
                onChange={e => setTarget(e.target.value)}
                className="w-full bg-[#13131A] border border-[#2A2A3A] focus:border-blue-500/50 rounded-xl px-3 py-2.5 text-sm text-slate-200 outline-none transition-colors"
              >
                <option value="">Select...</option>
                {graph.nodes.filter(n => n.id !== source).map(n => (
                  <option key={n.id} value={n.id}>{n.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Edge type */}
          <div>
            <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Edge Type</label>
            <div className="grid grid-cols-4 gap-2">
              {EDGE_TYPES.map(et => (
                <button
                  key={et.value}
                  onClick={() => setType(et.value)}
                  className={`p-2 rounded-xl border text-center transition-all ${
                    type === et.value
                      ? 'border-blue-500/50 bg-blue-950/30 text-blue-300'
                      : 'border-[#2A2A3A] bg-[#13131A] text-slate-500 hover:border-[#3A3A5A]'
                  }`}
                >
                  <div className="text-xs font-mono opacity-70">{et.style}</div>
                  <div className="text-xs font-medium mt-0.5">{et.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Label */}
          <div>
            <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Label (optional)</label>
            <input
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="e.g. triggers, depends on..."
              className="w-full bg-[#13131A] border border-[#2A2A3A] focus:border-blue-500/50 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none transition-colors"
            />
          </div>
        </div>

        <div className="flex gap-2 p-5 pt-0">
          <button onClick={toggleAddEdge} className="flex-1 py-2.5 rounded-xl border border-[#2A2A3A] text-slate-400 hover:text-slate-200 text-sm transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!source || !target}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-all"
          >
            Add Edge
          </button>
        </div>
      </div>
    </div>
  );
}
