//
// chat.store.ts
// Aidea Chat Module
//
// This file defines the Zustand state management store for all chat-related data.
// It uses Immer middleware for convenient and safe immutable state updates.
// The store is the single source of truth for UI components regarding conversations,
// messages, online presence, and real-time events like typing indicators.
//
// Created by Gemini on 2026/04/23.
// Updated by GapGPT on 2026/04/24.
// Copyright © 2026 Aidea Inc. All rights reserved.
//

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import type {
  Conversation,
  Message,
  Reaction,
} from '../_types/conversation.types';

//
// --- Store State and Actions Interfaces ---
//

/**
 * Defines the shape of the chat state.
 */
export interface ChatState {
  readonly conversations: Conversation[];
  readonly activeChatId: string | null;
  readonly messages: Record<string, Message[]>; // key: conversationId
  readonly onlineUsers: Set<string>;
  readonly typingUsers: Record<string, string[]>; // key: conversationId, value: userIds
  readonly unreadMap: Record<string, number>; // key: conversationId, value: unread count
}

/**
 * Defines the actions available to modify the chat state.
 */
export interface ChatActions {
  readonly setConversations: (conversations: Conversation[]) => void;
  readonly addConversation: (convo: Conversation) => void;
  readonly updateConversation: (convoId: string, updates: Partial<Conversation>) => void;
  readonly setActiveChat: (chatId: string | null) => void;
  readonly setMessages: (conversationId: string, messages: Message[]) => void;
  readonly addMessage: (conversationId: string, message: Message) => void;
  readonly updateMessage: (
    conversationId: string,
    messageId: string,
    updates: Partial<Message>,
  ) => void;
  readonly deleteMessage: (conversationId: string, messageId: string) => void;
  readonly addReaction: (
    conversationId: string,
    messageId: string,
    emoji: string,
    userId: string,
  ) => void;
  readonly removeReaction: (
    conversationId: string,
    messageId: string,
    emoji: string,
    userId: string,
  ) => void;
  readonly markConversationRead: (conversationId: string) => void;
  readonly setOnlineUsers: (users: string[]) => void;
  readonly addTypingUser: (conversationId: string, userId: string) => void;
  readonly removeTypingUser: (conversationId: string, userId: string) => void;

  /**
   * Toggle mute state for a given conversation.
   */
  readonly muteConversation: (conversationId: string, isMuted: boolean) => void;

  /**
   * Toggle pin state for a given conversation.
   */
  readonly pinConversation: (conversationId: string, isPinned: boolean) => void;
}

export type ChatStore = ChatState & ChatActions;

//
// --- Initial State ---
//

const initialState: ChatState = {
  conversations: [],
  activeChatId: null,
  messages: {},
  onlineUsers: new Set(),
  typingUsers: {},
  unreadMap: {},
};

//
// --- Zustand Store Definition ---
//

/**
 * The main Zustand store for the Aidea chat module.
 */
