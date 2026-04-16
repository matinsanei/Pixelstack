'use client';

import { useState } from 'react';
import { X, Download, Copy, Check } from 'lucide-react';
import { useGraphStore } from '../store/graphStore';
import { graphToMermaid } from '../lib/graph-to-mermaid';

export function GraphExport() {
  const { isExportOpen, toggleExport, graph } = useGraphStore();
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'mermaid' | 'json' | 'svg'>('mermaid');

  if (!isExportOpen) return null;

  const mermaidCode = graphToMermaid(graph);
  const jsonCode = JSON.stringify(graph, null, 2);

  const getContent = () => {
    switch (activeTab) {
      case 'mermaid': return mermaidCode;
      case 'json': return jsonCode;
      case 'svg': return '<!-- SVG export requires rendering -->';
    }
  };

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(getContent());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadFile = () => {
    const ext = activeTab === 'json' ? 'json' : activeTab === 'svg' ? 'svg' : 'mmd';
    const blob = new Blob([getContent()], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${graph.name.replace(/\s/g, '-')}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-[560px] max-h-[80vh] bg-[#0D0D14] border border-[#2A2A3A] rounded-2xl shadow-2xl shadow-black/60 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-[#1A1A2E]">
          <h2 className="text-sm font-semibold text-slate-200">Export Graph</h2>
          <button onClick={toggleExport} className="w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#1A1A2E] text-slate-500 hover:text-slate-300 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-4 border-b border-[#1A1A2E]">
          {(['mermaid', 'json', 'svg'] as const).map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                activeTab === tab
                  ? 'bg-violet-600/20 text-violet-300 border border-violet-500/30'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {tab.toUpperCase()}
            </button>
          ))}
        </div>

        {/* Code */}
        <div className="flex-1 overflow-auto p-4">
          <pre className="text-xs text-slate-400 font-mono leading-relaxed whitespace-pre-wrap break-words bg-[#13131A] rounded-xl p-4 border border-[#2A2A3A]">
            {getContent()}
          </pre>
        </div>

        {/* Actions */}
        <div className="flex gap-2 p-4 border-t border-[#1A1A2E]">
          <button
            onClick={copyToClipboard}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#13131A] hover:bg-[#1A1A2E] border border-[#2A2A3A] hover:border-violet-500/30 text-slate-300 hover:text-violet-300 text-sm transition-all"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Copied!' : 'Copy'}
          </button>
          <button
            onClick={downloadFile}
            className="flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 hover:from-violet-500 hover:to-blue-500 text-white text-sm font-medium transition-all"
          >
            <Download className="w-4 h-4" />
            Download
          </button>
        </div>
      </div>
    </div>
  );
}
