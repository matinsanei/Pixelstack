// _components/ChatListItem.tsx
'use client';

import { Conversation } from '../_types/conversation.types';
import { formatMessageTime } from '../_lib/message-helpers';
import { Users, Pin, BellOff } from 'lucide-react';
import clsx from 'clsx';
import { useChatStore } from '../_store/chatStore';

interface ChatListItemProps {
  conversation: Conversation;
  isActive: boolean;
  onClick: () => void;
}

export function ChatListItem({ conversation, isActive, onClick }: ChatListItemProps) {
  const { onlineUsers } = useChatStore();
  const isGroup = conversation.type === 'group' || conversation.type === 'channel';
  const isDM = conversation.type === 'dm';

  // برای DM: شرکت‌کننده دیگر کیست؟
  const otherParticipant = isDM
    ? conversation.participants.find((p) => p.userId !== 'currentUser')
    : null;
  const displayName = conversation.name || otherParticipant?.userId || 'Unknown';
  const isOnline = isDM && otherParticipant && onlineUsers.has(otherParticipant.userId);

  const lastMsg = conversation.lastMessage;
  let preview = '';
  if (lastMsg) {
    if (lastMsg.isDeleted) preview = 'Deleted message';
    else preview = lastMsg.content.slice(0, 50);
  } else {
    preview = 'No messages yet';
  }

  const time = lastMsg ? formatMessageTime(lastMsg.createdAt) : '';

  return (
    <div
      onClick={onClick}
      className={clsx(
        'flex items-start gap-3 p-3 cursor-pointer transition-all duration-150 mx-2 rounded-xl mt-1',
        isActive
          ? 'bg-gray-800/60 hover:bg-gray-800/70'
          : 'hover:bg-gray-800/30'
      )}
    >
      {/* Avatar */}
      <div className="relative flex-shrink-0">
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white font-bold text-lg">
          {isGroup ? <Users className="w-6 h-6" /> : displayName.charAt(0).toUpperCase()}
        </div>
        {isDM && isOnline && (
          <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 rounded-full ring-2 ring-surface" />
        )}
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <div className="flex justify-between items-baseline">
          <span
            className={clsx(
              'truncate max-w-[140px]',
              conversation.unreadCount > 0 ? 'font-semibold text-white' : 'text-gray-200'
            )}
          >
            {displayName}
          </span>
          <span className="text-xs text-gray-400 flex-shrink-0 ml-2">{time}</span>
        </div>
        <div className="flex justify-between items-center mt-1">
          <p className="text-sm text-gray-400 truncate">{preview}</p>
          <div className="flex items-center gap-1 ml-2">
            {conversation.isPinned && <Pin className="w-3 h-3 text-gray-400" />}
            {conversation.isMuted && <BellOff className="w-3 h-3 text-gray-500" />}
            {conversation.unreadCount > 0 && (
              <span className="bg-primary text-white text-xs font-medium rounded-full min-w-[20px] h-5 px-1 flex items-center justify-center">
                {conversation.unreadCount}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}