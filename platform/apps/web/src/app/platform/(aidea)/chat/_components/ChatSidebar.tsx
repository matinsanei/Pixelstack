// _components/ChatSidebar.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Search, PenSquare, MessageSquare, X } from 'lucide-react';
import { useConversations } from '../_hooks/useConversations';
import { useUnreadCount } from '../_hooks/useUnreadCount';
import { ChatListItem } from './ChatListItem';
import { useChatStore } from '../_store/chatStore';
import clsx from 'clsx';

// ✅ add props interface so we can receive onClose from layout
interface ChatSidebarProps {
  onClose?: () => void; // optional – used in mobile layout
}

export function ChatSidebar({ onClose }: ChatSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { conversations, loading } = useConversations();
  const { totalUnread } = useUnreadCount();
  const [searchQuery, setSearchQuery] = useState('');
  const { conversations: allConvs, setConversations } = useChatStore();

  // Sync conversations with store
  useEffect(() => {
    if (conversations.length > 0) {
      setConversations(conversations);
    }
  }, [conversations, setConversations]);

  const filtered = allConvs.filter((conv) => {
    const q = searchQuery.toLowerCase();
    const name = conv.name?.toLowerCase() || '';
    const lastMsg = conv.lastMessage?.content?.toLowerCase() || '';
    return name.includes(q) || lastMsg.includes(q);
  });

  const pinned = filtered.filter((c) => c.isPinned);
  const unpinned = filtered.filter((c) => !c.isPinned);

  const getActiveId = (): string | null => {
    const match = pathname?.match(/\/chat\/([^/]+)/);
    return match ? match[1] : null;
  };
  const activeId = getActiveId();

  const handleCompose = () => {
    console.log('Compose new message');
    // TODO: open modal
  };

  return (
    <aside className="w-[320px] h-[calc(100dvh-4rem)] flex flex-col bg-[#141419] border-r border-white/10 overflow-hidden">
      {/* Header */}
      <div className="flex-shrink-0 py-3.5 border-b border-white/10 flex items-center justify-between px-4">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-purple-400" />
          <h2 className="text-lg font-semibold text-gray-200">Messages</h2>
          {totalUnread > 0 && (
            <span className="bg-purple-500 text-white text-xs rounded-full px-2 py-0.5 ml-1">
              {totalUnread}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          {/* ✅ show close button only if onClose exists (mobile view) */}
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-full hover:bg-white/5 transition-colors"
              aria-label="Close sidebar"
            >
              <X className="w-5 h-5 text-gray-300" />
            </button>
          )}
          <button
            onClick={handleCompose}
            className="p-2 rounded-full hover:bg-white/5 transition-colors"
            aria-label="New message"
          >
            <PenSquare className="w-5 h-5 text-gray-300" />
          </button>
        </div>
      </div>

      {/* Search box */}
      <div className="flex-shrink-0 p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-white/10 border border-white/10 rounded-lg py-2 pl-9 pr-3 text-sm text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
          />
        </div>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto min-h-0">
        {loading ? (
          <div className="space-y-2 p-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 p-3 animate-pulse">
                <div className="w-12 h-12 rounded-full bg-gray-700" />
                <div className="flex-1">
                  <div className="h-4 bg-gray-700 rounded w-3/4 mb-2" />
                  <div className="h-3 bg-gray-700 rounded w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center text-gray-400 py-8 px-4">
            <p>No conversations found</p>
          </div>
        ) : (
          <div className="pb-2">
            {pinned.length > 0 && (
              <div className="px-3 pt-2 pb-1 text-xs font-medium text-gray-400 uppercase sticky top-0 bg-[#141419]/90 backdrop-blur-sm z-10">
                Pinned
              </div>
            )}
            {pinned.map((conv) => (
              <ChatListItem
                key={conv.id}
                conversation={conv}
                isActive={activeId === conv.id}
                onClick={() => router.push(`/platform/chat/${conv.id}`)}
              />
            ))}
            {unpinned.length > 0 && pinned.length > 0 && (
              <div className="px-3 pt-3 pb-1 text-xs font-medium text-gray-400 uppercase sticky top-0 bg-[#141419]/90 backdrop-blur-sm z-10">
                All chats
              </div>
            )}
            {unpinned.map((conv) => (
              <ChatListItem
                key={conv.id}
                conversation={conv}
                isActive={activeId === conv.id}
                onClick={() => router.push(`/platform/chat/${conv.id}`)}
              />
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
