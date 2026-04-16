'use client';

import { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { useGraphStore } from '../store/graphStore';
import { NodeType } from '../lib/graph-types';

const NODE_TYPES: { value: NodeType; label: string; desc: string; color: string }[] = [
  { value: 'idea',      label: 'Idea',      desc: 'Creative concept',    color: 'border-violet-500/50 bg-violet-950/30 text-violet-300' },
  { value: 'process',   label: 'Process',   desc: 'Operational step',    color: 'border-blue-500/50 bg-blue-950/30 text-blue-300' },
  { value: 'decision',  label: 'Decision',  desc: 'Branch point',        color: 'border-amber-500/50 bg-amber-950/30 text-amber-300' },
  { value: 'ai',        label: 'AI',        desc: 'AI-powered component',color: 'border-emerald-500/50 bg-emerald-950/30 text-emerald-300' },
  { value: 'milestone', label: 'Milestone', desc: 'Key checkpoint',      color: 'border-sky-500/50 bg-sky-950/30 text-sky-300' },
  { value: 'risk',      label: 'Risk',      desc: 'Potential threat',    color: 'border-red-500/50 bg-red-950/30 text-red-300' },
];

export function NodeEditor() {
  const { isAddNodeOpen, toggleAddNode, addNode } = useGraphStore();
  const [selectedType, setSelectedType] = useState<NodeType>('idea');
  const [label, setLabel] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'active' | 'pending' | 'completed' | 'blocked'>('pending');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');

  if (!isAddNodeOpen) return null;

  const handleSubmit = () => {
    if (!label.trim()) return;
    addNode({ type: selectedType, label: label.trim(), description, status, priority });
    toggleAddNode();
    setLabel('');
    setDescription('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-[480px] bg-[#0D0D14] border border-[#2A2A3A] rounded-2xl shadow-2xl shadow-black/60 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#1A1A2E]">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-violet-400" />
            <h2 className="text-sm font-semibold text-slate-200">Add Node</h2>
          </div>
          <button onClick={toggleAddNode} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#1A1A2E] text-slate-500 hover:text-slate-300 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Type selector */}
          <div>
            <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Node Type</label>
            <div className="grid grid-cols-3 gap-2">
              {NODE_TYPES.map(type => (
                <button
                  key={type.value}
                  onClick={() => setSelectedType(type.value)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    selectedType === type.value 
                      ? type.color + ' ring-1 ring-inset ring-current/30'
                      : 'border-[#2A2A3A] bg-[#13131A] text-slate-500 hover:border-[#3A3A5A]'
                  }`}
                >
                  <div className="text-xs font-semibold">{type.label}</div>
                  <div className="text-xs opacity-70 mt-0.5">{type.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Label */}
          <div>
            <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Label *</label>
            <input
              value={label}
              onChange={e => setLabel(e.target.value)}
              placeholder="Node label..."
              className="w-full bg-[#13131A] border border-[#2A2A3A] focus:border-violet-500/50 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none transition-colors"
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Description</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Optional description..."
              rows={2}
              className="w-full bg-[#13131A] border border-[#2A2A3A] focus:border-violet-500/50 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 placeholder-slate-600 outline-none transition-colors resize-none"
            />
          </div>

          {/* Status & Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Status</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as typeof status)}
                className="w-full bg-[#13131A] border border-[#2A2A3A] focus:border-violet-500/50 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 outline-none transition-colors"
              >
                <option value="pending">Pending</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="blocked">Blocked</option>
              </select>
            </div>
            <div>
              <label className="text-xs text-slate-500 uppercase tracking-wider block mb-2">Priority</label>
              <select
                value={priority}
                onChange={e => setPriority(e.target.value as typeof priority)}
                className="w-full bg-[#13131A] border border-[#2A2A3A] focus:border-violet-500/50 rounded-xl px-3.5 py-2.5 text-sm text-slate-200 outline-none transition-colors"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex gap-2 p-5 pt-0">
          <button
            onClick={toggleAddNode}
            className="flex-1 py-2.5 rounded-xl border border-[#2A2A3A] text-slate-400 hover:text-slate-200 text-sm transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={!label.trim()}
            className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm font-medium transition-all"
          >
            Add Node
          </button>
        </div>
      </div>
    </div>
  );
}
