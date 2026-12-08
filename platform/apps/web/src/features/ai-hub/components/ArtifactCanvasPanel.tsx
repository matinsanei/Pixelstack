'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import dynamic from 'next/dynamic';
import {
  FiX,
  FiCopy,
  FiCheck,
  FiDownload,
  FiCode,
  FiEye,
  FiColumns,
  FiZap,
} from 'react-icons/fi';
import { toast } from 'sonner';
import { javascript } from '@codemirror/lang-javascript';
import { python } from '@codemirror/lang-python';
import { html } from '@codemirror/lang-html';
import { json } from '@codemirror/lang-json';
import { EditorView } from '@codemirror/view';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags as t } from '@lezer/highlight';

const CodeMirror = dynamic(() => import('@uiw/react-codemirror'), {
  ssr: false,
  loading: () => (
    <div className="h-full w-full flex items-center justify-center bg-[#131316]">
      <div className="w-7 h-7 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin" />
    </div>
  ),
});

const geminiDarkTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#131316',
      color: '#E4E4E7',
      height: '100%',
      fontSize: '13px',
    },
    '.cm-content': {
      fontFamily: 'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
      fontVariantLigatures: 'contextual',
      lineHeight: '1.65',
      padding: '14px 0',
      caretColor: '#60A5FA',
    },
    '.cm-gutters': {
      fontFamily: 'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
      backgroundColor: '#131316',
      color: '#52525B',
      border: 'none',
      paddingLeft: '8px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(99, 102, 241, 0.08)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(99, 102, 241, 0.12)',
      color: '#A1A1AA',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'rgba(96, 165, 250, 0.22)',
    },
  },
  { dark: true },
);

const geminiLightTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#F8FAFD',
      color: '#1F1F1F',
      height: '100%',
      fontSize: '13px',
    },
    '.cm-content': {
      fontFamily: 'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
      fontVariantLigatures: 'contextual',
      lineHeight: '1.65',
      padding: '14px 0',
      caretColor: '#0B57D0',
    },
    '.cm-gutters': {
      fontFamily: 'var(--font-jetbrains-mono), ui-monospace, SFMono-Regular, Menlo, monospace',
      backgroundColor: '#F8FAFD',
      color: '#94A3B8',
      border: 'none',
      paddingLeft: '8px',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(11, 87, 208, 0.05)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(11, 87, 208, 0.08)',
      color: '#475569',
    },
  },
  { dark: false },
);

const geminiDarkHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: '#C084FC', fontWeight: '500' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#60A5FA' },
  { tag: [t.string, t.special(t.string)], color: '#34D399' },
  { tag: [t.number, t.bool, t.null], color: '#FBBF24' },
  { tag: [t.propertyName, t.attributeName], color: '#93C5FD' },
  { tag: [t.typeName, t.className], color: '#F472B6' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#64748B', fontStyle: 'italic' },
  { tag: [t.punctuation, t.bracket], color: '#94A3B8' },
]);

const geminiLightHighlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier], color: '#7C3AED', fontWeight: '500' },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: '#0B57D0' },
  { tag: [t.string, t.special(t.string)], color: '#059669' },
  { tag: [t.number, t.bool, t.null], color: '#D97706' },
  { tag: [t.propertyName, t.attributeName], color: '#0284C7' },
  { tag: [t.typeName, t.className], color: '#DB2777' },
  { tag: [t.comment, t.lineComment, t.blockComment], color: '#94A3B8', fontStyle: 'italic' },
  { tag: [t.punctuation, t.bracket], color: '#64748B' },
]);

export interface CanvasArtifact {
  title: string;
  language: string;
  code: string;
}

interface ArtifactCanvasPanelProps {
  isFa: boolean;
  artifact: CanvasArtifact;
  onChangeCode: (nextCode: string) => void;
  onClose: () => void;
  onQuickAction: (actionLabel: string) => void;
}

