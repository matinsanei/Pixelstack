import React, { useState, useEffect, useMemo } from 'react';
import { Code, Copy, Check, Trash2, Download } from 'lucide-react';

// 1. بارگذاری هسته Prism و زبان JSX (و TypeScript)
import Prism from 'prismjs';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-typescript';
import 'prismjs/themes/prism-tomorrow.css';

export default function CodeSandbox({ code: externalCode }) {
  const [code, setCode] = useState(() => {
    return localStorage.getItem('artemis-generated-code') || '';
  });
  const [copied, setCopied] = useState(false);

  // همگام‌سازی با کد خارجی
  useEffect(() => {
    if (externalCode) {
      setCode(externalCode);
      localStorage.setItem('artemis-generated-code', externalCode);
    }
  }, [externalCode]);

  // 2. تولید رشتهٔ HTML هایلایت‌شده با Prism
  const highlightedHtml = useMemo(() => {
    if (!code) return '';
    // زبان را بر اساس محتوا تشخیص می‌دهیم (jsx یا tsx)
    const lang = Prism.languages.jsx || Prism.languages.typescript;
    try {
      return Prism.highlight(code, lang, 'jsx');
    } catch {
      // اگر زبان در دسترس نبود، بدون هایلایت برگردان
      return code.replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
  }, [code]);

  const handleCopy = async () => {
    if (!code) return;
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleClear = () => {
    setCode('');
    localStorage.removeItem('artemis-generated-code');
  };

  const handleDownload = () => {
    if (!code) return;
    const blob = new Blob([code], { type: 'text/javascript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ArtemisComponent.tsx';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="hidden lg:flex lg:col-span-3 flex-col min-h-0">
      <div className="bg-white/[0.02] backdrop-blur-2xl border border-purple-500/20 rounded-2xl p-4 h-full flex flex-col">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Code className="w-4 h-4 text-purple-400" />
            <span className="text-sm font-semibold text-white/80">Generated Code</span>
            {code && (
              <span className="text-xs text-gray-500">
                ({code.split('\n').length} lines)
              </span>
            )}
          </div>
          <div className="flex gap-2">
            {code && (
              <>
                <button onClick={handleCopy} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 hover:text-white transition-all">
                  {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
                <button onClick={handleDownload} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 hover:text-white transition-all">
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button onClick={handleClear} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-gray-300 hover:text-white transition-all">
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </button>
              </>
            )}
          </div>
        </div>

        {/* Code Area */}
        <div className="flex-1 bg-black/40 rounded-lg border border-white/5 overflow-auto">
          {code ? (
            <pre className="p-4 text-sm font-mono leading-relaxed !bg-transparent">
              <code
                className="language-jsx"
                dangerouslySetInnerHTML={{ __html: highlightedHtml }}
              />
            </pre>
          ) : (
            <div className="flex items-center justify-center h-full text-center text-white/40 text-sm">
              <div>
                <Code className="w-10 h-10 mx-auto mb-2 opacity-30" />
                <p>Generated component will appear here</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}