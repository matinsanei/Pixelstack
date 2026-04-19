// ───────── Basic Types ─────────

export type UserStatus = "online" | "idle" | "dnd" | "offline";

export type MessageStatus =
  | "sending"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export type MessageType =
  | "text"
  | "image"
  | "file"
  | "voice"
  | "code"
  | "system";

export type ChannelType =
  | "text"
  | "voice"
  | "forum"
  | "announcement";


// ───────── User ─────────

export interface User {
  id: string;
  username: string;
  displayName: string;
  status: UserStatus;
  avatarUrl?: string;
}


// ───────── Message Sub Types ─────────

export interface MessageReaction {
  emoji: string;
  count: number;
  userIds: string[];
}

export interface MessageAttachment {
  id: string;
  url: string;
  name: string;
  type: string;
  size?: number;
}

export interface LinkPreview {
  url: string;
  title?: string;
  description?: string;
  image?: string;
}


// ───────── Message ─────────
function isDMConversation(c: Conversation): c is DMConversation {
  return c.type === "dm";
}

function isAIConversation(c: Conversation): c is AIConversation {
  return c.type === "ai";
}

function isGroupConversation(c: Conversation): c is GroupConversation {
  return c.type === "group";
}

function isChannelConversation(c: Conversation): c is ChannelConversation {
  return c.type === "channel";
}

function isDiscussionConversation(c: Conversation): c is DiscussionConversation {
  return c.type === "discussion";
}

export interface Message {
  id: string;
  conversationId: string;

  author: User;

  content: string;
  type: MessageType;

  attachments: MessageAttachment[];
  reactions: MessageReaction[];
  linkPreviews: LinkPreview[];

  isPinned: boolean;
  isEdited: boolean;
  isDeleted: boolean;

  status: MessageStatus;

  createdAt: Date;
  updatedAt: Date;
}


// ───────── Base Conversation ─────────

interface BaseConversation {
  id: string;
  name: string;

  participants: User[];

  unreadCount: number;

  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;

  createdAt: Date;

  lastMessage?: Message;
}


// ───────── AI Conversation ─────────

export interface AIConversation extends BaseConversation {
  type: "ai";

  description?: string;
}


// ───────── DM Conversation ─────────

export interface DMConversation extends BaseConversation {
  type: "dm";
}


// ───────── Group Conversation ─────────

export interface GroupConversation extends BaseConversation {
  type: "group";
}


// ───────── Channel Conversation ─────────

export interface ChannelConversation extends BaseConversation {
  type: "channel";

  channelType: ChannelType;
}


// ───────── Discussion Conversation ─────────

export interface DiscussionConversation extends BaseConversation {
  type: "discussion";

  tags?: string[];
  voteCount?: number;
  isAnswered?: boolean;
}


// ───────── Union Conversation ─────────

export type Conversation =
  | AIConversation
  | DMConversation
  | GroupConversation
  | ChannelConversation
  | DiscussionConversation;


// ───────── Sidebar Section ─────────

export type SidebarSectionType =
  | "ai"
  | "dms"
  | "channels"
  | "discussions";

export interface SidebarSection {
  id: string;
  label: string;

  type: SidebarSectionType;

  isCollapsed: boolean;

  items: Conversation[];
}
