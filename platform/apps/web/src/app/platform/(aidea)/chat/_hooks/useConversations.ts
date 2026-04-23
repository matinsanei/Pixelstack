// _hooks/useConversations.ts
import { useEffect, useState, useCallback } from 'react';
import { useChatStore } from '../_store/chatStore';
import { Conversation ,ParticipantRole } from '../_types/conversation.types';
import { toast } from 'sonner';

// Mock API - بعداً با import واقعی جایگزین می‌شود
const mockFetchConversations = (): Promise<Conversation[]> => {
  return new Promise((resolve) => {
    setTimeout(() => {
      const mock: Conversation[] = [
        {
          id: 'conv1',
          type: 'dm',
          name: 'Dr. Sarah Chen',
          avatar: '',
          unreadCount: 2,
          participants: [
  { userId: 'user1', role: ParticipantRole.MEMBER, joinedAt: new Date().toISOString() },
],

          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          lastMessage: {
            id: 'msg1',
            conversationId: 'conv1',
            senderId: 'user2',
            content: 'I read your paper on AI ethics. Let’s collaborate.',
            createdAt: new Date().toISOString(),
            isEdited: false,
            isDeleted: false,
          },
        },
        {
          id: 'conv2',
          type: 'group',
          name: 'Web3 Builders',
          avatar: '',
          unreadCount: 0,
          participants: [],
          createdAt: new Date().toISOString(),
          isPinned: true,
        },
        {
          id: 'conv3',
          type: 'dm',
          name: 'Alex Rivera',
          avatar: '',
          unreadCount: 5,
          participants: [],
          createdAt: new Date().toISOString(),
        },
      ];
      resolve(mock);
    }, 300);
  });
};

export function useConversations() {
  const { conversations, setConversations, updateConversation } = useChatStore();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchConversations = useCallback(async () => {
    try {
      setLoading(true);
      const data = await mockFetchConversations();
      setConversations(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to load conversations'));
      toast.error('Failed to load conversations');
    } finally {
      setLoading(false);
    }
  }, [setConversations]);

  const pinConversation = useCallback(
    (id: string, pinned: boolean) => {
      updateConversation(id, { isPinned: pinned });
      toast.success(pinned ? 'Conversation pinned' : 'Conversation unpinned');
      // TODO: call API
    },
    [updateConversation]
  );

  const muteConversation = useCallback(
    (id: string, muted: boolean) => {
      updateConversation(id, { isMuted: muted });
      toast.success(muted ? 'Conversation muted' : 'Conversation unmuted');
      // TODO: call API
    },
    [updateConversation]
  );

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  return {
    conversations,
    loading,
    error,
    refetch: fetchConversations,
    pinConversation,
    muteConversation,
  };
}