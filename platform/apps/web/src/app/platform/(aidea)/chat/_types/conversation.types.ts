//
// Aidea Chat Module
//
// This file contains all the core type definitions, interfaces, and enums
// for the Aidea real-time chat functionality. These types ensure data consistency
// and provide strong type-checking across the application, from the database
// layer to the frontend components.
//
// Created by Gemini on 2026/04/23.
// Copyright © 2026 Aidea Inc. All rights reserved.
//

//
// --- Enums and Literal Types ---
//

/**
 * Defines the type of a conversation.
 * - dm: Direct Message between two users.
 * - group: A conversation with multiple participants.
 * - channel: A one-to-many broadcast-style conversation.
 */
export type ChatType = 'dm' | 'group' | 'channel';

/**
 * Represents the delivery status of a message.
 * This is crucial for providing real-time feedback to the user.
 */
export enum MessageStatus {
  SENDING = 'sending',
  SENT = 'sent',
  DELIVERED = 'delivered',
  READ = 'read',
  FAILED = 'failed',
}

/**
 * Defines the role of a participant within a group or channel.
 * This is used for managing permissions and capabilities.
 */
export enum ParticipantRole {
  OWNER = 'owner',
  ADMIN = 'admin',
  MEMBER = 'member',
}

//
// --- Core Data Interfaces ---
//

/**
 * Represents a file or media attached to a message.
 */
export interface Attachment {
  /**
   * Unique identifier for the attachment (e.g., UUID).
   */
  readonly id: string;

  /**
   * The type of the attachment.
   */
  readonly type: 'image' | 'file' | 'audio';

  /**
   * A direct URL to access the attachment content.
   */
  readonly url: string;

  /**
   * The original display name of the file.
   */
  readonly name: string;

  /**
   * The size of the file in bytes. Optional.
   */
  readonly size?: number;

  /**
   * The MIME type of the file (e.g., 'image/jpeg', 'application/pdf'). Optional.
   */
  readonly mimeType?: string;
}

/**
 * Represents a reaction emoji added to a message.
 */
export interface Reaction {
  /**
   * The Unicode representation of the emoji.
   */
  readonly emoji: string;

  /**
   * A list of user IDs who have added this specific reaction.
   */
  readonly userIds: string[];
}

/**
 * The core interface for a single chat message.
 */
export interface Message {
  /**
   * Unique identifier for the message (e.g., UUID).
   */
  readonly id: string;

  /**
   * The ID of the conversation this message belongs to. Foreign key to Conversation.
   */
  readonly conversationId: string;

  /**
   * The ID of the user who sent the message. Foreign key to User.
   */
  readonly senderId: string;

  /**
   * The text content of the message.
   */
  content: string;

  /**
   * The ISO 8601 timestamp when the message was created.
   */
  readonly createdAt: string;

  /**
   * The ISO 8601 timestamp of the last update. Populated only if the message is edited.
   */
  updatedAt?: string;

  /**
   * The ID of the message this one is replying to. Optional.
   */
  readonly replyToId?: string;

  /**
   * An array of reactions applied to this message. Optional.
   */
  reactions?: Reaction[];

  /**
   * An array of attachments included in this message. Optional.
   */
   attachments?: Attachment[];

  /**
   * A flag indicating if the message has been edited.
   */
  isEdited?: boolean;

  /**
   * A flag indicating if the message has been soft-deleted.
   */
  isDeleted?: boolean;

  /**
   * The current delivery status of the message. Optional.
   */
  status?: MessageStatus;
}

/**
 * Represents a user's participation in a conversation.
 */
export interface Participant {
  /**
   * The unique identifier of the user. Foreign key to User.
   */
  readonly userId: string;

  /**
   * The role of the user within the conversation.
   */
  role: ParticipantRole;

  /**
   * The ISO 8601 timestamp when the user joined the conversation.
   */
  readonly joinedAt: string;

  /**
   * The ISO 8601 timestamp of the last time the user was seen active in the conversation. Optional.
   */
  lastSeenAt?: string;
}

/**
 * Represents a single chat conversation, which can be a DM, group, or channel.
 */
export interface Conversation {
  /**
   * Unique identifier for the conversation (e.g., UUID).
   */
  readonly id: string;

  /**
   * The type of the conversation.
   */
  readonly type: ChatType;

  /**
   * The display name of the conversation (e.g., group name). Optional for DMs.
   */
  name?: string;

  /**
   * A URL to the conversation's avatar image. Optional.
   */
  avatar?: string;

  /**
   * The most recent message sent in the conversation. Used for previews. Optional.
   */
  lastMessage?: Message;

  /**
   * The ISO 8601 timestamp indicating up to when the current user has read messages. Optional.
   */
  lastReadAt?: string;

  /**
   * The number of unread messages for the current user.
   */
  unreadCount: number;

  /**
   * An array of all participants in the conversation.
   */
  participants: Participant[];

  /**
   * A flag indicating if the conversation is pinned by the current user.
   */
  isPinned?: boolean;

  /**
   * A flag indicating if the conversation is muted by the current user.
   */
  isMuted?: boolean;

  /**
   * The ISO 8601 timestamp when the conversation was created.
   */
  readonly createdAt: string;

  /**
   * The ISO 8601 timestamp of the last update (e.g., new message, participant change).
   */
  updatedAt?: string;
}

/**
 * Represents a real-time typing notification. This is a transient object,
 * typically handled via WebSockets and not persisted in the database.
 */
export interface TypingIndicator {
  /**
   * The ID of the conversation where typing is occurring.
   */
  readonly conversationId: string;

  /**
   * The ID of the user who is typing.
   */
  readonly userId: string;

  /**
   * The display name of the user who is typing.
   */
  readonly userName: string;

  /**
   * The Unix timestamp (in milliseconds) of the typing event. Used to time out the indicator.
   */
  readonly timestamp: number;
}
