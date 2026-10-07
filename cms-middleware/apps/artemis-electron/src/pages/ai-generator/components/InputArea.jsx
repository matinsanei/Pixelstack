// src/pages/ai-generator/components/InputArea.jsx
import React, { useRef, useCallback, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send, Image, PenTool, CornerDownLeft } from 'lucide-react';

export default function InputArea({ 
  input, setInput, onSubmit, onDrawingOpen, onImageUpload, isTyping 
}) {
  const textareaRef = useRef(null);

  const adjustHeight = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 200) + 'px';
  }, []);

  useEffect(() => {
    adjustHeight();
  }, [input, adjustHeight]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isTyping) {
        onSubmit(e);
      }
    }
  };

  return (
    <div className="pt-3">
      <style>{`
        .ai-input-textarea:focus,
        .ai-input-textarea:focus-visible {
          outline: none !important;
          box-shadow: none !important;
        }
      `}</style>

      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <div className="flex-1 relative group">
          <div className="relative flex items-start gap-2 bg-white/[0.03] border border-white/10 rounded-xl px-3 py-2.5
                          shadow-[0_8px_30px_rgba(0,0,0,0.35)]
                          group-focus-within:border-white/20 group-focus-within:bg-white/[0.04]
                          group-focus-within:shadow-[0_8px_30px_rgba(0,0,0,0.45)]
                          transition-all duration-200">
            <div className="absolute top-0 left-3 right-3 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none" />
            <div className="flex items-center gap-0.5 pt-0.5">
              <button
                type="button"
                onClick={onDrawingOpen}
                className="p-2 rounded-md text-white/40 hover:text-white hover:bg-white/[0.06] transition-colors focus:outline-none"
                title="Draw on canvas"
                aria-label="Draw on canvas"
              >
                <PenTool className="w-4 h-4" />
              </button>
              <label className="p-2 rounded-md cursor-pointer text-white/40 hover:text-white hover:bg-white/[0.06] transition-colors focus:outline-none">
                <Image className="w-4 h-4" />
                <input type="file" className="hidden" accept="image/*" onChange={onImageUpload} />
              </label>
            </div>

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe your component or draw it…"
              rows={1}
              disabled={isTyping}
              enterKeyHint="send"
              autoComplete="off"
              className="ai-input-textarea flex-1 bg-transparent text-white/90 placeholder:text-white/25 text-sm resize-none
                         min-h-[24px] max-h-[200px] py-2
                         focus:outline-none focus:ring-0 focus:border-transparent
                         disabled:opacity-40 disabled:cursor-not-allowed"
            />

            <div className="hidden sm:flex items-center gap-1.5 pt-1">
              <kbd className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 text-[10px] font-mono text-white/30
                              bg-white/[0.04] border border-white/[0.08] rounded">
                <CornerDownLeft className="w-3 h-3" />
              </kbd>
              <span className="text-[10px] text-white/25 whitespace-nowrap">Enter to send</span>
            </div>
          </div>
        </div>

        <motion.button
          whileTap={{ scale: 0.95 }}
          type="submit"
          disabled={!input.trim() || isTyping}
          className="shrink-0 p-3 rounded-xl bg-white text-black min-w-[44px] min-h-[44px] flex items-center justify-center
                     shadow-[0_8px_24px_rgba(0,0,0,0.4)]
                     hover:bg-white/90
                     transition-all disabled:opacity-30 disabled:cursor-not-allowed
                     focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
          aria-label="Send"
        >
          <Send className="w-4 h-4" />
        </motion.button>
      </form>
    </div>
  );
}
