// src/app/platform/(aidea)/graph-editor/components/MermaidPlayground.tsx
'use client';

import { useState, useCallback, useRef } from 'react';
import mermaid from 'mermaid';

const DEFAULT_CODE = `flowchart LR
  A[["Start"]]
  B{"Decision"}
  C(("End"))
  
  A -->|"yes"| B
  B -->|"ok"| C
  
  classDef default fill:#1D4ED8,stroke:#60A5FA,color:#fff`;

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  securityLevel: 'loose',
});

export default function MermaidPlayground() {
  const [code, setCode] = useState(DEFAULT_CODE);
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState(false);
  const renderCount = useRef(0);

  const handleRender = useCallback(async () => {
    setIsLoading(true);
    setError('');
    setSvg('');

    try {
      const id = `mermaid-playground-${++renderCount.current}`;
      const { svg: rendered } = await mermaid.render(id, code.trim());
      setSvg(rendered);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setIsLoading(false);
    }
  }, [code]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Ctrl/Cmd + Enter برای render
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRender();
    }

    // Tab برای indent
    if (e.key === 'Tab') {
      e.preventDefault();
      const target = e.target as HTMLTextAreaElement;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const newCode = code.substring(0, start) + '  ' + code.substring(end);
      setCode(newCode);
      // cursor رو بذار بعد از tab
      requestAnimationFrame(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      });
    }
  };

  return (
    <div className="flex h-full w-full bg-[#0F1117] text-white font-mono">
      
      {/* ─── Left: Editor ─── */}
      <div className="flex flex-col w-1/2 border-r border-white/10">
        
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2 border-b border-white/10 bg-[#161B22]">
          <span className="text-xs text-white/50 tracking-widest uppercase">
            mermaid editor
          </span>
          <button
            onClick={handleRender}
            disabled={isLoading}
            className="
              flex items-center gap-2 px-3 py-1 rounded text-xs
              bg-violet-600 hover:bg-violet-500
              disabled:opacity-50 disabled:cursor-not-allowed
              transition-colors
            "
          >
            {isLoading ? (
              <>
                <span className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                rendering...
              </>
            ) : (
              <>
                <span>▶</span>
                render
                <span className="text-white/40 text-[10px]">⌘↵</span>
              </>
            )}
          </button>
        </div>

        {/* Textarea */}
        <textarea
          value={code}
          onChange={e => setCode(e.target.value)}
          onKeyDown={handleKeyDown}
          spellCheck={false}
          className="
            flex-1 p-4 bg-transparent resize-none outline-none
            text-sm text-emerald-300 leading-relaxed
            placeholder:text-white/20
          "
          placeholder="flowchart LR&#10;  A --> B"
        />

        {/* Line count */}
        <div className="px-4 py-1 border-t border-white/10 bg-[#161B22]">
          <span className="text-[10px] text-white/30">
            {code.split('\n').length} lines · {code.length} chars
          </span>
        </div>
      </div>

      {/* ─── Right: Preview ─── */}
      <div className="flex flex-col w-1/2">

        {/* Header */}
        <div className="flex items-center px-4 py-2 border-b border-white/10 bg-[#161B22]">
          <span className="text-xs text-white/50 tracking-widest uppercase">
            preview
          </span>
          {svg && (
            <button
              onClick={() => {
                const blob = new Blob([svg], { type: 'image/svg+xml' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'diagram.svg';
                a.click();
              }}
              className="ml-auto text-[10px] text-white/40 hover:text-white/70 transition-colors"
            >
              ↓ export svg
            </button>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {/* Error */}
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-950/30 p-4">
              <p className="text-xs text-red-400 font-mono mb-1">parse error</p>
              <pre className="text-xs text-red-300/70 whitespace-pre-wrap break-all">
                {error}
              </pre>
            </div>
          )}

          {/* SVG output */}
          {svg && !error && (
            <div
              className="flex items-center justify-center min-h-full"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          )}

          {/* Empty state */}
          {!svg && !error && !isLoading && (
            <div className="flex flex-col items-center justify-center h-full gap-2 text-white/20">
              <span className="text-4xl">◈</span>
              <p className="text-xs">press render to see output</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
