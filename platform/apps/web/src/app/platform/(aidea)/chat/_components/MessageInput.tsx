// _components/MessageInput.tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { ArrowUp, Paperclip, Mic, X, CornerUpLeft, Image as ImageIcon, FileText, Trash2 } from 'lucide-react';
import { useChatWebSocket } from '../_hooks/useChatWebSocket';
import clsx from 'clsx';

interface MessageInputProps {
  conversationId: string;
  onSend: (content: string, replyToId?: string, attachments?: any[]) => void;
  replyToMessage?: { id: string; content: string; senderName?: string } | null;
  onCancelReply: () => void;
  isSending?: boolean;
  maxLength?: number;
}

const MAX_MESSAGE_LENGTH = 2000;
const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ALLOWED_FILE_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf', 'text/plain'];

export function MessageInput({
  conversationId,
  onSend,
  replyToMessage,
  onCancelReply,
  isSending = false,
  maxLength = MAX_MESSAGE_LENGTH,
}: MessageInputProps) {
  const [content, setContent] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [isTyping, setIsTyping] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { sendMessage: sendWsMessage } = useChatWebSocket();
const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
const sendTimeoutRef = useRef<NodeJS.Timeout | null>(null);


  // Cleanup
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      if (sendTimeoutRef.current) clearTimeout(sendTimeoutRef.current);
    };
  }, []);

  const handleTyping = useCallback(() => {
    if (!isTyping) {
      setIsTyping(true);
      sendWsMessage('typing', { conversationId, isTyping: true });
    }
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      setIsTyping(false);
      sendWsMessage('typing', { conversationId, isTyping: false });
    }, 2000);
  }, [conversationId, isTyping, sendWsMessage]);

  // Auto-resize textarea (no scrollbar)
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      const newHeight = Math.min(textareaRef.current.scrollHeight, 140);
      textareaRef.current.style.height = `${newHeight}px`;
      textareaRef.current.style.overflowY = 'hidden';
    }
  }, [content]);

  const validateFile = (file: File): string | null => {
    if (file.size > MAX_FILE_SIZE) return `${file.name} exceeds 10MB`;
    if (!ALLOWED_FILE_TYPES.includes(file.type) && !file.type.startsWith('image/')) {
      return `${file.name} type not supported`;
    }
    return null;
  };

  const handleAttachFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    const validFiles: File[] = [];
    let errorMsg = null;
    for (const file of fileArray) {
      const err = validateFile(file);
      if (err) { errorMsg = err; break; }
      validFiles.push(file);
    }
    if (errorMsg) {
      setError(errorMsg);
      setTimeout(() => setError(null), 3000);
    } else if (validFiles.length + attachments.length > 5) {
      setError('Max 5 attachments');
      setTimeout(() => setError(null), 3000);
    } else {
      setAttachments(prev => [...prev, ...validFiles]);
    }
  };

  const removeAttachment = (index: number) => {
    setAttachments(prev => prev.filter((_, i) => i !== index));
  };

  const clearAllAttachments = () => setAttachments([]);

  const handleSend = useCallback(() => {
    if ((!content.trim() && attachments.length === 0) || isSending) return;
    if (content.length > maxLength) {
      setError(`Message too long (max ${maxLength})`);
      setTimeout(() => setError(null), 3000);
      return;
    }
    if (sendTimeoutRef.current) return;
    sendTimeoutRef.current = setTimeout(() => {
      onSend(content, replyToMessage?.id, attachments.map(f => ({
        id: URL.createObjectURL(f),
        name: f.name,
        type: f.type,
        size: f.size,
        url: URL.createObjectURL(f),
      })));
      setContent('');
      setAttachments([]);
      onCancelReply();
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      setIsTyping(false);
      sendWsMessage('typing', { conversationId, isTyping: false });
      sendTimeoutRef.current = null;

    }, 200);
  }, [content, attachments, isSending, maxLength, onSend, replyToMessage, onCancelReply, conversationId, sendWsMessage]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
    if (e.key === 'Escape' && replyToMessage) onCancelReply();
  };

  const canSend = content.trim().length > 0 || attachments.length > 0;

  return (
    <div className="border-t border-white/10 bg-gradient-to-r from-gray-900/95 to-gray-950/95 backdrop-blur-sm">
      {error && (
        <div className="mx-4 mt-2 px-3 py-1.5 bg-red-500/90 text-white text-xs rounded-lg animate-fade-in">
          {error}
        </div>
      )}

      {/* Reply preview */}
      {replyToMessage && (
        <div className="px-4 pt-2 pb-1 flex items-center justify-between bg-white/5 border-b border-white/5">
          <div className="flex items-center gap-2 text-sm">
            <CornerUpLeft className="w-4 h-4 text-primary" />
            <span className="text-gray-400">Replying to</span>
            <span className="font-medium text-white">{replyToMessage.senderName || 'User'}</span>
            <span className="text-gray-500 truncate max-w-[200px]">“{replyToMessage.content.slice(0, 40)}”</span>
          </div>
          <button onClick={onCancelReply} className="p-1 rounded-full hover:bg-white/10">
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>
      )}

      {/* Attachments preview */}
      {attachments.length > 0 && (
        <div className="px-4 pt-2 flex flex-wrap gap-2">
          {attachments.map((file, idx) => (
            <div key={idx} className="group flex items-center gap-2 bg-gray-800/70 rounded-lg px-2 py-1 border border-gray-700 hover:border-primary/50">
              {file.type.startsWith('image/') ? <ImageIcon className="w-4 h-4 text-primary" /> : <FileText className="w-4 h-4 text-gray-400" />}
              <span className="text-gray-200 text-xs max-w-[120px] truncate">{file.name}</span>
              <button onClick={() => removeAttachment(idx)} className="opacity-0 group-hover:opacity-100 p-0.5 rounded-full hover:bg-gray-700">
                <Trash2 className="w-3 h-3 text-red-400" />
              </button>
            </div>
          ))}
          <button onClick={clearAllAttachments} className="text-xs text-gray-500 hover:text-gray-300">Clear</button>
        </div>
      )}

      {/* Main input row */}
      <div className="flex items-end gap-2 p-3">
        {/* Attach button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="p-2 rounded-full hover:bg-white/10 transition-all text-gray-400 hover:text-primary hover:scale-105"
          title="Attach file"
        >
          <Paperclip className="w-5 h-5" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept={ALLOWED_FILE_TYPES.join(',')}
          className="hidden"
          onChange={e => e.target.files && handleAttachFiles(e.target.files)}
        />

        {/* Textarea – no scrollbar */}
        <textarea
          ref={textareaRef}
          value={content}
          onChange={e => {
            const val = e.target.value.slice(0, maxLength);
            setContent(val);
            if (val) handleTyping();
          }}
          onKeyDown={handleKeyDown}
          placeholder="Message... (↵ to send)"
          rows={1}
          className="flex-1 bg-gray-950/80 border border-gray-700 rounded-xl px-4 py-2.5 text-white resize-none overflow-y-hidden focus:outline-none focus:border-primary/80 focus:ring-1 focus:ring-primary/50 transition-all"
        />

        {/* Send button – only bright when active */}
        <button
          onClick={handleSend}
          disabled={!canSend || isSending}
          className={clsx(
            'p-2.5 rounded-full transition-all duration-200',
            canSend && !isSending
              ? 'bg-gradient-to-r from-primary to-primary/80 text-white shadow-md hover:scale-105 hover:shadow-primary/30 active:scale-95'
              : 'bg-gray-700 text-gray-500 cursor-not-allowed'
          )}
          aria-label="Send message"
        >
          {isSending ? (
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <ArrowUp className="w-5 h-5" />
          )}
        </button>

        {/* Voice button (future) */}
        <button className="p-2 rounded-full hover:bg-white/10 text-gray-400 hover:text-primary transition-all">
          <Mic className="w-5 h-5" />
        </button>
      </div>

      {/* Subtle hint */}
      <div className="px-4 pb-2 text-[10px] text-gray-500 flex justify-between">
        <span>Enter to send • Shift+Enter new line</span>
        <span>{attachments.length}/5 files</span>
      </div>
    </div>
  );
}