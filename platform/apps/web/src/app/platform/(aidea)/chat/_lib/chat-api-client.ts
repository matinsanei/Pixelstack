//
// chat.api.ts
// Aidea Chat Module API Client
//
// This file provides a client for interacting with the Aidea Chat API.
// It uses axios for making HTTP requests and includes a comprehensive mock
// layer to simulate network delay and data for development purposes.
// All methods are asynchronous and return Promises.
//
// Created by Gemini on 2026/04/23.
// Copyright © 2026 Aidea Inc. All rights reserved.
//

import axios, { AxiosInstance } from 'axios';
import {
  Conversation,
  Message,
  Attachment,
  Participant,
  ParticipantRole,
  MessageStatus,
  ChatType,
} from '../_types/conversation.types';

// --- API Configuration ---

const MOCK_NETWORK_DELAY = 300; // ms

// Create a configured axios instance
const apiClient: AxiosInstance = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// --- Interceptors for Centralized Error Handling ---

// This interceptor will catch any network or API errors and format them consistently.
apiClient.interceptors.response.use(
  (response) => response, // Directly return successful responses
  (error) => {
    let errorMessage = 'An unexpected error occurred.';
    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      console.error('API Error Response:', error.response.data);
      errorMessage = error.response.data?.message || `Error ${error.response.status}: ${error.response.statusText}`;
    } else if (error.request) {
      // The request was made but no response was received
      console.error('API No Response:', error.request);
      errorMessage = 'The server did not respond. Please check your network connection.';
    } else {
      // Something happened in setting up the request that triggered an Error
      console.error('API Request Setup Error:', error.message);
      errorMessage = error.message;
    }
    // Instead of just returning, we reject the promise to allow .catch() in components
    return Promise.reject(new Error(errorMessage));
  }
);


// --- Mock Data Layer ---
// In a real application, this section would not exist.
// It simulates a backend database for development.

const CURRENT_USER_ID = 'user-me';

const mockDb = (() => {
  const users = [
    { id: CURRENT_USER_ID, name: 'You' },
    { id: 'user-2', name: 'Alice', avatar: 'https://i.pravatar.cc/150?u=user-2' },
    { id: 'user-3', name: 'Bob', avatar: 'https://i.pravatar.cc/150?u=user-3' },
    { id: 'user-4', name: 'Charlie', avatar: 'https://i.pravatar.cc/150?u=user-4' },
  ];

  const conversations: Conversation[] = [];
  const messages: Message[] = [];

  const generateMockMessages = (convoId: string, participants: Participant[]): Message[] => {
    const convoMessages: Message[] = [];
    for (let i = 0; i < 20; i++) {
      const sender = participants[Math.floor(Math.random() * participants.length)];
      const createdAt = new Date(Date.now() - (20 - i) * 60 * 60 * 1000).toISOString(); // Messages from the last 20 hours
      convoMessages.push({
        id: `msg-${convoId}-${i}`,
        conversationId: convoId,
        senderId: sender.userId,
        content: `This is mock message number ${i + 1} for conversation ${convoId}. Random number: ${Math.random()}`,
        createdAt: createdAt,
        status: MessageStatus.READ,
      });
    }
    return convoMessages;
  };
  
  // Create 3 DM conversations
  for (let i = 2; i <= 4; i++) {
    const otherUser = users[i - 1];
    const convoId = `dm-convo-${i}`;
    const participants: Participant[] = [
      { userId: CURRENT_USER_ID, role: ParticipantRole.MEMBER, joinedAt: new Date().toISOString() },
      { userId: otherUser.id, role: ParticipantRole.MEMBER, joinedAt: new Date().toISOString() },
    ];
    const convoMessages = generateMockMessages(convoId, participants);
    messages.push(...convoMessages);
    
    conversations.push({
      id: convoId,
      type: 'dm' as ChatType,
      name: otherUser.name,
      avatar: otherUser.avatar,
      participants: participants,
      lastMessage: convoMessages[convoMessages.length - 1],
      unreadCount: Math.floor(Math.random() * 3),
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      updatedAt: convoMessages[convoMessages.length - 1].createdAt,
    });
  }

  // Create 1 Group conversation
  const groupConvoId = 'group-convo-1';
  const groupParticipants: Participant[] = [
    { userId: CURRENT_USER_ID, role: ParticipantRole.ADMIN, joinedAt: new Date().toISOString() },
    { userId: 'user-2', role: ParticipantRole.MEMBER, joinedAt: new Date().toISOString() },
    { userId: 'user-3', role: ParticipantRole.MEMBER, joinedAt: new Date().toISOString() },
  ];
  const groupMessages = generateMockMessages(groupConvoId, groupParticipants);
  messages.push(...groupMessages);

  conversations.push({
    id: groupConvoId,
    type: 'group' as ChatType,
    name: 'Project Team',
    avatar: 'https://i.pravatar.cc/150?u=group-1',
    participants: groupParticipants,
    lastMessage: groupMessages[groupMessages.length - 1],
    unreadCount: 5,
    isPinned: true,
    createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(),
    updatedAt: groupMessages[groupMessages.length - 1].createdAt,
  });

  return { conversations, messages };
})();


