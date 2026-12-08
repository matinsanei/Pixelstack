/**
 * Code Viewer - GLSL Code Display
 * Shows generated shader code with syntax highlighting
 */

import React, { useState } from 'react';
import { Copy, Check, Code2 } from 'lucide-react';

export default function CodeViewer({ code }) {
  const [copied, setCopied] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const handleCopy = async () => {
    if (!code) return;
    
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy:', err);
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="p-3 border-b border-slate-700 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-purple-400" />
          <h3 className="text-sm font-semibold text-white">Generated GLSL</h3>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="text-xs text-slate-400 hover:text-white transition-colors"
          >
            {isExpanded ? 'Collapse' : 'Expand'}
          </button>
          <button
            onClick={handleCopy}
            disabled={!code}
            className="p-1.5 rounded hover:bg-slate-700 disabled:opacity-50 transition-colors"
            title="Copy code"
          >
            {copied ? (
              <Check className="w-4 h-4 text-green-400" />
            ) : (
              <Copy className="w-4 h-4 text-slate-400" />
            )}
          </button>
        </div>
      </div>

      {/* Code Display */}
      <div className={`flex-1 overflow-auto custom-scrollbar bg-slate-950 ${isExpanded ? 'min-h-96' : 'max-h-48'}`}>
        {code ? (
          <pre className="p-3 text-xs font-mono text-slate-300 leading-relaxed">
            <code>{code}</code>
          </pre>
        ) : (
          <div className="p-3 text-xs text-slate-500 italic">
            No shader code generated yet. Add nodes to canvas to see output.
          </div>
        )}
      </div>

      {/* Stats */}
      {code && (
        <div className="px-3 py-2 border-t border-slate-700 bg-slate-900/50">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Lines: {code.split('\n').length}</span>
            <span>Characters: {code.length}</span>
          </div>
        </div>
      )}
    </div>
  );
}
