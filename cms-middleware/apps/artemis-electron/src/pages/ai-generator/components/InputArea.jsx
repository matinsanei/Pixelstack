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
    <div className="border-t border-white/[0.06] pt-3">
      <style>{`
        .ai-input-textarea:focus,
        .ai-input-textarea:focus-visible {
          outline: none !important;
          box-shadow: none !important;
        }
      `}</style>

      <form onSubmit={onSubmit} className="flex items-end gap-2">
        <div className="flex-1 relative group">
          <div className="relative flex items-start gap-2 bg-white/[0.02] border border-white/[0.06] rounded-lg px-3 py-2.5
                          group-focus-within:border-purple-500/25 group-focus-within:bg-white/[0.03]
                          transition-all duration-200">
            <div className="flex items-center gap-0.5 pt-0.5">
              <button
                type="button"
                onClick={onDrawingOpen}
                className="p-1.5 rounded text-white/40 hover:text-purple-300 hover:bg-purple-500/10 transition-colors focus:outline-none"
                title="Draw on canvas"
              >
                <PenTool className="w-4 h-4" />
              </button>
              <label className="p-1.5 rounded cursor-pointer text-white/40 hover:text-purple-300 hover:bg-purple-500/10 transition-colors focus:outline-none">
                <Image className="w-4 h-4" />
                <input type="file" className="hidden" accept="image/*" onChange={onImageUpload} />
              </label>
            </div>

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Describe your component or draw it..."
              rows={1}
              disabled={isTyping}
              className="ai-input-textarea flex-1 bg-transparent text-white/85 placeholder:text-white/25 text-sm resize-none
                         min-h-[24px] max-h-[200px] py-2
                         focus:outline-none focus:ring-0 focus:border-transparent
                         disabled:opacity-40 disabled:cursor-not-allowed"
            />

            <div className="hidden sm:flex items-center gap-1 pt-0.5">
              <kbd className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 text-[10px] font-mono text-white/20
                              bg-white/[0.03] border border-white/[0.06] rounded">
                <CornerDownLeft className="w-3 h-3" />
              </kbd>
            </div>
          </div>
        </div>

        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          type="submit"
          disabled={!input.trim() || isTyping}
          className="shrink-0 p-2.5 rounded-lg bg-purple-500/15 border border-purple-500/20 text-purple-400
                     hover:bg-purple-500/25 hover:text-purple-300
                     transition-all disabled:opacity-30 disabled:cursor-not-allowed
                     focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
        >
          <Send className="w-4 h-4" />
        </motion.button>
      </form>
    </div>
  );
}
