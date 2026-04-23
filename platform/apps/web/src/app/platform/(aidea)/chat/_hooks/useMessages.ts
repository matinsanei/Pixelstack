// _hooks/useMessages.ts
import { useEffect, useState, useCallback, useRef } from 'react';
import { useChatStore } from '../_store/chatStore';
import { Message, Attachment, MessageStatus } from '../_types/conversation.types';

import { toast } from 'sonner';

// Mock API
const mockFetchMessages = (conversationId: string, limit = 30, before?: string): Promise<Message[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const baseMessages: Message[] = [];
      for (let i = 1; i <= limit; i++) {
        baseMessages.push({
          id: `${conversationId}_msg_${i}`,
          conversationId,
          senderId: i % 2 === 0 ? 'currentUser' : 'otherUser',
          content: `This is message number ${i}. ${before ? 'Earlier batch' : 'Recent'}`,
          createdAt: new Date(Date.now() - i * 60000).toISOString(),
          isEdited: false,
          isDeleted: false,
          reactions: [],
        });
      }
      resolve(baseMessages.reverse()); // oldest first
    }, 200);
  });
};

const mockSendMessage = async (conversationId: string, content: string, replyToId?: string, attachments?: Attachment[]): Promise<Message> => {
  await new Promise((resolve) => setTimeout(resolve, 500));
  return {
    id: `temp_${Date.now()}`,
    conversationId,
    senderId: 'currentUser',
    content,
    createdAt: new Date().toISOString(),
    replyToId,
    attachments,
    status: MessageStatus.SENT,

    isEdited: false,
    isDeleted: false,
  };
};

export function useMessages(conversationId: string | null) {
  const { messages, setMessages, addMessage, updateMessage, deleteMessage, addReaction, removeReaction } =
    useChatStore();
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [sending, setSending] = useState(false);
  const oldestTimestampRef = useRef<string | null>(null);

  const conversationMessages = conversationId ? (messages[conversationId] || []) : [];

  const loadInitial = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    try {
      const fetched = await mockFetchMessages(conversationId, 30);
      setMessages(conversationId, fetched);
      if (fetched.length > 0) {
        oldestTimestampRef.current = fetched[0].createdAt;
      }
      setHasMore(fetched.length === 30);
    } catch (err) {
      toast.error('Failed to load messages');
    } finally {
      setLoading(false);
    }
  }, [conversationId, setMessages]);

  const loadMore = useCallback(async () => {
    if (!conversationId || !hasMore || loading) return;
    setLoading(true);
    try {
      const older = await mockFetchMessages(conversationId, 30, oldestTimestampRef.current || undefined);
      if (older.length === 0) {
        setHasMore(false);
      } else {
        const existing = messages[conversationId] || [];
        setMessages(conversationId, [...older, ...existing]);
        oldestTimestampRef.current = older[0].createdAt;
        setHasMore(older.length === 30);
      }
    } catch (err) {
      toast.error('Failed to load more messages');
    } finally {
      setLoading(false);
    }
  }, [conversationId, hasMore, loading, messages, setMessages]);

  const sendMessage = useCallback(
    async (content: string, replyToId?: string, attachments?: Attachment[]) => {
      if (!conversationId) return;
      setSending(true);
      const optimisticMessage: Message = {
        id: `optimistic_${Date.now()}`,
        conversationId,
        senderId: 'currentUser',
        content,
        createdAt: new Date().toISOString(),
        replyToId,
        attachments,
          status: MessageStatus.SENDING,

        isEdited: false,
        isDeleted: false,
      };
      addMessage(conversationId, optimisticMessage);
      try {
        const realMessage = await mockSendMessage(conversationId, content, replyToId, attachments);
        updateMessage(conversationId, optimisticMessage.id, realMessage);
        toast.success('Message sent');
      } catch (err) {
          updateMessage(conversationId, optimisticMessage.id, { status: MessageStatus.FAILED });

        toast.error('Failed to send message');
      } finally {
        setSending(false);
      }
    },
    [conversationId, addMessage, updateMessage]
  );

  const editMessage = useCallback(
    async (messageId: string, newContent: string) => {
      if (!conversationId) return;
      const original = conversationMessages.find((m) => m.id === messageId);
      if (!original) return;
      updateMessage(conversationId, messageId, { content: newContent, isEdited: true, updatedAt: new Date().toISOString() });
      try {
        // TODO: API call
        toast.success('Message edited');
      } catch {
        updateMessage(conversationId, messageId, original);
        toast.error('Failed to edit message');
      }
    },
    [conversationId, conversationMessages, updateMessage]
  );

  const deleteMsg = useCallback(
    async (messageId: string) => {
      if (!conversationId) return;
      const original = conversationMessages.find((m) => m.id === messageId);
      if (!original) return;
      deleteMessage(conversationId, messageId);
      try {
        // TODO: API call
        toast.success('Message deleted');
      } catch {
        if (original) addMessage(conversationId, original);
        toast.error('Failed to delete message');
      }
    },
    [conversationId, conversationMessages, deleteMessage, addMessage]
  );

  const addReactionToMessage = useCallback(
    async (messageId: string, emoji: string) => {
      if (!conversationId) return;
      addReaction(conversationId, messageId, emoji, 'currentUser');
      try {
        // TODO: API call
      } catch {
        removeReaction(conversationId, messageId, emoji, 'currentUser');
        toast.error('Failed to add reaction');
      }
    },
    [conversationId, addReaction, removeReaction]
  );

  const removeReactionFromMessage = useCallback(
    async (messageId: string, emoji: string) => {
      if (!conversationId) return;
      removeReaction(conversationId, messageId, emoji, 'currentUser');
      try {
        // TODO: API call
      } catch {
        addReaction(conversationId, messageId, emoji, 'currentUser');
        toast.error('Failed to remove reaction');
      }
    },
    [conversationId, removeReaction, addReaction]
  );

  useEffect(() => {
    if (conversationId) {
      loadInitial();
    }
  }, [conversationId, loadInitial]);

  return {
    messages: conversationMessages,
    loading,
    hasMore,
    loadMore,
    sendMessage,
    editMessage,
    deleteMessage: deleteMsg,
    addReaction: addReactionToMessage,
    removeReaction: removeReactionFromMessage,
    sending,
  };
}