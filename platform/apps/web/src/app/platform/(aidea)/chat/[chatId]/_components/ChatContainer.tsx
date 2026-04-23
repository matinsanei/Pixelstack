// app/platform/(aidea)/chat/[chatId]/_components/ChatContainer.tsx
'use client';

import { useEffect, useState } from 'react';
import { useChatStore } from '../../_store/chatStore';
import { useConversations } from '../../_hooks/useConversations';
import { useMessages } from '../../_hooks/useMessages';
import { useChatWebSocket } from '../../_hooks/useChatWebSocket';
import { ChatHeader } from '../../_components/ChatHeader';
import { MessageList } from '../../_components/MessageList';
import { MessageInput } from '../../_components/MessageInput';
import { GroupInfoDrawer } from '../../_components/GroupInfoDrawer';
import { useRouter } from 'next/navigation';

interface ChatContainerProps {
  chatId: string;
}

export default function ChatContainer({ chatId }: ChatContainerProps) {
  const router = useRouter();
  const { setActiveChat, conversations } = useChatStore();
  const { refetch } = useConversations(); // to ensure fresh data
  const [replyTo, setReplyTo] = useState<{ id: string; content: string } | null>(null);
  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);

  const conversation = conversations.find((c) => c.id === chatId);
  const { sendMessage } = useMessages(chatId);
  const { isConnected } = useChatWebSocket();

  useEffect(() => {
    setActiveChat(chatId);
    refetch(); // optional
    return () => setActiveChat(null);
  }, [chatId, setActiveChat, refetch]);

  if (!conversation) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-400">Conversation not found</p>
          <button onClick={() => router.push('/platform/chat')} className="text-primary mt-2">
            Back to chats
          </button>
        </div>
      </div>
    );
  }

  const handleSend = (content: string, replyToId?: string, attachments?: any[]) => {
    sendMessage(content, replyToId, attachments);
    setReplyTo(null);
  };

  return (
    <div className="flex flex-col h-[calc(100dvh-4rem)]">
      <ChatHeader
        conversation={conversation}
        onInfoClick={() => setInfoDrawerOpen(true)}
        onBackClick={() => router.push('/platform/chat')}
      />
      <MessageList conversationId={chatId} />
      <MessageInput
        conversationId={chatId}
        onSend={handleSend}
        replyToMessage={replyTo}
        onCancelReply={() => setReplyTo(null)}
      />
      <GroupInfoDrawer
        isOpen={infoDrawerOpen}
        onClose={() => setInfoDrawerOpen(false)}
        conversation={conversation}
      />
    </div>
  );
}