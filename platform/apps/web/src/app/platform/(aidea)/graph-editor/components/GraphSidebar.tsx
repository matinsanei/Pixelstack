'use client';

import { useGraphStore } from '../store/graphStore';
import { NodeType } from '../lib/graph-types';
import { X, Trash2, Edit3, Tag, Clock, AlertCircle } from 'lucide-react';

const NODE_TYPE_COLORS: Record<NodeType, { bg: string; border: string; text: string; dot: string }> = {
  idea:      { bg: 'bg-violet-950/40', border: 'border-violet-500/30', text: 'text-violet-300', dot: 'bg-violet-400' },
  process:   { bg: 'bg-blue-950/40',   border: 'border-blue-500/30',   text: 'text-blue-300',   dot: 'bg-blue-400'   },
  decision:  { bg: 'bg-amber-950/40',  border: 'border-amber-500/30',  text: 'text-amber-300',  dot: 'bg-amber-400'  },
  ai:        { bg: 'bg-emerald-950/40',border: 'border-emerald-500/30',text: 'text-emerald-300',dot: 'bg-emerald-400'},
  milestone: { bg: 'bg-sky-950/40',    border: 'border-sky-500/30',    text: 'text-sky-300',    dot: 'bg-sky-400'    },
  risk:      { bg: 'bg-red-950/40',    border: 'border-red-500/30',    text: 'text-red-300',    dot: 'bg-red-400'    },

  // new ones (placeholder colors)
  entry:     { bg: 'bg-gray-950/40',   border: 'border-gray-500/30',   text: 'text-gray-300',   dot: 'bg-gray-400'   },
  delivery:  { bg: 'bg-indigo-950/40', border: 'border-indigo-500/30', text: 'text-indigo-300', dot: 'bg-indigo-400' },
  app:       { bg: 'bg-cyan-950/40',   border: 'border-cyan-500/30',   text: 'text-cyan-300',   dot: 'bg-cyan-400'   },
  core:      { bg: 'bg-teal-950/40',   border: 'border-teal-500/30',   text: 'text-teal-300',   dot: 'bg-teal-400'   },
  data:      { bg: 'bg-fuchsia-950/40',border: 'border-fuchsia-500/30',text: 'text-fuchsia-300',dot: 'bg-fuchsia-400'},
  obs:       { bg: 'bg-slate-950/40', border: 'border-slate-500/30',  text: 'text-slate-300',  dot: 'bg-slate-400'  },
  rust:      { bg: 'bg-orange-950/40', border: 'border-orange-500/30', text: 'text-orange-300', dot: 'bg-orange-400' },
};


const STATUS_STYLES = {
  active:    'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  pending:   'bg-amber-500/20 text-amber-400 border-amber-500/30',
  completed: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
  blocked:   'bg-red-500/20 text-red-400 border-red-500/30',
};

const PRIORITY_STYLES = {
  low:      'text-slate-400',
  medium:   'text-blue-400',
  high:     'text-amber-400',
  critical: 'text-red-400',
};

