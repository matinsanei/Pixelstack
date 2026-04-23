//
// message.utils.ts
// Aidea Chat Module
//
// This file provides a collection of pure utility functions for processing,
// formatting, and grouping chat messages. These helpers are designed to be
// reusable and decoupled from any specific UI framework.
//
// Created by Gemini on 2026/04/23.
// Copyright © 2026 Aidea Inc. All rights reserved.
//

import { Message, MessageStatus } from '../_types/conversation.types';

// --- Type Definitions for internal use ---

/**
 * Represents a group of messages under a specific date-related title.
 */
export interface DateGroupedMessages {
  title: string;
  messages: Message[];
}

/**
 * Represents the structure of a reply preview.
 */
export interface ReplyPreview {
  senderName: string;
  contentPreview: string;
}

// --- Date and Time Formatting ---

/**
 * Checks if two date strings represent the same calendar day.
 * @param date1 - The first ISO date string.
 * @param date2 - The second ISO date string.
 * @returns True if both dates are on the same day, false otherwise.
 */
export const isSameDay = (date1: string, date2: string): boolean => {
  const d1 = new Date(date1);
  const d2 = new Date(date2);
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
};

/**
 * Formats a date string into a locale-sensitive time string (e.g., '10:30 AM').
 * Uses the browser's default locale.
 * @param dateString - The ISO date string to format.
 * @returns A formatted time string.
 */
export const formatMessageTime = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true, // Set to false for 24-hour format based on locale preference
  }).format(date);
};

/**
 * Formats a date string into a human-readable date (e.g., 'Jan 12, 2025').
 * @param dateString - The ISO date string to format.
 * @returns A formatted date string.
 */
export const formatMessageDate = (dateString: string): string => {
  const date = new Date(dateString);
  return new Intl.DateTimeFormat('en-US', { // Use a specific locale for consistent format
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
};

// --- Message Content Handling ---

/**
 * Strips basic Markdown formatting from a string to create a plain text version.
 * This is useful for previews and notifications.
 * @param content - The message content, potentially with Markdown.
 * @returns The plain text representation of the content.
 */
export const extractTextFromContent = (content: string): string => {
  return content
    // Remove headers, blockquotes, and lists
    .replace(/^[#>\s-*]+/gm, '')
    // Remove bold, italic, strikethrough
    .replace(/([*_~`]){1,3}(.*?)\1{1,3}/g, '$2')
    // Remove images, keeping alt text
    .replace(/!\[(.*?)\]\(.*?\)/g, '$1')
    // Remove links, keeping the link text
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    // Remove inline code
    .replace(/`([^`]+)`/g, '$1')
    // Collapse multiple newlines
    .replace(/\n{2,}/g, '\n')
    .trim();
};

/**
 * Builds a preview object for a replied message.
 * @param replyToMessage - The full message object that is being replied to.
 * @param users - A map or function to resolve user names from IDs. For this example, we'll use senderId.
 * @returns An object with senderName and contentPreview, or null if no message is provided.
 */
export const buildReplyPreview = (replyToMessage?: Message): ReplyPreview | null => {
  if (!replyToMessage) {
    return null;
  }

  const contentPreview = extractTextFromContent(replyToMessage.content);
  const MAX_PREVIEW_LENGTH = 70;

  return {
    // In a real app, you would resolve senderId to a user's display name.
    // e.g., `senderName: getUserById(replyToMessage.senderId)?.name || 'User'`
    senderName: replyToMessage.senderId,
    contentPreview: contentPreview.length > MAX_PREVIEW_LENGTH
      ? `${contentPreview.substring(0, MAX_PREVIEW_LENGTH)}...`
      : contentPreview,
  };
};

// --- Message Status and Grouping ---

/**
 * Returns a simple string representation for a message status, intended for UI mapping.
 * @param status - The MessageStatus enum member.
 * @returns A string like 'sent', 'read', or null.
 */
export const getMessageStatusRepresentation = (status?: MessageStatus): string | null => {
    if (!status) {
        return null;
    }
    // This function returns a simple string key. The UI layer would then map
    // this key to a specific icon component (e.g., a single check, double check).
    switch (status) {
        case MessageStatus.SENDING:
            return 'sending';
        case MessageStatus.SENT:
            return 'sent';
        case MessageStatus.DELIVERED:
            return 'delivered';
        case MessageStatus.READ:
            return 'read';
        case MessageStatus.FAILED:
            return 'failed';
        default:
            return null;
    }
}


/**
 * Groups an array of messages by date into sections like 'Today', 'Yesterday', etc.
 * @param messages - An array of Message objects, assumed to be pre-sorted newest to oldest.
 * @returns An array of objects, where each object contains a title and the messages for that date group.
 */
export const groupMessagesByDate = (messages: Message[]): DateGroupedMessages[] => {
  if (!messages || messages.length === 0) {
    return [];
  }

  const groups: { [key: string]: Message[] } = {};

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

  // Set time to the start of the day for accurate date-only comparisons
  today.setHours(0, 0, 0, 0);
  yesterday.setHours(0, 0, 0, 0);
  sevenDaysAgo.setHours(0, 0, 0, 0);

  messages.forEach((message) => {
    const messageDate = new Date(message.createdAt);
    messageDate.setHours(0, 0, 0, 0);

    let groupKey: string;

    if (messageDate.getTime() === today.getTime()) {
      groupKey = 'Today';
    } else if (messageDate.getTime() === yesterday.getTime()) {
      groupKey = 'Yesterday';
    } else if (messageDate > sevenDaysAgo) {
      groupKey = 'Previous 7 Days';
    } else {
      groupKey = 'Older';
    }

    if (!groups[groupKey]) {
      groups[groupKey] = [];
    }
    groups[groupKey].push(message);
  });

  const orderedGroupTitles = ['Today', 'Yesterday', 'Previous 7 Days', 'Older'];
  
  return orderedGroupTitles
    .filter(title => groups[title]) // Only include titles that have messages
    .map(title => ({
      title,
      // Messages within a group should be in chronological order (oldest to newest) for display
      messages: groups[title].reverse(),
    }));
};
