'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { FiPaperclip, FiSliders, FiCode, FiGlobe, FiMic, FiArrowUp, FiX, FiFileText, FiLayout, FiSquare, FiCornerUpLeft } from 'react-icons/fi';
import { toast } from 'sonner';
import type { ChatMessage } from '../data/models';

function useTypewriterPlaceholder(phrases: string[], active: boolean) {
  const [text, setText] = useState('');
  const [phraseIdx, setPhraseIdx] = useState(0);
  const [charIdx, setCharIdx] = useState(0);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setText('');
    setPhraseIdx(0);
    setCharIdx(0);
    setDeleting(false);
  }, [phrases]);

  useEffect(() => {
    if (!active || phrases.length === 0) return;
    const current = phrases[phraseIdx % phrases.length] || '';

    const delay = !deleting && charIdx === current.length
      ? 1600
      : deleting && charIdx === 0
        ? 350
        : deleting
          ? 24
          : 44;

    const timer = setTimeout(() => {
      if (!deleting) {
        if (charIdx < current.length) {
          const next = charIdx + 1;
          setCharIdx(next);
          setText(current.slice(0, next));
        } else {
          setDeleting(true);
        }
      } else {
        if (charIdx > 0) {
          const next = charIdx - 1;
          setCharIdx(next);
          setText(current.slice(0, next));
        } else {
          setDeleting(false);
          setPhraseIdx((idx) => (idx + 1) % phrases.length);
        }
      }
    }, delay);

    return () => clearTimeout(timer);
  }, [active, phrases, phraseIdx, charIdx, deleting]);

  return text;
}

interface AiComposerProps {
  isFa: boolean;
  modelName: string;
  isStreaming: boolean;
  onSend: (content: string, systemPrompt?: string, replyTo?: ChatMessage['replyTo']) => void;
  replyTo?: ChatMessage['replyTo'] | null;
  onCancelReply?: () => void;
  onStop?: () => void;
  onOpenApiDocs?: () => void;
  onToggleCanvas?: () => void;
  canvasOpen?: boolean;
  compact?: boolean;
}