export function GraphSidebar() {
  const { graph, selectedNodeId, selectNode, removeNode } = useGraphStore();
  
  const selectedNode = graph.nodes.find(n => n.id === selectedNodeId);
  const connectedEdges = graph.edges.filter(
    e => e.source === selectedNodeId || e.target === selectedNodeId
  );

  if (!selectedNode) {
    return (
      <div className="w-72 border-l border-[#1A1A2E] bg-[#0D0D14] flex flex-col">
        {/* Node type legend */}
        <div className="p-4 border-b border-[#1A1A2E]">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Node Types
          </h3>
          <div className="space-y-2">
            {(Object.keys(NODE_TYPE_COLORS) as NodeType[]).map(type => {
              const colors = NODE_TYPE_COLORS[type];
              const count = graph.nodes.filter(n => n.type === type).length;
              return (
                <div key={type} className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${colors.dot}`} />
                    <span className="text-xs text-slate-400 capitalize">{type}</span>
                  </div>
                  <span className="text-xs text-slate-600">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Graph stats */}
        <div className="p-4 border-b border-[#1A1A2E]">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Graph Stats
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Nodes', value: graph.nodes.length },
              { label: 'Edges', value: graph.edges.length },
              { label: 'Active', value: graph.nodes.filter(n => n.status === 'active').length },
              { label: 'Blocked', value: graph.nodes.filter(n => n.status === 'blocked').length },
            ].map(stat => (
              <div key={stat.label} className="bg-[#13131A] rounded-lg p-2.5 border border-[#2A2A3A]">
                <div className="text-lg font-semibold text-slate-200">{stat.value}</div>
                <div className="text-xs text-slate-600">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Empty state hint */}
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center">
            <div className="w-12 h-12 rounded-xl bg-[#13131A] border border-[#2A2A3A] flex items-center justify-center mx-auto mb-3">
              <AlertCircle className="w-5 h-5 text-slate-600" />
            </div>
            <p className="text-xs text-slate-600">Click a node to inspect</p>
          </div>
        </div>
      </div>
    );
  }

  const colors = NODE_TYPE_COLORS[selectedNode.type];

  return (
    <div className="w-72 border-l border-[#1A1A2E] bg-[#0D0D14] flex flex-col overflow-y-auto">
      {/* Header */}
      <div className={`p-4 border-b border-[#1A1A2E] ${colors.bg}`}>
        <div className="flex items-start justify-between mb-3">
          <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${colors.border} text-xs font-medium ${colors.text}`}>
            <div className={`w-1.5 h-1.5 rounded-full ${colors.dot}`} />
            {selectedNode.type.toUpperCase()}
          </div>
          <button
            onClick={() => selectNode(null)}
            className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/10 text-slate-500 hover:text-slate-300 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <h2 className="text-sm font-semibold text-slate-100 leading-tight">
          {selectedNode.label}
        </h2>
        {selectedNode.description && (
          <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
            {selectedNode.description}
          </p>
        )}
      </div>

      {/* Properties */}
      <div className="p-4 border-b border-[#1A1A2E] space-y-3">
        {selectedNode.status && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Status</span>
            <span className={`text-xs px-2 py-0.5 rounded-full border ${STATUS_STYLES[selectedNode.status]}`}>
              {selectedNode.status}
            </span>
          </div>
        )}
        
        {selectedNode.priority && (
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">Priority</span>
            <span className={`text-xs font-medium capitalize ${PRIORITY_STYLES[selectedNode.priority]}`}>
              {selectedNode.priority}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-500">ID</span>
          <code className="text-xs text-slate-600 bg-[#13131A] px-2 py-0.5 rounded-md font-mono">
            {selectedNode.id}
          </code>
        </div>
      </div>

      {/* Connections */}
      {connectedEdges.length > 0 && (
        <div className="p-4 border-b border-[#1A1A2E]">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Connections ({connectedEdges.length})
          </h3>
          <div className="space-y-1.5">
            {connectedEdges.map(edge => {
              const otherNodeId = edge.source === selectedNodeId ? edge.target : edge.source;
              const otherNode = graph.nodes.find(n => n.id === otherNodeId);
              const isOutgoing = edge.source === selectedNodeId;
              
              return (
                <div
                  key={edge.id}
                  className="flex items-center gap-2 p-2 rounded-lg bg-[#13131A] border border-[#2A2A3A] cursor-pointer hover:border-violet-500/30 transition-colors"
                  onClick={() => otherNode && selectNode(otherNode.id)}
                >
                  <div className={`text-xs ${isOutgoing ? 'text-blue-400' : 'text-violet-400'}`}>
                    {isOutgoing ? '→' : '←'}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-300 truncate">{otherNode?.label}</div>
                    <div className="text-xs text-slate-600">{edge.type}{edge.label ? ` · ${edge.label}` : ''}</div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Tags */}
      {selectedNode.tags && selectedNode.tags.length > 0 && (
        <div className="p-4 border-b border-[#1A1A2E]">
          <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
            <Tag className="w-3 h-3" />
            Tags
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {selectedNode.tags.map(tag => (
              <span key={tag} className="text-xs px-2 py-0.5 rounded-full bg-[#13131A] border border-[#2A2A3A] text-slate-400">
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Timestamps */}
      <div className="p-4 border-b border-[#1A1A2E]">
        <div className="flex items-center gap-1.5 text-xs text-slate-600 mb-2">
          <Clock className="w-3 h-3" />
          Updated {new Date(selectedNode.updatedAt).toLocaleDateString()}
        </div>
      </div>

      {/* Actions */}
      <div className="p-4 flex gap-2 mt-auto">
        <button className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#13131A] hover:bg-[#1A1A2E] border border-[#2A2A3A] hover:border-violet-500/30 text-slate-400 hover:text-violet-300 text-xs transition-all">
          <Edit3 className="w-3.5 h-3.5" />
          Edit
        </button>
        <button
          onClick={() => removeNode(selectedNode.id)}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg bg-[#13131A] hover:bg-red-950/30 border border-[#2A2A3A] hover:border-red-500/30 text-slate-400 hover:text-red-400 text-xs transition-all"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Delete
        </button>
      </div>
    </div>
  );
}