export const useChatStore = create<ChatStore>()(
  immer((set) => ({
    ...initialState,

    setConversations: (conversations) =>
      set((state) => {
        state.conversations = conversations;
        // Populate the unreadMap from the initial conversation data
        conversations.forEach((convo) => {
          state.unreadMap[convo.id] = convo.unreadCount ?? 0;
        });
      }),

    addConversation: (convo) =>
      set((state) => {
        // Avoid adding duplicates
        if (!state.conversations.some((c) => c.id === convo.id)) {
          state.conversations.unshift(convo); // Add to the beginning
        }
      }),

    updateConversation: (convoId, updates) =>
      set((state) => {
        const convoToUpdate = state.conversations.find((c) => c.id === convoId);
        if (convoToUpdate) {
          Object.assign(convoToUpdate, updates);
        }
      }),

    setActiveChat: (chatId) =>
      set((state) => {
        state.activeChatId = chatId;
        if (chatId) {
          // When a chat is activated, mark it as read.
          state.unreadMap[chatId] = 0;
          const convo = state.conversations.find((c) => c.id === chatId);
          if (convo) {
            convo.unreadCount = 0;
          }
        }
      }),

    setMessages: (conversationId, messages) =>
      set((state) => {
        state.messages[conversationId] = messages;
      }),

    addMessage: (conversationId, message) =>
      set((state) => {
        if (!state.messages[conversationId]) {
          state.messages[conversationId] = [];
        }
        state.messages[conversationId].push(message);

        // Update conversation preview and move it to top
        const convoIndex = state.conversations.findIndex((c) => c.id === conversationId);
        if (convoIndex > -1) {
          const convo = state.conversations[convoIndex];
          convo.lastMessage = message;
          convo.updatedAt = message.createdAt;

          // Increment unread count if the chat is not active
          if (state.activeChatId !== conversationId) {
            const prevUnread = convo.unreadCount ?? 0;
            const nextUnread = prevUnread + 1;
            convo.unreadCount = nextUnread;
            state.unreadMap[conversationId] = nextUnread;
          }

          // Move to top
          state.conversations.splice(convoIndex, 1);
          state.conversations.unshift(convo);
        }
      }),

    updateMessage: (conversationId, messageId, updates) =>
      set((state) => {
        const messageList = state.messages[conversationId];
        if (messageList) {
          const messageToUpdate = messageList.find((m) => m.id === messageId);
          if (messageToUpdate) {
            Object.assign(messageToUpdate, updates);
            // Ensure isEdited flag is set on content change
            if ('content' in updates) {
              messageToUpdate.isEdited = true;
            }
          }
        }
      }),

    deleteMessage: (conversationId, messageId) =>
      set((state) => {
        // We prefer to mark as deleted rather than removing it, to preserve conversation flow
        const messageList = state.messages[conversationId];
        const message = messageList?.find((m) => m.id === messageId);
        if (message) {
          message.isDeleted = true;
          message.content = ''; // Clear content
          message.attachments = []; // Clear attachments
        }
      }),

    addReaction: (conversationId, messageId, emoji, userId) =>
      set((state) => {
        const message = state.messages[conversationId]?.find((m) => m.id === messageId);
        if (!message) return;

        message.reactions = message.reactions ?? [];
        let reaction = message.reactions.find((r) => r.emoji === emoji);

        if (reaction) {
          // Add user to existing reaction if not already present
          if (!reaction.userIds.includes(userId)) {
            reaction.userIds.push(userId);
          }
        } else {
          // Create new reaction
          const newReaction: Reaction = { emoji, userIds: [userId] };
          message.reactions.push(newReaction);
        }
      }),

    removeReaction: (conversationId, messageId, emoji, userId) =>
      set((state) => {
        const message = state.messages[conversationId]?.find((m) => m.id === messageId);
        if (!message?.reactions) return;

        const reactionIndex = message.reactions.findIndex((r) => r.emoji === emoji);
        if (reactionIndex > -1) {
          const reaction = message.reactions[reactionIndex];
          reaction.userIds = reaction.userIds.filter((id) => id !== userId);
          // If no users are left for this reaction, remove the reaction itself
          if (reaction.userIds.length === 0) {
            message.reactions.splice(reactionIndex, 1);
          }
        }
      }),

    markConversationRead: (conversationId) =>
      set((state) => {
        state.unreadMap[conversationId] = 0;
        const convo = state.conversations.find((c) => c.id === conversationId);
        if (convo) {
          convo.unreadCount = 0;
        }
      }),

    setOnlineUsers: (users) =>
      set((state) => {
        state.onlineUsers = new Set(users);
      }),

    addTypingUser: (conversationId, userId) =>
      set((state) => {
        state.typingUsers[conversationId] = state.typingUsers[conversationId] ?? [];
        const typingList = state.typingUsers[conversationId];
        if (!typingList.includes(userId)) {
          typingList.push(userId);
        }
      }),

    removeTypingUser: (conversationId, userId) =>
      set((state) => {
        if (state.typingUsers[conversationId]) {
          state.typingUsers[conversationId] = state.typingUsers[conversationId].filter(
            (id) => id !== userId,
          );
          // Clean up empty array
          if (state.typingUsers[conversationId].length === 0) {
            delete state.typingUsers[conversationId];
          }
        }
      }),

    /**
     * Toggle mute state for a conversation.
     */
    muteConversation: (conversationId, isMuted) =>
      set((state) => {
        const convo = state.conversations.find((c) => c.id === conversationId);
        if (convo) {
          convo.isMuted = isMuted;
        }
      }),

    /**
     * Toggle pin state for a conversation.
     */
    pinConversation: (conversationId, isPinned) =>
      set((state) => {
        const convo = state.conversations.find((c) => c.id === conversationId);
        if (!convo) return;

        convo.isPinned = isPinned;

        // Optionally, reorder conversations: pinned first
        state.conversations.sort((a, b) => {
          const aPinned = a.isPinned ? 1 : 0;
          const bPinned = b.isPinned ? 1 : 0;
          if (aPinned !== bPinned) {
            return bPinned - aPinned; // pinned conversations come first
          }
          // Fallback: sort by updatedAt desc if available
          const aTime = a.updatedAt ? new Date(a.updatedAt).getTime() : 0;
          const bTime = b.updatedAt ? new Date(b.updatedAt).getTime() : 0;
          return bTime - aTime;
        });
      }),
  })),
);

//
// --- Custom Hooks and Selectors ---
//

/**
 * A custom hook that provides a convenient way to access the currently
 * active conversation and its messages.
 *
 * @returns An object containing the active conversation and its associated messages,
 *          or null if no conversation is active.
 */
export const useActiveChat = () => {
  const { conversations, activeChatId, messages } = useChatStore((state) => ({
    conversations: state.conversations,
    activeChatId: state.activeChatId,
    messages: state.messages,
  }));

  if (!activeChatId) {
    return { conversation: null, messages: [] };
  }

  const activeConversation =
    conversations.find((c) => c.id === activeChatId) || null;
  const activeMessages = messages[activeChatId] || [];

  return {
    conversation: activeConversation,
    messages: activeMessages,
  };
};
