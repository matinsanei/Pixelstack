'use client';

import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { motion, AnimatePresence, useMotionValue, animate } from 'motion/react';
import {
  FiCopy,
  FiArrowRight,
  FiCheck,
  FiCornerUpLeft,
  FiArrowDown,
} from 'react-icons/fi';
import { toast } from 'sonner';
import {
  type AiModel,
  type ChatMessage,
  STARTER_PROMPTS_FA,
  STARTER_PROMPTS_EN,
} from '../data/models';
import FluidOrb from '@/components/ui/fluid-orb';
import AiStatus from '@/components/ui/ai-status';
import { EmojiReaction, ReactionGlyph } from '@/components/ui/emoji-reaction';
import ProviderLogo from './ProviderLogo';
import AiComposer from './AiComposer';
import ArtifactCanvasPanel, { type CanvasArtifact } from './ArtifactCanvasPanel';

/**
 * Message row with strict single-axis touch swipe-to-reply locking.
 * Locks exclusively to horizontal swipe OR vertical scroll so the page never scrolls mid-reply.
 */
function SwipeableMessage({
  id,
  isUser,
  onReply,
  children,
}: {
  id: string;
  isUser: boolean;
  onReply: () => void;
  children: React.ReactNode;
}) {
  const rowRef = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const onReplyRef = useRef(onReply);
  onReplyRef.current = onReply;

  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;

    let startX = 0;
    let startY = 0;
    let axis: 'none' | 'x' | 'y' = 'none';

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      axis = 'none';
    };

    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;

      if (axis === 'none') {
        if (Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        if (dx < 0 && Math.abs(dx) > Math.abs(dy) * 1.15) {
          axis = 'x';
        } else {
          axis = 'y';
          return;
        }
      }

      if (axis === 'x') {
        if (e.cancelable) e.preventDefault();
        x.set(Math.max(-68, Math.min(0, dx * 0.72)));
      }
    };

    const finishTouch = () => {
      if (axis === 'x') {
        if (x.get() < -40) {
          onReplyRef.current();
        }
        animate(x, 0, { type: 'spring', stiffness: 460, damping: 32 });
      }
      axis = 'none';
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', finishTouch, { passive: true });
    el.addEventListener('touchcancel', finishTouch, { passive: true });

    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', finishTouch);
      el.removeEventListener('touchcancel', finishTouch);
    };
  }, [x]);

  return (
    <motion.div
      ref={rowRef}
      id={id}
      style={{ x }}
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      onDoubleClick={onReply}
      className={`group relative flex items-end gap-2 touch-pan-y ${
        isUser ? 'justify-end' : 'justify-start'
      }`}
    >
      {children}
    </motion.div>
  );
}

function extractCodeFromMarkdown(content: string): CanvasArtifact | null {
  const match = content.match(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/);
  if (!match) return null;
  const lang = match[1] || 'python';
  const ext = lang === 'python' ? 'py' : lang === 'typescript' ? 'ts' : lang === 'bash' ? 'sh' : lang;
  return {
    title: `artemify_snippet.${ext}`,
    language: lang,
    code: match[2].trim(),
  };
}

interface ChatViewProps {
  isFa: boolean;
  models: AiModel[];
  selectedModel: AiModel;
  onSelectModel: (model: AiModel) => void;
  messages: ChatMessage[];
  isStreaming: boolean;
  onSendMessage: (content: string, systemPrompt?: string, replyTo?: ChatMessage['replyTo']) => void;
  onStopStreaming?: () => void;
  onToggleReaction?: (messageId: string, reaction: string) => void;
  onOpenApiDocs: () => void;
  onOpenExplore: () => void;
}