export default function AiComposer({
  isFa,
  modelName,
  isStreaming,
  onSend,
  replyTo,
  onCancelReply,
  onStop,
  onOpenApiDocs,
  onToggleCanvas,
  canvasOpen = false,
  compact = false,
}: AiComposerProps) {
  const [draft, setDraft] = useState('');
  const [showSystem, setShowSystem] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState('');
  const [webSearchOn, setWebSearchOn] = useState(false);
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [focused, setFocused] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const typewriterPhrases = useMemo(
    () =>
      isFa
        ? [
            `پیام به ${modelName}...`,
            'یک کد Python با OpenAI SDK بنویس...',
            'سرویس MCP رو به دیتابیس وصل کن...',
            'پرامپت سیستم حرفه‌ای بساز...',
          ]
        : [
            `Message ${modelName}...`,
            'Write a streaming OpenAI SDK client...',
            'Connect Claude Code to Artemify API...',
            'Design an MCP server for PostgreSQL...',
          ],
    [isFa, modelName],
  );

  const typedPlaceholder = useTypewriterPlaceholder(typewriterPhrases, !draft);

  const handleSubmit = () => {
    const trimmed = draft.trim();
    if (!trimmed || isStreaming) return;
    const prefix = attachedFile ? `[Attached: ${attachedFile}]\n` : '';
    onSend(`${prefix}${trimmed}`, systemPrompt.trim() || undefined, replyTo || undefined);
    setDraft('');
    setAttachedFile(null);
    onCancelReply?.();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleVoiceToggle = () => {
    if (listening) {
      setListening(false);
      return;
    }
    setListening(true);
    toast.info(isFa ? 'در حال گوش دادن... (موکاپ)' : 'Listening... (mock)');
    setTimeout(() => {
      setListening(false);
      setDraft((prev) =>
        prev
          ? prev
          : isFa
            ? 'نمونه کد اتصال Claude Code به این API رو برام بنویس'
            : 'Write a quickstart example to connect Claude Code to this API',
      );
    }, 1100);
  };

  return (
    <div className="w-full space-y-2">
      {/* Artemify Reply Preview Bar */}
      {replyTo && (
        <div className="flex items-center gap-2.5 px-3 py-2 rounded-2xl bg-white/95 dark:bg-[#18181D]/95 backdrop-blur-md border border-black/10 dark:border-white/10 shadow-sm">
          <span className="w-[3px] self-stretch rounded-full bg-indigo-500 shrink-0" />
          <FiCornerUpLeft className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 truncate">
              {replyTo.sender}
            </div>
            <div className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
              {replyTo.excerpt}
            </div>
          </div>
          {onCancelReply && (
            <button
              type="button"
              onClick={onCancelReply}
              className="p-1 rounded-full text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Cancel reply"
            >
              <FiX className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Optional System Prompt & Attachment Bar */}
      {(showSystem || attachedFile) && (
        <div className="rounded-2xl bg-zinc-50 dark:bg-[#141418] border border-black/10 dark:border-white/10 p-3 space-y-2">
          {attachedFile && (
            <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs">
              <span className="flex items-center gap-1.5 truncate">
                <FiFileText className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{attachedFile}</span>
              </span>
              <button
                type="button"
                onClick={() => setAttachedFile(null)}
                className="p-0.5 hover:bg-black/10 dark:hover:bg-white/10 rounded"
              >
                <FiX className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
          {showSystem && (
            <input
              type="text"
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder={
                isFa
                  ? 'پرامپت سیستم (مثلاً: تو یک معمار ارشد نرم‌افزار هستی...)'
                  : 'System prompt (e.g. You are a senior software architect...)'
              }
              className="w-full h-9 px-3 rounded-xl bg-white dark:bg-[#0B0B0E] border border-black/10 dark:border-white/10 text-xs text-zinc-900 dark:text-zinc-100 focus:border-indigo-500"
            />
          )}
        </div>
      )}

      {/* Artemify Messages-style Tactile Pill Composer */}
      <div className="flex items-end gap-1.5 rounded-[26px] bg-zinc-100/90 dark:bg-[#18181D] border border-black/10 dark:border-white/10 px-2.5 py-2 shadow-sm focus-within:border-indigo-500/60 transition">
        <input
          ref={fileRef}
          type="file"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) setAttachedFile(f.name);
            e.target.value = '';
          }}
        />

        {/* Attach */}
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          title={isFa ? 'پیوست فایل یا تصویر' : 'Attach file or image'}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition"
        >
          <FiPaperclip className="w-[19px] h-[19px]" />
        </button>

        {/* Auto-bidi textarea with aligned Typewriter placeholder */}
        <div className="relative min-w-0 flex-1 flex items-center">
          {!draft && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 truncate text-start text-sm sm:text-[15px] text-zinc-400 dark:text-zinc-500 select-none"
            >
              <span>{typedPlaceholder}</span>
              <span
                className={`inline-block w-[2px] h-4 ms-0.5 align-middle bg-indigo-500/80 ${
                  focused ? 'animate-pulse' : 'opacity-60'
                }`}
              />
            </div>
          )}
          <textarea
            value={draft}
            rows={compact ? 1 : 2}
            dir={draft ? 'auto' : isFa ? 'rtl' : 'ltr'}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            style={{ unicodeBidi: 'plaintext' }}
            className="relative z-10 block max-h-40 w-full resize-none border-0 bg-transparent px-1 py-2 text-start text-sm sm:text-[15px] leading-6 text-zinc-900 dark:text-zinc-100 focus:outline-none"
          />
        </div>

        {/* Web Search toggle */}
        <button
          type="button"
          onClick={() => {
            setWebSearchOn((v) => !v);
            toast.info(
              !webSearchOn
                ? isFa
                  ? 'جستجوی وب فعال شد'
                  : 'Web search enabled'
                : isFa
                  ? 'جستجوی وب غیرفعال شد'
                  : 'Web search disabled',
            );
          }}
          title={isFa ? 'جستجوی زنده وب' : 'Web search'}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
            webSearchOn
              ? 'bg-indigo-500/15 text-indigo-500'
              : 'text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <FiGlobe className="w-[18px] h-[18px]" />
        </button>

        {/* System Prompt toggle */}
        <button
          type="button"
          onClick={() => setShowSystem((v) => !v)}
          title={isFa ? 'پرامپت سیستم' : 'System prompt'}
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
            showSystem
              ? 'bg-indigo-500/15 text-indigo-500'
              : 'text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
        >
          <FiSliders className="w-[18px] h-[18px]" />
        </button>

        {/* Quick Canvas toggle */}
        {onToggleCanvas && (
          <button
            type="button"
            onClick={onToggleCanvas}
            title={isFa ? 'باز کردن کنوس کد' : 'Toggle Code Canvas'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
              canvasOpen
                ? 'bg-indigo-500/15 text-indigo-500'
                : 'text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <FiLayout className="w-[18px] h-[18px]" />
          </button>
        )}

        {/* Quick API Docs button */}
        {onOpenApiDocs && (
          <button
            type="button"
            onClick={onOpenApiDocs}
            title={isFa ? 'دریافت کد API' : 'Get API Code'}
            className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-zinc-600 dark:text-zinc-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-90 transition"
          >
            <FiCode className="w-[18px] h-[18px]" />
          </button>
        )}

        {/* Signature Artemify Stop / Send / Mic Pill Button */}
        {isStreaming && onStop ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={isFa ? 'توقف' : 'Stop generating'}
            title={isFa ? 'توقف' : 'Stop'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[20px] bg-rose-600 text-white active:scale-90 transition"
          >
            <FiSquare className="w-4 h-4 fill-current" />
          </button>
        ) : draft.trim() ? (
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isStreaming}
            aria-label={isFa ? 'ارسال' : 'Send'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[20px] bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black disabled:opacity-40 active:scale-90 transition"
          >
            <FiArrowUp className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={handleVoiceToggle}
            aria-label={isFa ? 'ورودی صوتی' : 'Voice input'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-[20px] active:scale-90 transition ${
              listening
                ? 'bg-red-500 text-white animate-pulse'
                : 'bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black'
            }`}
          >
            <FiMic className="w-[18px] h-[18px]" />
          </button>
        )}
      </div>
    </div>
  );
}
