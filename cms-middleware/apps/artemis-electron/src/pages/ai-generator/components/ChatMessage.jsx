// src/pages/ai-generator/components/ChatMessage.jsx
import React, { useState, memo } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { Brain, ChevronDown, ChevronUp, Cpu } from 'lucide-react';

const MarkdownContent = memo(({ content, direction }) => (
  <div
    dir={direction}
    className="prose prose-invert prose-sm max-w-none
               prose-headings:text-white prose-headings:font-semibold
               prose-p:text-white/80 prose-p:leading-relaxed
               prose-a:text-purple-400 prose-a:no-underline hover:prose-a:underline
               prose-strong:text-white prose-strong:font-bold
               prose-ul:list-disc prose-ol:list-decimal
               prose-table:border-collapse prose-table:w-full
               prose-th:border prose-th:border-white/20 prose-th:px-3 prose-th:py-2 prose-th:bg-white/5
               prose-td:border prose-td:border-white/20 prose-td:px-3 prose-td:py-2"
  >
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        code({ node, inline, className, children, ...props }) {
          if (inline) {
            return (
              <code className="bg-white/10 text-purple-300 px-1.5 py-0.5 rounded text-xs font-mono" {...props}>
                {children}
              </code>
            );
          }
          return (
            <pre className="bg-black/30 border border-white/10 rounded-lg p-3 overflow-x-auto my-2 text-xs">
              <code className="text-white/80 font-mono" {...props}>
                {children}
              </code>
            </pre>
          );
        },
      }}
    >
      {content}
    </ReactMarkdown>
  </div>
));

const ChatMessage = memo(function ChatMessage({ message, isUser, displaySettings }) {
  const [showReasoning, setShowReasoning] = useState(false);

  if (message.type === 'thinking') {
    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex justify-start"
      >
        <div className="max-w-[80%] px-4 py-3 rounded-2xl bg-white/[0.03] border border-purple-500/20 flex items-center gap-3">
          <div className="flex gap-1">
            <span className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '0s' }} />
            <span className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '0.2s' }} />
            <span className="w-2 h-2 bg-purple-400 rounded-full animate-pulse" style={{ animationDelay: '0.4s' }} />
          </div>
          <span className="text-sm text-white/70">Thinking...</span>
        </div>
      </motion.div>
    );
  }

  const mainContent = message.content || '';
  const reasoning = message.reasoning || '';
  const usage = message.usage || message.tokenUsage || null;
  const modelName = message.model || '';
  const isError = mainContent.startsWith('❌ Error:');

  // تنظیمات نمایش
  const direction = displaySettings?.direction || 'ltr';
  const fontFamily = displaySettings?.fontFamily || '';
  const fontSize = displaySettings?.fontSize || '16px';

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div className="max-w-[80%]" style={{ direction, fontFamily, fontSize }}>
        {!isUser && reasoning && !isError && (
          <div className="mb-2">
            <button
              onClick={() => setShowReasoning(!showReasoning)}
              className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-purple-500/20 text-xs text-purple-300 hover:bg-white/[0.06] transition-colors w-full"
            >
              <Brain className="w-3.5 h-3.5" />
              <span className="flex-1 text-left">Chain of Thought</span>
              {showReasoning ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
            {showReasoning && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="mt-2 px-4 py-3 rounded-xl bg-purple-500/5 border border-purple-400/20 text-xs text-white/60 overflow-x-auto max-h-60 overflow-y-auto custom-scrollbar"
              >
                <MarkdownContent content={reasoning} direction={direction} />
              </motion.div>
            )}
          </div>
        )}

        <div
          className={`px-4 py-2.5 rounded-2xl text-sm ${
            isUser
              ? 'bg-purple-600/20 border border-purple-400/30 text-white/90'
              : isError
              ? 'bg-red-500/10 border border-red-400/30 text-red-300'
              : 'bg-white/[0.03] border border-white/10 text-white/80'
          }`}
        >
          {message.type === 'image' ? (
            <img src={message.content} alt="upload" className="max-w-xs rounded-lg" />
          ) : (
            <MarkdownContent content={mainContent} direction={direction} />
          )}
        </div>

        {!isUser && (modelName || usage) && (
          <div className="mt-2 flex items-center gap-3 text-[10px] text-white/30 px-1">
            {modelName && (
              <span className="flex items-center gap-1">
                <Cpu className="w-3 h-3" />
                {modelName}
              </span>
            )}
            {usage && (
              <span>
                Tokens: {usage.total_tokens} (in: {usage.prompt_tokens}, out: {usage.completion_tokens})
              </span>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
});

export default ChatMessage;
