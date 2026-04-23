// _hooks/useUnreadCount.ts
import { useMemo, useCallback } from 'react';
import { useChatStore } from '../_store/chatStore';
import { toast } from 'sonner';

export function useUnreadCount() {
  const { conversations, unreadMap, updateConversation } = useChatStore();

  const totalUnread = useMemo(() => {
    return Object.values(unreadMap).reduce((sum, count) => sum + count, 0);
  }, [unreadMap]);

  const unreadByConversation = useMemo(() => {
    return unreadMap;
  }, [unreadMap]);

  const markAllAsRead = useCallback(async () => {
    // به‌روزرسانی optimistic
    const updates: Promise<any>[] = [];
    Object.keys(unreadMap).forEach((convId) => {
      if (unreadMap[convId] > 0) {
        updateConversation(convId, { unreadCount: 0 });
        // TODO: فراخوانی API برای علامت‌گذاری خوانده شده
      }
    });
    toast.success('All conversations marked as read');
  }, [unreadMap, updateConversation]);

  return { totalUnread, unreadByConversation, markAllAsRead };
}