// --- API Client Methods ---

/**
 * A collection of methods to interact with the Chat API.
 */
export const chatApi = {
  /**
   * Fetches the list of conversations for the current user.
   * @returns A promise that resolves to an array of conversations.
   */
  async getConversations(): Promise<Conversation[]> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      // In a real app: const response = await apiClient.get<Conversation[]>('/conversations');
      // return response.data;
      return JSON.parse(JSON.stringify(mockDb.conversations)); // Return a deep copy
    } catch (error) {
      console.error('Failed to get conversations:', error);
      throw new Error('Could not fetch conversations.');
    }
  },

  /**
   * Fetches messages for a specific conversation.
   * @param conversationId The ID of the conversation.
   * @param limit The maximum number of messages to return.
   * @param before The message ID to fetch messages before (for pagination).
   * @returns A promise that resolves to an array of messages.
   */
  async getMessages(conversationId: string, limit: number = 20, before?: string): Promise<Message[]> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      let convoMessages = mockDb.messages
        .filter(m => m.conversationId === conversationId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      if (before) {
        const beforeMessageIndex = convoMessages.findIndex(m => m.id === before);
        if (beforeMessageIndex > -1) {
          convoMessages = convoMessages.slice(beforeMessageIndex + 1);
        }
      }
      
      return JSON.parse(JSON.stringify(convoMessages.slice(0, limit)));
    } catch (error) {
      console.error(`Failed to get messages for ${conversationId}:`, error);
      throw new Error('Could not fetch messages.');
    }
  },

  /**
   * Sends a new message to a conversation.
   * @param conversationId The ID of the conversation.
   * @param content The text content of the message.
   * @param replyToId The ID of the message being replied to.
   * @param attachments An array of attachments.
   * @returns A promise that resolves to the newly created message.
   */
  async sendMessage(conversationId: string, content: string, replyToId?: string, attachments?: Attachment[]): Promise<Message> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      const newMessage: Message = {
        id: `msg-${Date.now()}`,
        conversationId,
        senderId: CURRENT_USER_ID,
        content,
        createdAt: new Date().toISOString(),
        status: MessageStatus.SENT,
        ...(replyToId && { replyToId }),
        ...(attachments && { attachments }),
      };
      
      mockDb.messages.push(newMessage);
      
      const convo = mockDb.conversations.find(c => c.id === conversationId);
      if (convo) {
        convo.lastMessage = newMessage;
        convo.updatedAt = newMessage.createdAt;
      }
      
      return JSON.parse(JSON.stringify(newMessage));
    } catch (error) {
      console.error('Failed to send message:', error);
      throw new Error('Message could not be sent.');
    }
  },

  /**
   * Updates the content of an existing message.
   * @param messageId The ID of the message to update.
   * @param content The new text content.
   * @returns A promise that resolves when the update is complete.
   */
  async updateMessage(messageId: string, content: string): Promise<void> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      const message = mockDb.messages.find(m => m.id === messageId);
      if (message && message.senderId === CURRENT_USER_ID) {
        message.content = content;
        message.isEdited = true;
        message.updatedAt = new Date().toISOString();
      } else {
        throw new Error('Message not found or permission denied.');
      }
    } catch (error) {
      console.error('Failed to update message:', error);
      throw new Error('Could not update message.');
    }
  },

  /**
   * Deletes a message.
   * @param messageId The ID of the message to delete.
   * @returns A promise that resolves when the deletion is complete.
   */
  async deleteMessage(messageId: string): Promise<void> {
    try {
      // MOCK IMPLEMENTATION (soft delete)
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      const message = mockDb.messages.find(m => m.id === messageId);
      if (message && message.senderId === CURRENT_USER_ID) {
        message.isDeleted = true;
        message.content = ''; // Clear content for privacy
        message.attachments = [];
      } else {
        throw new Error('Message not found or permission denied.');
      }
    } catch (error) {
      console.error('Failed to delete message:', error);
      throw new Error('Could not delete message.');
    }
  },

  /**
   * Adds a reaction to a message.
   * @param messageId The ID of the message.
   * @param emoji The emoji character to add.
   * @returns A promise that resolves when the reaction is added.
   */
  async addReaction(messageId: string, emoji: string): Promise<void> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      const message = mockDb.messages.find(m => m.id === messageId);
      if (!message) throw new Error('Message not found.');

      if (!message.reactions) message.reactions = [];
      
      let reaction = message.reactions.find(r => r.emoji === emoji);
      if (reaction) {
        if (!reaction.userIds.includes(CURRENT_USER_ID)) {
          reaction.userIds.push(CURRENT_USER_ID);
        }
      } else {
        message.reactions.push({ emoji, userIds: [CURRENT_USER_ID] });
      }
    } catch (error) {
      console.error('Failed to add reaction:', error);
      throw new Error('Could not add reaction.');
    }
  },
  
  /**
   * Removes a reaction from a message.
   * @param messageId The ID of the message.
   * @param emoji The emoji character to remove.
   * @returns A promise that resolves when the reaction is removed.
   */
  async removeReaction(messageId: string, emoji: string): Promise<void> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      const message = mockDb.messages.find(m => m.id === messageId);
      if (!message || !message.reactions) return;

      const reactionIndex = message.reactions.findIndex(r => r.emoji === emoji);
      if (reactionIndex > -1) {
        const userIndex = message.reactions[reactionIndex].userIds.indexOf(CURRENT_USER_ID);
        if (userIndex > -1) {
          message.reactions[reactionIndex].userIds.splice(userIndex, 1);
        }
        // If no users are left for this reaction, remove the reaction object itself
        if (message.reactions[reactionIndex].userIds.length === 0) {
          message.reactions.splice(reactionIndex, 1);
        }
      }
    } catch (error) {
      console.error('Failed to remove reaction:', error);
      throw new Error('Could not remove reaction.');
    }
  },

  /**
   * Creates a new group conversation.
   * @param name The name of the group.
   * @param participantIds An array of user IDs to include in the group.
   * @returns A promise that resolves to the newly created conversation.
   */
  async createGroup(name: string, participantIds: string[]): Promise<Conversation> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      
      const allParticipantIds = [...new Set([CURRENT_USER_ID, ...participantIds])];
      const participants: Participant[] = allParticipantIds.map(id => ({
        userId: id,
        role: id === CURRENT_USER_ID ? ParticipantRole.OWNER : ParticipantRole.MEMBER,
        joinedAt: new Date().toISOString(),
      }));

      const newConversation: Conversation = {
        id: `group-convo-${Date.now()}`,
        type: 'group',
        name,
        participants,
        unreadCount: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      mockDb.conversations.unshift(newConversation); // Add to top of list
      return JSON.parse(JSON.stringify(newConversation));
    } catch (error) {
      console.error('Failed to create group:', error);
      throw new Error('Could not create group.');
    }
  },

  /**
   * Marks all messages in a conversation as read up to a certain message.
   * @param conversationId The ID of the conversation.
   * @param messageId The ID of the last message that was read.
   * @returns A promise that resolves when the action is complete.
   */
  async markAsRead(conversationId: string, messageId: string): Promise<void> {
    try {
      // MOCK IMPLEMENTATION
      await new Promise(resolve => setTimeout(resolve, MOCK_NETWORK_DELAY));
      const conversation = mockDb.conversations.find(c => c.id === conversationId);
      if (conversation) {
        conversation.unreadCount = 0;
        // In a real app, you would also update lastReadAt timestamp or similar
      } else {
        throw new Error('Conversation not found.');
      }
    } catch (error) {
      console.error('Failed to mark as read:', error);
      throw new Error('Could not mark conversation as read.');
    }
  },
};

export default chatApi;
