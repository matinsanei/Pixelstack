import React from 'react';
import { motion } from 'framer-motion';

export default function ChatMessage({ message, isUser }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
    >
      <div
        className={`max-w-[80%] px-4 py-2.5 rounded-2xl text-sm ${
          isUser
            ? 'bg-purple-600/20 border border-purple-400/30 text-white/90'
            : 'bg-white/[0.03] border border-white/10 text-white/80'
        }`}
      >
        {message.type === 'image' ? (
          <img src={message.content} alt="upload" className="max-w-xs rounded-lg" />
        ) : (
          <p className="leading-relaxed whitespace-pre-wrap">{message.content}</p>
        )}
      </div>
    </motion.div>
  );
}