import React from 'react';
import { motion } from 'framer-motion';
import { Send, Image, PenTool } from 'lucide-react';

export default function InputArea({ 
  input, setInput, onSubmit, onDrawingOpen, onImageUpload, isTyping 
}) {
  return (
    <div className="border-t border-purple-500/20 pt-3">
      <form onSubmit={onSubmit} className="flex items-center gap-2">
        <div className="flex-1 flex items-center gap-2 bg-white/[0.03] border border-purple-500/20 rounded-xl px-3 py-2">
          <button
            type="button"
            onClick={onDrawingOpen}
            className="p-1 rounded-lg text-white/50 hover:text-white/80 hover:bg-white/[0.04] transition-colors"
            title="Draw on canvas"
          >
            <PenTool className="w-5 h-5" />
          </button>
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Describe your component..."
            className="flex-1 bg-transparent text-white placeholder:text-white/30 focus:outline-none text-sm"
            disabled={isTyping}
          />
          <label className="cursor-pointer text-white/50 hover:text-white/80 transition-colors">
            <Image className="w-5 h-5" />
            <input type="file" className="hidden" accept="image/*" onChange={onImageUpload} />
          </label>
        </div>
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          type="submit"
          disabled={!input.trim() || isTyping}
          className="p-2.5 bg-purple-600/30 border border-purple-400/30 rounded-xl text-purple-300 hover:bg-purple-600/50 hover:text-white transition-all disabled:opacity-40"
        >
          <Send className="w-5 h-5" />
        </motion.button>
      </form>
    </div>
  );
}