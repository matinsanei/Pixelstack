// _components/ChatHeader.tsx
'use client';

import { Conversation } from '../_types/conversation.types';
import { MoreVertical, Phone, Video, Info, Search, ArrowLeft, Users, BellOff, BellRing, Flag, UserMinus } from 'lucide-react';
import { Menu, Transition } from '@headlessui/react';
import { Fragment } from 'react';
import { useChatStore } from '../_store/chatStore';
import { useRouter } from 'next/navigation';
import clsx from 'clsx';
import { Pin, Trash2 } from 'lucide-react';

interface ChatHeaderProps {
  conversation: Conversation | null;
  onInfoClick: () => void;
  onBackClick?: () => void;
}

export function ChatHeader({ conversation, onInfoClick, onBackClick }: ChatHeaderProps) {
  const router = useRouter();
  const { typingUsers, muteConversation, pinConversation } = useChatStore();

  if (!conversation) return null;

  const isGroup = conversation.type !== 'dm';
  const otherParticipant = !isGroup
    ? conversation.participants.find((p) => p.userId !== 'currentUser')
    : null;
  const displayName = conversation.name || otherParticipant?.userId || 'Unknown';
  const isTyping = typingUsers[conversation.id]?.length > 0;

  const handleMuteToggle = () => {
    muteConversation(conversation.id, !conversation.isMuted);
  };

  const handlePinToggle = () => {
    pinConversation(conversation.id, !conversation.isPinned);
  };

  const menuItems = [
    { label: conversation.isMuted ? 'Unmute' : 'Mute', icon: conversation.isMuted ? BellRing : BellOff, onClick: handleMuteToggle },
    { label: conversation.isPinned ? 'Unpin' : 'Pin', icon: Pin, onClick: handlePinToggle },
    { label: 'Info', icon: Info, onClick: onInfoClick },
    { label: 'Clear chat', icon: Trash2, danger: true, onClick: () => console.log('clear') },
    { label: 'Report', icon: Flag, danger: true, onClick: () => console.log('report') },
    ...(isGroup ? [{ label: 'Leave group', icon: UserMinus, danger: true, onClick: () => console.log('leave') }] : []),
  ];

  return (
    <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10 bg-[#0c0c0e]/80 backdrop-blur-sm">
      <div className="flex items-center gap-3">
        <button
          onClick={onBackClick || (() => router.back())}
          className="md:hidden p-2 -ml-2 rounded-full hover:bg-white/5 transition-colors"
        >
          <ArrowLeft className="w-5 h-5 text-gray-300" />
        </button>
        <div>
          <h2 className="font-semibold text-white">{displayName}</h2>
          <div className="text-xs text-gray-400 mt-0.5">
            {isTyping ? (
              <span className="text-purple-400">Typing...</span>
            ) : isGroup ? (
              `${conversation.participants.length} members`
            ) : otherParticipant ? (
              <span className="flex items-center gap-1">
                <span className={clsx('w-2 h-2 rounded-full', otherParticipant ? 'bg-green-500' : 'bg-gray-500')} />
                {otherParticipant ? 'Online' : 'Offline'}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button className="p-2 rounded-full text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
          <Search className="w-5 h-5" />
        </button>
        <button className="p-2 rounded-full text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
          <Phone className="w-5 h-5" />
        </button>
        <button className="p-2 rounded-full text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
          <Video className="w-5 h-5" />
        </button>

        <Menu as="div" className="relative">
          <Menu.Button className="p-2 rounded-full text-gray-300 hover:text-white hover:bg-white/5 transition-colors">
            <MoreVertical className="w-5 h-5" />
          </Menu.Button>
          <Transition
            as={Fragment}
            enter="transition duration-100 ease-out"
            enterFrom="transform scale-95 opacity-0"
            enterTo="transform scale-100 opacity-100"
            leave="transition duration-75 ease-in"
            leaveFrom="transform scale-100 opacity-100"
            leaveTo="transform scale-95 opacity-0"
          >
            <Menu.Items className="absolute right-0 mt-2 w-48 origin-top-right bg-[#141419] border border-white/10 rounded-lg shadow-xl z-50 focus:outline-none py-1">
              {menuItems.map((item) => (
                <Menu.Item key={item.label}>
                  {({ active }) => (
                    <button
                      onClick={item.onClick}
                      className={clsx(
                        'flex items-center gap-3 w-full px-4 py-2 text-sm transition-colors',
                        active && 'bg-purple-600/20 text-purple-300',
                        !active && (item.danger ? 'text-red-400' : 'text-gray-300')
                      )}
                    >
                      <item.icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  )}
                </Menu.Item>
              ))}
            </Menu.Items>
          </Transition>
        </Menu>
      </div>
    </div>
  );
}
