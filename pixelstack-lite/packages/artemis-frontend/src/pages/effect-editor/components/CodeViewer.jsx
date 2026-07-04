/**
 * Code Viewer Component
 * Display and copy generated code
 */

import React, { useState, useEffect } from 'react';
import { Code, Copy, Check, Download } from 'lucide-react';
import { useEffectEngine } from '@artemis/effects';

export default function CodeViewer({ stackId }) {
  const { generateCode, getStack, stacks } = useEffectEngine();
  const [format, setFormat] = useState('css');
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(false);

  // Mark as pending when stacks change
  useEffect(() => {
    setPendingUpdate(true);
  }, [stacks]);

  // Update code every 3 seconds if pending
  useEffect(() => {
    const interval = setInterval(() => {
      if (pendingUpdate && stackId) {
        console.log('⏰ CodeViewer: Updating code after 3 seconds');
        const generatedCode = generateCode(stackId, format);
        setCode(generatedCode);
        setPendingUpdate(false);
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [pendingUpdate, stackId, format, generateCode]);

  // Also update immediately when format or stackId changes
  useEffect(() => {
    if (stackId) {
      const generatedCode = generateCode(stackId, format);
      setCode(generatedCode);
    } else {
      setCode('// No stack selected');
    }
  }, [stackId, format]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      console.error('Failed to copy code:', error);
    }
  };

  const handleDownload = () => {
    const extension = format === 'css' ? 'css' : format === 'tailwind' ? 'html' : 'js';
    const blob = new Blob([code], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `effects.${extension}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stack = stackId ? getStack(stackId) : null;
  const effectCount = stack?.effects.filter(e => e.enabled).length || 0;

  return (
    <div className="h-full flex flex-col bg-white dark:bg-slate-800 border-l border-gray-200 dark:border-slate-700">
      {/* Header */}
      <div className="flex-shrink-0 p-3 border-b border-gray-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Code className="w-4 h-4 text-purple-600 dark:text-purple-400" />
            <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
              Generated Code
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {pendingUpdate && (
              <div className="px-2 py-1 bg-yellow-100 dark:bg-yellow-900 text-yellow-700 dark:text-yellow-300 text-xs rounded-full animate-pulse flex items-center gap-1">
                <div className="w-1.5 h-1.5 bg-yellow-600 rounded-full animate-ping"></div>
                <span>Pending</span>
              </div>
            )}
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {effectCount} effect{effectCount !== 1 ? 's' : ''}
            </span>
          </div>
        </div>

        {/* Format Selector */}
        <div className="flex gap-1 bg-gray-100 dark:bg-slate-900 rounded-lg p-1">
          {['css', 'tailwind', 'gsap', 'react'].map((fmt) => (
            <button
              key={fmt}
              onClick={() => setFormat(fmt)}
              className={`flex-1 px-2 py-1.5 text-xs font-medium rounded transition-colors ${
                format === fmt
                  ? 'bg-white dark:bg-slate-700 text-purple-600 dark:text-purple-400 shadow-sm'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              {fmt.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Code Display */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        <pre className="p-4 text-xs font-mono text-gray-800 dark:text-gray-200 leading-relaxed">
          <code>{code}</code>
        </pre>
      </div>

      {/* Actions */}
      <div className="flex-shrink-0 p-3 border-t border-gray-200 dark:border-slate-700 flex gap-2">
        <button
          onClick={handleCopy}
          className="flex-1 px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-slate-600 hover:bg-gray-50 dark:hover:bg-slate-700 flex items-center justify-center gap-2 transition-colors"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-green-600" />
              <span className="text-green-600">Copied!</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4" />
              <span>Copy</span>
            </>
          )}
        </button>
        <button
          onClick={handleDownload}
          className="px-3 py-2 text-sm rounded-lg bg-purple-600 hover:bg-purple-700 text-white flex items-center gap-2 transition-colors"
        >
          <Download className="w-4 h-4" />
          <span>Download</span>
        </button>
      </div>
    </div>
  );
}
