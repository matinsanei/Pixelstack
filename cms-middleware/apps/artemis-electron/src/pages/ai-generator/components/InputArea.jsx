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
    <div className="border-t border-purple-500/20 pt-3">
      {/* استایل داخلی برای حذف کامل outline/ring پیش‌فرض مرورگر */}
      <style>{`
        .ai-input-textarea:focus,
        .ai-input-textarea:focus-visible {
          outline: none !important;
          box-shadow: none !important;
        }
      `}</style>

      <form onSubmit={onSubmit} className="flex items-end gap-2.5">
        <div className="flex-1 relative group">
          {/* Glow layer */}
          <div className="absolute -inset-[1px] rounded-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 pointer-events-none
                          bg-gradient-to-r from-purple-500/20 via-blue-500/10 to-purple-500/20 blur-sm" />

          <div className="relative flex items-start gap-2 bg-white/[0.03] border border-purple-500/20 rounded-xl px-3 py-2.5
                          group-focus-within:border-purple-400/40 group-focus-within:bg-white/[0.05]
                          transition-all duration-200">
            <div className="flex items-center gap-0.5 pt-0.5">
              <button
                type="button"
                onClick={onDrawingOpen}
                className="p-1.5 rounded-lg text-white/50 hover:text-purple-300 hover:bg-purple-500/10 transition-colors focus:outline-none"
                title="Draw on canvas"
              >
                <PenTool className="w-4 h-4" />
              </button>
              <label className="p-1.5 rounded-lg cursor-pointer text-white/50 hover:text-purple-300 hover:bg-purple-500/10 transition-colors focus:outline-none">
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
              className="ai-input-textarea flex-1 bg-transparent text-white placeholder:text-white/30 text-sm resize-none
                         min-h-[24px] max-h-[200px] py-2
                         focus:outline-none focus:ring-0 focus:border-transparent
                         disabled:opacity-40 disabled:cursor-not-allowed"
            />

            <div className="hidden sm:flex items-center gap-1 pt-0.5">
              <kbd className="inline-flex items-center justify-center h-5 min-w-[20px] px-1.5 text-[10px] font-mono text-white/30
                              bg-white/5 border border-white/10 rounded-md">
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
          className="shrink-0 p-2.5 bg-purple-600/30 border border-purple-400/30 rounded-xl text-purple-300
                     hover:bg-purple-600/50 hover:text-white hover:shadow-lg hover:shadow-purple-500/20
                     transition-all disabled:opacity-40 disabled:cursor-not-allowed
                     focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050505]"
        >
          <Send className="w-4 h-4" />
        </motion.button>
      </form>
    </div>
  );
}