export default function ChatView({
  isFa,
  models,
  selectedModel,
  onSelectModel,
  messages,
  isStreaming,
  onSendMessage,
  onStopStreaming,
  onToggleReaction,
  onOpenApiDocs,
  onOpenExplore,
}: ChatViewProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [canvasOpen, setCanvasOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage['replyTo'] | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [artifact, setArtifact] = useState<CanvasArtifact>({
    title: 'client.py',
    language: 'python',
    code: `from openai import OpenAI

client = OpenAI(
    base_url="https://api.artemify.cloud/v1",
    api_key="sk-art-live-9f2a..."
)

response = client.chat.completions.create(
    model="anthropic/claude-3.7-sonnet",
    messages=[{"role": "user", "content": "Hello from Canvas!"}]
)
print(response.choices[0].message.content)`,
  });
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isStreaming]);

  useEffect(() => {
    const onScroll = () => {
      const distFromBottom =
        document.documentElement.scrollHeight -
        window.innerHeight -
        window.scrollY;
      setShowScrollBottom(distFromBottom > 260);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const jumpToMessage = (id: string) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setFlashId(id);
    setTimeout(() => setFlashId((cur) => (cur === id ? null : cur)), 1100);
  };

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success(isFa ? 'کپی شد' : 'Copied');
    setTimeout(() => setCopiedId(null), 1500);
  };

  const starters = isFa ? STARTER_PROMPTS_FA : STARTER_PROMPTS_EN;
  const isEmpty = messages.length === 0;

  return (
    <div className="flex-1 flex min-w-0">
      <div className="flex-1 flex flex-col min-w-0">
      {/* Scrollable Main Area */}
      <div className="flex-1 px-4 sm:px-6 py-6">
        {isEmpty ? (
          /* Poe-style Centered Welcome + Model Pills + Popular Bots Grid */
          <div className="max-w-3xl mx-auto pt-4 sm:pt-10 pb-8 space-y-8">
            <div className="text-center space-y-3">
              <div className="flex justify-center pb-1">
                <FluidOrb size={64} color={selectedModel.providerColor} />
              </div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-xs font-medium">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span>
                  {isFa
                    ? 'دسترسی به همه مدل‌های هوش مصنوعی با یک API و پرداخت ریالی'
                    : 'All flagship AI models under one OpenAI-compatible API'}
                </span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                {isFa
                  ? 'با بهترین مدل‌ها چت کنید یا API بسازید'
                  : 'Chat with any model or ship via one API'}
              </h1>
              <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-xl mx-auto">
                {isFa
                  ? 'مدل مورد نظر را انتخاب کنید، خروجی را زنده تست کنید و همان لحظه کد API آن را در پروژه خود قرار دهید.'
                  : 'Select a model below, test prompts in real time, and copy its unified API identifier for production.'}
              </p>
            </div>

            {/* Quick Model Pills (Poe-like model switcher) */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              {models.slice(0, 6).map((m) => {
                const active = m.id === selectedModel.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectModel(m)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-medium border transition ${
                      active
                        ? 'bg-zinc-900 text-white border-zinc-900 dark:bg-zinc-100 dark:text-zinc-900 dark:border-zinc-100 shadow-sm'
                        : 'bg-white dark:bg-[#18181D] text-zinc-700 dark:text-zinc-300 border-black/10 dark:border-white/10 hover:border-indigo-500/40'
                    }`}
                  >
                    <ProviderLogo model={m} size={15} />
                    <span>{m.name}</span>
                  </button>
                );
              })}
            </div>

            {/* Centered Artemify-style Composer */}
            <AiComposer
              isFa={isFa}
              modelName={selectedModel.name}
              isStreaming={isStreaming}
              onSend={onSendMessage}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              onStop={onStopStreaming}
              onOpenApiDocs={onOpenApiDocs}
              onToggleCanvas={() => setCanvasOpen((v) => !v)}
              canvasOpen={canvasOpen}
            />

            {/* Starter Prompt Chips */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {starters.map((prompt, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSendMessage(prompt)}
                  className="text-start p-3 rounded-xl bg-zinc-50 dark:bg-[#141418] border border-black/5 dark:border-white/10 hover:border-indigo-500/40 text-xs text-zinc-700 dark:text-zinc-300 transition flex items-center justify-between gap-2"
                >
                  <span className="line-clamp-2">{prompt}</span>
                  <FiArrowRight className="w-3.5 h-3.5 shrink-0 text-zinc-400 rtl:rotate-180" />
                </button>
              ))}
            </div>

            {/* AI Capabilities Visual Showcase Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-2">
              {[
                {
                  img: '/images/ai-showcase/ai-gateway.jpg',
                  title: isFa ? 'گیت‌وی یکپارچه API' : 'Unified AI Gateway',
                  sub: isFa ? 'اتصال همه مدل‌ها با یک کلید' : 'All flagship models, one key',
                },
                {
                  img: '/images/ai-showcase/mcp-server.jpg',
                  title: isFa ? 'اتصال به ابزارهای MCP' : 'MCP Tool Calling',
                  sub: isFa ? 'دیتابیس، زرین‌پال و وب' : 'Databases, payments & web',
                },
                {
                  img: '/images/ai-showcase/flux-art.jpg',
                  title: isFa ? 'تولید تصویر FLUX 1.1' : 'FLUX 1.1 Vision',
                  sub: isFa ? 'خروجی استودیویی از طریق API' : 'Studio-grade image gen API',
                },
              ].map((card, i) => (
                <div
                  key={i}
                  className="group relative rounded-2xl overflow-hidden border border-black/10 dark:border-white/10 bg-zinc-900 aspect-[16/10]"
                >
                  <img
                    src={card.img}
                    alt={card.title}
                    className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent p-3 flex flex-col justify-end">
                    <div className="text-xs font-bold text-white">{card.title}</div>
                    <div className="text-[10px] text-zinc-300">{card.sub}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Popular Models Directory Preview (like Poe Explore row) */}
            <div className="space-y-3 pt-2">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  {isFa ? 'مدل‌های محبوب آماده فروش در API' : 'Popular Models Ready via API'}
                </h2>
                <button
                  type="button"
                  onClick={onOpenExplore}
                  className="text-xs font-medium text-indigo-500 hover:text-indigo-400"
                >
                  {isFa ? 'مشاهده همه ←' : 'Explore all →'}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                {models.slice(0, 6).map((m) => (
                  <div
                    key={m.id}
                    className="p-2.5 sm:p-4 rounded-2xl bg-zinc-50/70 dark:bg-[#141418] border border-black/10 dark:border-white/10 hover:border-indigo-500/40 transition flex flex-col justify-between gap-2 sm:gap-3"
                  >
                    <div className="flex items-start justify-between gap-1.5">
                      <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2.5 min-w-0">
                        <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-lg sm:rounded-xl bg-white dark:bg-[#1E1E24] border border-black/5 dark:border-white/10 flex items-center justify-center shrink-0 shadow-xs">
                          <ProviderLogo model={m} size={15} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] sm:text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {m.name}
                          </div>
                          <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate">
                            {m.provider}
                          </div>
                        </div>
                      </div>
                      <span className="hidden sm:inline-block text-[10px] px-2 py-0.5 rounded-full bg-zinc-200/70 dark:bg-white/10 text-zinc-700 dark:text-zinc-300 font-medium shrink-0">
                        {m.contextWindow}
                      </span>
                    </div>

                    <p className="hidden sm:line-clamp-2 text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                      {isFa ? m.descriptionFa : m.descriptionEn}
                    </p>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 pt-2 border-t border-black/5 dark:border-white/5 text-[10px] sm:text-[11px]">
                      <span dir="ltr" className="inline-block font-medium text-zinc-600 dark:text-zinc-300 truncate">
                        {m.inputPriceToman > 0
                          ? `${m.inputPriceToman.toLocaleString(isFa ? 'fa-IR' : 'en-US')} / 1M`
                          : '3,200 / img'}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleCopy(m.apiId, m.id)}
                          className="hidden sm:inline-flex items-center px-2.5 h-7 rounded-lg bg-white dark:bg-white/10 border border-black/5 dark:border-white/5 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-white/15 transition font-medium"
                        >
                          {copiedId === m.id ? <FiCheck className="w-3 h-3 text-emerald-500" /> : 'API ID'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectModel(m)}
                          className="w-full sm:w-auto px-2 sm:px-3 h-6 sm:h-7 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition font-semibold"
                        >
                          {isFa ? 'انتخاب' : 'Select'}
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Active Chat Thread (Artemify /messages bubbles, swipe-to-reply, flash jump) */
          <div className="max-w-3xl mx-auto space-y-3 pb-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const senderLabel = isUser
                ? isFa
                  ? 'شما'
                  : 'You'
                : msg.modelName || selectedModel.name;
              const triggerReply = () => {
                if (!msg.content.trim()) return;
                setReplyTo({
                  id: msg.id,
                  sender: senderLabel,
                  excerpt: msg.content.replace(/\s+/g, ' ').slice(0, 90),
                });
              };
              const isFlashed = flashId === msg.id;

              return (
                <SwipeableMessage
                  key={msg.id}
                  id={`msg-${msg.id}`}
                  isUser={isUser}
                  onReply={triggerReply}
                >
                  {/* Swipe-to-reply subtle hint on the trailing side */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none opacity-0 group-hover:opacity-40 transition-opacity hidden sm:flex items-center justify-center w-6 h-6 rounded-full bg-black/5 dark:bg-white/10 text-zinc-500 shrink-0 mb-1"
                  >
                    <FiCornerUpLeft className="w-3 h-3" />
                  </span>

                  <div
                    dir="auto"
                    className={`max-w-[min(42rem,calc(100vw-2.75rem))] sm:max-w-[82%] rounded-[20px] px-4 py-2.5 shadow-xs transition-all duration-300 ${
                      isUser
                        ? 'bg-indigo-600 text-white dark:bg-[#23232C] dark:text-zinc-100 dark:border dark:border-white/[0.08] rounded-ee-[6px]'
                        : 'bg-white dark:bg-[#1E1E24] text-zinc-900 dark:text-zinc-100 border border-black/[0.07] dark:border-white/[0.08] rounded-es-[6px]'
                    } ${
                      isFlashed
                        ? 'ring-2 ring-indigo-500 ring-offset-2 dark:ring-offset-[#0B0B0E]'
                        : ''
                    }`}
                  >
                    {/* Reply Quote inside bubble (Artemify tg-quote style) */}
                    {msg.replyTo && (
                      <button
                        type="button"
                        onClick={() => jumpToMessage(msg.replyTo!.id)}
                        className={`w-full text-start mb-2 px-2.5 py-1.5 rounded-xl border-s-[3px] flex flex-col gap-0.5 transition ${
                          isUser
                            ? 'bg-white/15 border-white/70 hover:bg-white/20 dark:bg-white/[0.07] dark:border-indigo-400 dark:hover:bg-white/10'
                            : 'bg-black/[0.04] dark:bg-white/5 border-indigo-500 hover:bg-black/[0.08] dark:hover:bg-white/10'
                        }`}
                      >
                        <span className="text-[10px] font-bold opacity-90 truncate">
                          {msg.replyTo.sender}
                        </span>
                        <span className="text-[11px] opacity-80 line-clamp-1">
                          {msg.replyTo.excerpt}
                        </span>
                      </button>
                    )}

                    <div className="max-w-none break-words text-sm leading-relaxed">
                      {!isUser && !msg.content && isStreaming ? (
                        <div className="flex items-center gap-2.5 py-1">
                          <FluidOrb size={24} color={selectedModel.providerColor} />
                          <AiStatus state="thinking" />
                        </div>
                      ) : (
                        <>
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              h1: ({ children }) => (
                                <h1 className="text-base font-bold mt-3 mb-2 first:mt-0">{children}</h1>
                              ),
                              h2: ({ children }) => (
                                <h2 className="text-sm font-bold mt-3 mb-1.5 first:mt-0">{children}</h2>
                              ),
                              h3: ({ children }) => (
                                <h3 className="text-sm font-semibold mt-2.5 mb-1 first:mt-0">{children}</h3>
                              ),
                              p: ({ children }) => (
                                <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>
                              ),
                              ul: ({ children }) => (
                                <ul className="list-disc ps-5 mb-2.5 space-y-1">{children}</ul>
                              ),
                              ol: ({ children }) => (
                                <ol className="list-decimal ps-5 mb-2.5 space-y-1">{children}</ol>
                              ),
                              li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                              strong: ({ children }) => (
                                <strong className="font-bold text-current">{children}</strong>
                              ),
                              blockquote: ({ children }) => (
                                <blockquote className="border-s-2 border-indigo-500 ps-3 my-2 text-zinc-600 dark:text-zinc-300 italic">
                                  {children}
                                </blockquote>
                              ),
                              a: ({ href, children }) => (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-indigo-500 underline underline-offset-2 hover:text-indigo-400"
                                >
                                  {children}
                                </a>
                              ),
                              table: ({ children }) => (
                                <div className="overflow-x-auto my-2.5 rounded-xl border border-black/10 dark:border-white/10">
                                  <table className="w-full text-xs border-collapse">{children}</table>
                                </div>
                              ),
                              th: ({ children }) => (
                                <th className="bg-black/5 dark:bg-white/5 px-3 py-2 text-start font-semibold border-b border-black/10 dark:border-white/10">
                                  {children}
                                </th>
                              ),
                              td: ({ children }) => (
                                <td className="px-3 py-2 border-b border-black/5 dark:border-white/5">
                                  {children}
                                </td>
                              ),
                              pre: ({ children }) => <>{children}</>,
                              code: ({ className, children }) => {
                                const match = /language-([a-zA-Z0-9_-]+)/.exec(className || '');
                                const codeText = String(children).replace(/\n$/, '');
                                const isBlock = Boolean(match) || codeText.includes('\n');
                                if (!isBlock) {
                                  return (
                                    <code
                                      dir="ltr"
                                      className="inline-block px-1.5 py-0.5 rounded-md bg-black/10 dark:bg-white/10 font-mono text-[12px] text-indigo-600 dark:text-indigo-300"
                                    >
                                      {children}
                                    </code>
                                  );
                                }
                                const lang = match?.[1] || 'code';
                                return (
                                  <div
                                    dir="ltr"
                                    className="my-2.5 rounded-xl overflow-hidden border border-black/10 dark:border-white/10 bg-[#131316] text-zinc-100"
                                  >
                                    <div className="px-3 py-1.5 bg-[#1B1C20] border-b border-white/10 flex items-center justify-between text-[11px] text-zinc-400">
                                      <span className="font-mono">{lang}</span>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setArtifact({
                                              title: `snippet.${lang === 'python' ? 'py' : lang === 'typescript' ? 'ts' : lang}`,
                                              language: lang,
                                              code: codeText,
                                            });
                                            setCanvasOpen(true);
                                          }}
                                          className="hover:text-indigo-400 transition"
                                        >
                                          Canvas
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => handleCopy(codeText, `code-${codeText.slice(0, 12)}`)}
                                          className="hover:text-white transition"
                                        >
                                          Copy
                                        </button>
                                      </div>
                                    </div>
                                    <pre className="p-3 overflow-x-auto text-xs leading-relaxed font-mono">
                                      <code>{codeText}</code>
                                    </pre>
                                  </div>
                                );
                              },
                            }}
                          >
                            {msg.content}
                          </ReactMarkdown>
                          {!isUser && !msg.tokens && isStreaming && (
                            <span className="inline-block w-2 h-4 ms-1 align-middle rounded-full bg-indigo-500 animate-pulse" />
                          )}
                        </>
                      )}
                    </div>

                    {!isUser && msg.tokens && (
                      <div className="mt-2.5 pt-2 border-t border-black/5 dark:border-white/5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-zinc-500 dark:text-zinc-400">
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{msg.tokens} tokens</span>
                          <span>•</span>
                          <span>{msg.latencyMs}ms</span>
                          <span>•</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            <span dir="ltr" className="inline-block">
                              {msg.costToman?.toLocaleString(isFa ? 'fa-IR' : 'en-US')}
                            </span>{' '}
                            {isFa ? 'تومان' : 'IRT'}
                          </span>
                        </div>
                        <EmojiReaction
                          size="sm"
                          onReact={(emoji) => {
                            onToggleReaction?.(msg.id, emoji);
                            toast.success(
                              isFa ? `واکنش ${emoji} ثبت شد` : `Reacted ${emoji}`,
                            );
                          }}
                        />
                      </div>
                    )}
                    {!isUser && msg.reactions && Object.keys(msg.reactions).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {Object.entries(msg.reactions).map(([reaction, count]) => (
                          <button
                            key={reaction}
                            type="button"
                            onClick={() => onToggleReaction?.(msg.id, reaction)}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 text-[11px] font-medium hover:bg-indigo-500/20 transition"
                          >
                            <ReactionGlyph name={reaction} size={18} />
                            <span dir="ltr">{count}</span>
                          </button>
                        ))}
                      </div>
                    )}
                    {isUser && (
                      <div className="mt-1 flex items-center justify-end text-[10px] text-white/75 dark:text-zinc-400">
                        <span>{msg.createdAt}</span>
                      </div>
                    )}
                    {!isUser && !msg.tokens && isStreaming && (
                      <div className="mt-2">
                        <AiStatus state="streaming" />
                      </div>
                    )}
                  </div>
                </SwipeableMessage>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Scroll-to-Bottom FAB (Artemify /messages style) */}
      <AnimatePresence>
        {!isEmpty && showScrollBottom && (
          <motion.button
            type="button"
            initial={{ opacity: 0, scale: 0.8, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8, y: 10 }}
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' })}
            aria-label="Scroll to bottom"
            className="fixed bottom-24 end-6 z-20 w-10 h-10 rounded-full bg-white dark:bg-[#1E1E24] border border-black/10 dark:border-white/15 shadow-lg flex items-center justify-center text-zinc-700 dark:text-zinc-200 hover:scale-105 active:scale-95 transition"
          >
            <FiArrowDown className="w-4 h-4" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Bottom Sticky Composer when in active chat (transparent backing) */}
      {!isEmpty && (
        <div className="sticky bottom-0 pointer-events-none bg-transparent px-4 py-3 shrink-0 z-10">
          <div className="max-w-3xl mx-auto pointer-events-auto">
            <AiComposer
              isFa={isFa}
              modelName={selectedModel.name}
              isStreaming={isStreaming}
              onSend={onSendMessage}
              replyTo={replyTo}
              onCancelReply={() => setReplyTo(null)}
              onStop={onStopStreaming}
              onOpenApiDocs={onOpenApiDocs}
              onToggleCanvas={() => setCanvasOpen((v) => !v)}
              canvasOpen={canvasOpen}
              compact
            />
          </div>
        </div>
      )}
      </div>

      {/* ChatGPT-style Side Canvas Panel */}
      {canvasOpen && (
        <ArtifactCanvasPanel
          isFa={isFa}
          artifact={artifact}
          onChangeCode={(nextCode) =>
            setArtifact((prev) => ({ ...prev, code: nextCode }))
          }
          onClose={() => setCanvasOpen(false)}
          onQuickAction={(actionLabel) => {
            onSendMessage(`${actionLabel}:\n\`\`\`${artifact.language}\n${artifact.code}\n\`\`\``);
          }}
        />
      )}
    </div>
  );
}
