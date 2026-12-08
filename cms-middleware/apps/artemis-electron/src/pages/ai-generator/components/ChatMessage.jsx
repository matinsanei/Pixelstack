// src/pages/ai-generator/components/ChatMessage.jsx
import React, { useState, memo } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { Brain, ChevronDown, ChevronUp, Cpu, User, Bot, AlertTriangle } from 'lucide-react';

const StreamingCursor = memo(() => (
  <span className="inline-flex items-center ml-0.5 translate-y-[1px]">
    <span className="w-[2px] h-[14px] bg-purple-400 rounded-full animate-[pulse_1s_ease-in-out_infinite] shadow-[0_0_6px_rgba(168,85,247,0.5)]" />
  </span>
));

const MarkdownContent = memo(({ content, direction, isStreaming }) => (
  <div
    dir={direction}
    className="prose prose-invert prose-sm max-w-none
               prose-headings:text-white/90 prose-headings:font-semibold prose-headings:tracking-tight
               prose-p:text-white/75 prose-p:leading-relaxed
               prose-a:text-purple-400 prose-a:no-underline hover:prose-a:underline
               prose-strong:text-white/90 prose-strong:font-semibold
               prose-ul:list-disc prose-ol:list-decimal
               prose-table:border-collapse prose-table:w-full
               prose-th:border prose-th:border-white/10 prose-th:px-3 prose-th:py-2 prose-th:bg-white/[0.04]
               prose-td:border prose-td:border-white/10 prose-td:px-3 prose-td:py-2"
  >
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        code({ node, inline, className, children, ...props }) {
          if (inline) {
            return (
              <code className="bg-white/[0.06] text-white/70 px-1.5 py-0.5 rounded text-xs font-mono border border-white/[0.08]" {...props}>
                {children}
              </code>
            );
          }
          return (
            <pre className="bg-black/40 border border-white/[0.08] rounded-lg p-3 overflow-x-auto my-2 text-xs">
              <code className="text-white/75 font-mono" {...props}>
                {children}
              </code>
            </pre>
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
    {isStreaming && <StreamingCursor />}
  </div>
));

const ChatMessage = memo(function ChatMessage({ message, isUser, displaySettings }) {
  const [showReasoning, setShowReasoning] = useState(false);

  if (message.type === 'thinking') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-start pl-10"
      >
        <div className="flex items-center gap-3 px-4 py-2.5 bg-white/[0.02] border border-white/[0.06] rounded-lg">
          <div className="flex gap-1">
            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse" style={{ animationDelay: '0s' }} />
            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
            <span className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
          </div>
          <span className="text-xs text-white/50 tracking-wide uppercase font-medium">Generating</span>
        </div>
      </motion.div>
    );
  }

  const mainContent = message.content || '';
  const reasoning = message.reasoning || '';
  const usage = message.usage || message.tokenUsage || null;
  const modelName = message.model || '';
  const isError = mainContent.startsWith('Error:');

  const direction = displaySettings?.direction || 'ltr';
  const fontFamily = displaySettings?.fontFamily || '';
  const fontSize = displaySettings?.fontSize || '16px';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'} group`}
    >
      <div className={`max-w-[75%] ${isUser ? 'order-1' : 'order-1 pl-4'}`} style={{ direction, fontFamily, fontSize }}>
        {!isUser && (
          <div className="flex items-center gap-2 mb-1.5 px-1">
            <div className="flex items-center justify-center w-5 h-5 rounded bg-white/[0.04] border border-white/[0.08]">
              <Bot className="w-3 h-3 text-white/40" />
            </div>
            <span className="text-[10px] text-white/30 font-medium uppercase tracking-widest">Assistant</span>
          </div>
        )}

        {isUser && (
          <div className="flex items-center gap-2 mb-1.5 px-1 justify-end">
            <span className="text-[10px] text-white/30 font-medium uppercase tracking-widest">You</span>
            <div className="flex items-center justify-center w-5 h-5 rounded bg-white/[0.05] border border-white/10">
              <User className="w-3 h-3 text-white/50" />
            </div>
          </div>
        )}

        {!isUser && reasoning && !isError && (
          <div className="mb-2">
            <button
              onClick={() => setShowReasoning(!showReasoning)}
              className="flex items-center gap-2 px-3 py-1.5 rounded bg-white/[0.02] border border-white/[0.06] text-[11px] text-white/40 hover:text-white/60 hover:bg-white/[0.04] transition-colors w-full"
            >
              <Brain className="w-3 h-3" />
              <span className="flex-1 text-left">Chain of Thought</span>
              {showReasoning ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
            {showReasoning && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-1.5 px-4 py-3 rounded-lg bg-white/[0.02] border border-white/[0.06] text-xs text-white/50 overflow-x-auto max-h-60 overflow-y-auto custom-scrollbar"
              >
                <MarkdownContent content={reasoning} direction={direction} />
              </motion.div>
            )}
          </div>
        )}

        <div
          className={`px-4 py-3 text-[13px] leading-relaxed ${
            isUser
              ? 'bg-indigo-500/10 border border-indigo-500/20 text-white/85 rounded-lg rounded-tr-sm'
              : isError
              ? 'bg-red-500/[0.06] border border-red-500/15 rounded-lg rounded-tl-sm'
              : 'bg-white/[0.02] border border-white/[0.06] text-white/75 rounded-lg rounded-tl-sm'
          }`}
        >
          {isError ? (
            <div className="flex items-start gap-2.5">
              <div className="shrink-0 mt-0.5 w-5 h-5 rounded bg-red-500/10 border border-red-500/20 flex items-center justify-center">
                <AlertTriangle className="w-3 h-3 text-red-400" />
              </div>
              <div className="text-red-300/90">
                <p className="font-medium text-xs text-red-400 mb-1">Generation failed</p>
                <p className="text-red-300/70 text-xs">{mainContent.replace(/^Error:\s*/, '')}</p>
              </div>
            </div>
          ) : message.type === 'image' ? (
            <img src={message.content} alt="upload" className="max-w-xs rounded-lg border border-white/10" />
          ) : (
            <MarkdownContent content={mainContent} direction={direction} isStreaming={message.isStreaming} />
          )}
        </div>

        {!isUser && (modelName || usage) && (
          <div className="mt-1.5 flex items-center gap-3 text-[10px] text-white/25 px-1">
            {modelName && (
              <span className="flex items-center gap-1">
                <Cpu className="w-3 h-3" />
                {modelName}
              </span>
            )}
            {usage && (
              <span className="font-mono">
                {usage.total_tokens.toLocaleString()} tokens
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
});

export default ChatMessage;