export default function ArtifactCanvasPanel({
  isFa,
  artifact,
  onChangeCode,
  onClose,
  onQuickAction,
}: ArtifactCanvasPanelProps) {
  const [mode, setMode] = useState<'code' | 'split' | 'preview'>('code');
  const [copied, setCopied] = useState(false);
  const [isDark, setIsDark] = useState(true);
  const [panelWidth, setPanelWidth] = useState(520);
  const draggingRef = useRef(false);

  useEffect(() => {
    const updateTheme = () => {
      setIsDark(document.documentElement.classList.contains('dark'));
    };
    updateTheme();
    const obs = new MutationObserver(updateTheme);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!draggingRef.current) return;
      const next = isFa ? e.clientX : window.innerWidth - e.clientX;
      setPanelWidth(Math.min(780, Math.max(360, next)));
    };
    const onUp = () => {
      draggingRef.current = false;
      document.body.style.cursor = '';
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isFa]);

  const extensions = useMemo(() => {
    const lang = (artifact.language || 'python').toLowerCase();
    const langExt =
      lang === 'html'
        ? html()
        : lang === 'json'
          ? json()
          : lang === 'typescript' || lang === 'ts' || lang === 'tsx' || lang === 'javascript' || lang === 'js' || lang === 'jsx'
            ? javascript({ jsx: true, typescript: true })
            : python();

    return [
      langExt,
      EditorView.lineWrapping,
      syntaxHighlighting(isDark ? geminiDarkHighlight : geminiLightHighlight),
    ];
  }, [artifact.language, isDark]);

  const handleCopy = () => {
    navigator.clipboard.writeText(artifact.code);
    setCopied(true);
    toast.success(isFa ? 'کد کنوس کپی شد' : 'Canvas code copied');
    setTimeout(() => setCopied(false), 1500);
  };

  const handleDownload = () => {
    const blob = new Blob([artifact.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = artifact.title || `snippet.${artifact.language || 'txt'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const htmlPreviewDoc =
    artifact.language === 'html'
      ? artifact.code
      : `<!doctype html><html><body style="font-family:system-ui,sans-serif;padding:24px;background:${
          isDark ? '#131316' : '#F8FAFD'
        };color:${isDark ? '#f4f4f5' : '#1f1f1f'};"><div style="display:flex;align-items:center;gap:8px;margin-bottom:12px;"><span style="padding:2px 8px;border-radius:6px;background:rgba(99,102,241,0.15);color:#60a5fa;font-size:11px;font-weight:700;">LIVE ARTIFACT</span><span style="font-size:12px;opacity:0.7;font-family:monospace;">${
          artifact.title
        }</span></div><pre style="white-space:pre-wrap;font-size:12px;line-height:1.6;background:${
          isDark ? '#1B1C20' : '#ffffff'
        };padding:16px;border-radius:14px;border:1px solid ${
          isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'
        };">${artifact.code
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')}</pre></body></html>`;

  return (
    <aside className="fixed inset-0 lg:static lg:inset-auto z-40 lg:z-auto w-full lg:w-auto h-[100dvh] lg:h-[calc(100dvh-3.5rem)] lg:sticky lg:top-14 flex bg-white dark:bg-[#131316] border-s border-black/10 dark:border-white/10 shadow-2xl lg:shadow-none shrink-0">
      {/* Draggable Resize Handle (Desktop) */}
      <div
        onMouseDown={() => {
          draggingRef.current = true;
          document.body.style.cursor = 'col-resize';
        }}
        title={isFa ? 'تغییر عرض کنوس' : 'Drag to resize'}
        className="hidden lg:flex w-1.5 hover:w-2 bg-transparent hover:bg-indigo-500/40 cursor-col-resize items-center justify-center transition-colors shrink-0"
      />

      <div
        className="flex-1 flex flex-col min-w-0"
        style={{ width: `${panelWidth}px`, maxWidth: '100%' }}
      >
        {/* Gemini-inspired Clean Tonal Header */}
        <div className="h-12 px-3.5 border-b border-black/10 dark:border-white/10 flex items-center justify-between gap-2 shrink-0 bg-[#F8FAFD] dark:bg-[#1B1C20]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded-full bg-[#0B57D0]/10 dark:bg-indigo-500/15 text-[#0B57D0] dark:text-indigo-300 text-[10px] font-bold tracking-wide">
              CANVAS
            </span>
            <span
              className="text-xs font-mono font-semibold text-zinc-800 dark:text-zinc-200 truncate"
              dir="ltr"
            >
              {artifact.title}
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <div className="flex items-center bg-black/5 dark:bg-white/5 p-0.5 rounded-full me-1">
              <button
                type="button"
                onClick={() => setMode('code')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 transition ${
                  mode === 'code'
                    ? 'bg-white dark:bg-[#282A2F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                <FiCode className="w-3 h-3" />
                <span>{isFa ? 'ادیتور' : 'Editor'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('split')}
                className={`hidden sm:flex px-2.5 py-1 rounded-full text-[11px] font-medium items-center gap-1 transition ${
                  mode === 'split'
                    ? 'bg-white dark:bg-[#282A2F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                <FiColumns className="w-3 h-3" />
                <span>{isFa ? 'دوتایی' : 'Split'}</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('preview')}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium flex items-center gap-1 transition ${
                  mode === 'preview'
                    ? 'bg-white dark:bg-[#282A2F] text-zinc-900 dark:text-zinc-100 shadow-xs'
                    : 'text-zinc-500'
                }`}
              >
                <FiEye className="w-3 h-3" />
                <span>{isFa ? 'پیش‌نمایش' : 'Preview'}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="p-1.5 rounded-full text-zinc-500 hover:bg-black/5 dark:hover:bg-white/10"
              title={isFa ? 'کپی' : 'Copy'}
            >
              {copied ? (
                <FiCheck className="w-4 h-4 text-emerald-500" />
              ) : (
                <FiCopy className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="p-1.5 rounded-full text-zinc-500 hover:bg-black/5 dark:hover:bg-white/10"
              title={isFa ? 'دانلود' : 'Download'}
            >
              <FiDownload className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-full text-zinc-500 hover:bg-black/5 dark:hover:bg-white/10"
              title={isFa ? 'بستن' : 'Close'}
            >
              <FiX className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CodeMirror 6 Editor + Live Preview Body (Zero Web Workers / Zero CSP errors) */}
        <div className="flex-1 min-h-0 flex flex-col" dir="ltr" data-lenis-prevent>
          {(mode === 'code' || mode === 'split') && (
            <div
              className={
                mode === 'split'
                  ? 'h-1/2 overflow-y-auto border-b border-black/10 dark:border-white/10'
                  : 'flex-1 min-h-0 overflow-y-auto'
              }
            >
              <CodeMirror
                value={artifact.code}
                height="100%"
                theme={isDark ? geminiDarkTheme : geminiLightTheme}
                extensions={extensions}
                onChange={(val) => onChangeCode(val)}
                basicSetup={{
                  lineNumbers: true,
                  highlightActiveLineGutter: true,
                  foldGutter: true,
                  bracketMatching: true,
                  autocompletion: false,
                }}
              />
            </div>
          )}

          {(mode === 'preview' || mode === 'split') && (
            <div className={mode === 'split' ? 'h-1/2 p-2.5' : 'flex-1 min-h-0 p-3'}>
              <iframe
                title="Canvas Live Preview"
                sandbox="allow-scripts"
                srcDoc={htmlPreviewDoc}
                className="w-full h-full rounded-2xl border border-black/10 dark:border-white/10 bg-[#F8FAFD] dark:bg-[#131316]"
              />
            </div>
          )}
        </div>

        {/* Quick AI Canvas Actions Footer */}
        <div className="px-3.5 py-2.5 border-t border-black/10 dark:border-white/10 flex flex-wrap items-center gap-2 shrink-0 bg-[#F8FAFD] dark:bg-[#1B1C20]">
          <span className="text-[11px] font-medium text-zinc-500 flex items-center gap-1">
            <FiZap className="w-3 h-3 text-[#0B57D0] dark:text-indigo-400" />
            {isFa ? 'ویرایش با AI:' : 'AI edits:'}
          </span>
          {[
            { fa: 'افزودن کامنت', en: 'Add comments' },
            { fa: 'بهینه‌سازی کد', en: 'Optimize' },
            { fa: 'افزودن مدیریت خطا', en: 'Add try/catch' },
          ].map((act) => (
            <button
              key={act.en}
              type="button"
              onClick={() => onQuickAction(isFa ? act.fa : act.en)}
              className="px-3 py-1 rounded-full bg-white dark:bg-[#282A2F] border border-black/10 dark:border-white/10 text-[11px] font-medium text-zinc-700 dark:text-zinc-200 hover:border-[#0B57D0]/50 dark:hover:border-indigo-400/50 transition"
            >
              {isFa ? act.fa : act.en}
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
