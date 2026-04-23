// _components/MessageList.tsx
'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { useMessages } from '../_hooks/useMessages';
import { MessageBubble } from './MessageBubble';
import { groupMessagesByDate } from '../_lib/message-helpers';
import { ChevronDownCircle } from 'lucide-react';
import { useChatStore } from '../_store/chatStore';
import clsx from 'clsx';

interface MessageListProps {
  conversationId: string;
}

export function MessageList({ conversationId }: MessageListProps) {
  const { messages, loading, hasMore, loadMore, editMessage, deleteMessage, addReaction, removeReaction } =
    useMessages(conversationId);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const { typingUsers } = useChatStore();
  const prevMessagesLengthRef = useRef(0);
  const isInitialMountRef = useRef(true);

  const scrollToBottom = useCallback((behavior: ScrollBehavior = 'smooth') => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({ top: scrollRef.current.scrollHeight, behavior });
    }
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > prevMessagesLengthRef.current && !isInitialMountRef.current) {
      scrollToBottom('smooth');
    }
    prevMessagesLengthRef.current = messages.length;
    isInitialMountRef.current = false;
  }, [messages.length, scrollToBottom]);

  // Initial scroll to bottom
  useEffect(() => {
    if (messages.length > 0) {
      scrollToBottom('auto');
    }
  }, [conversationId, messages.length, scrollToBottom]);

  // Handle scroll events for loadMore and button visibility
  useEffect(() => {
    const handleScroll = () => {
      if (!scrollRef.current) return;
      const { scrollTop, scrollHeight, clientHeight } = scrollRef.current;
      const isNearBottom = scrollHeight - scrollTop - clientHeight < 100;
      setShowScrollButton(!isNearBottom);
      
      // Load more when scrolling near top
      if (scrollTop < 100 && hasMore && !loading) {
        loadMore();
      }
    };
    
    const ref = scrollRef.current;
    ref?.addEventListener('scroll', handleScroll);
    return () => ref?.removeEventListener('scroll', handleScroll);
  }, [hasMore, loading, loadMore]);

  if (loading && messages.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="animate-pulse text-gray-400">Loading messages...</div>
      </div>
    );
  }

  const grouped = groupMessagesByDate(messages);

  return (
    <div className="flex-1 overflow-y-auto px-4 py-2" ref={scrollRef}>
      {hasMore && (
        <div className="flex justify-center my-2">
          <button
            onClick={loadMore}
            disabled={loading}
            className="text-xs text-primary hover:underline transition-colors"
          >
            {loading ? 'Loading...' : 'Load older messages'}
          </button>
        </div>
      )}
      
      {grouped.map((group, groupIndex) => (
        <div key={`${group.title}-${groupIndex}`}>
          <div className="text-center my-3">
            <span className="text-xs text-gray-400 bg-gray-800/50 px-3 py-1 rounded-full">
              {group.title}
            </span>
          </div>
          {group.messages.map((msg, msgIndex) => {
            const isOwn = msg.senderId === 'currentUser';
            const previousMsg = group.messages[msgIndex - 1];
            const showAvatar = !isOwn && (!previousMsg || previousMsg.senderId !== msg.senderId);
            const senderName = !isOwn && msg.senderId !== 'currentUser'
              ? `User_${msg.senderId.slice(-4)}`
              : undefined;
            
            // ایجاد کلید یکتا با ترکیب id و timestamp
            const uniqueKey = `${msg.id}-${msg.createdAt}-${msgIndex}`;
            
            return (
              <MessageBubble
                key={uniqueKey}
                message={msg}
                isOwn={isOwn}
                showAvatar={showAvatar}
                senderName={senderName}
                onReply={() => {
                  console.log('Reply to', msg.id);
                  // TODO: set replyTo in MessageInput via context or store
                }}
                onEdit={(newContent) => editMessage(msg.id, newContent)}
                onDelete={() => deleteMessage(msg.id)}
                onAddReaction={(emoji) => addReaction(msg.id, emoji)}
                onRemoveReaction={(emoji) => removeReaction(msg.id, emoji)}
              />
            );
          })}
        </div>
      ))}
      
      {showScrollButton && (
        <button
          onClick={() => scrollToBottom()}
          className="fixed bottom-24 right-8 bg-primary rounded-full p-2 shadow-lg hover:bg-primary/80 transition-all duration-200 z-10"
          aria-label="Scroll to bottom"
        >
          <ChevronDownCircle className="w-5 h-5 text-white" />
        </button>
      )}
    </div>
  );
}