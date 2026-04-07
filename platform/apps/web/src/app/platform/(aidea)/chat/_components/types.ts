// ─── Chat Types ───────────────────────────────────────────────
export type MessageType =
  | "text"
  | "image"
  | "video"
  | "audio"
  | "file"
  | "voice"
  | "sticker"
  | "gif"
  | "link_preview"
  | "code"
  | "ai_response"
  | "system";

export type ChannelType = "text" | "voice" | "announcement" | "forum";
export type ConversationType = "dm" | "group" | "channel" | "discussion" | "ai";
export type UserStatus = "online" | "idle" | "dnd" | "offline";
export type MessageStatus = "sending" | "sent" | "delivered" | "read" | "failed";

export interface User {
  id: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  status: UserStatus;
  isBot?: boolean;
  isAI?: boolean;
  roles?: string[];
  lastSeen?: Date;
}

export interface Attachment {
  id: string;
  type: "image" | "video" | "audio" | "voice" | "file" | "gif";
  url: string;
  name: string;
  size: number;          // bytes
  mimeType: string;
  width?: number;        // for image/video
  height?: number;       // for image/video
  duration?: number;     // for audio/video/voice in seconds
  waveform?: number[];   // for voice messages (amplitude array)
  thumbnail?: string;    // for video
  blurHash?: string;     // for images
}

export interface Reaction {
  emoji: string;
  count: number;
  userIds: string[];
  hasReacted: boolean;   // current user
}

export interface MessageReply {
  messageId: string;
  authorName: string;
  preview: string;       // first 100 chars of message
  attachmentType?: Attachment["type"];
}

export interface LinkPreview {
  url: string;
  title: string;
  description?: string;
  image?: string;
  siteName?: string;
  favicon?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  author: User;
  content: string;       // markdown
  type: MessageType;
  attachments: Attachment[];
  reactions: Reaction[];
  reply?: MessageReply;
  linkPreviews: LinkPreview[];
  threadCount?: number;  // for Discord-style threads
  isPinned: boolean;
  isEdited: boolean;
  editedAt?: Date;
  isDeleted: boolean;
  status: MessageStatus;
  createdAt: Date;
  updatedAt: Date;
  // AI specific
  aiModel?: string;
  aiTokensUsed?: number;
  aiStreamDone?: boolean;
}

export interface Conversation {
  id: string;
  type: ConversationType;
  name: string;
  description?: string;
  avatarUrl?: string;
  participants: User[];
  lastMessage?: Message;
  unreadCount: number;
  isPinned: boolean;
  isMuted: boolean;
  isArchived: boolean;
  createdAt: Date;
  // Channel specific
  channelType?: ChannelType;
  categoryId?: string;
  // Discussion specific
  tags?: string[];
  isAnswered?: boolean;
  voteCount?: number;
}

export interface Category {
  id: string;
  name: string;
  channels: Conversation[];
  isCollapsed: boolean;
}

export interface SidebarSection {
  id: string;
  label: string;
  type: "ai" | "dms" | "channels" | "discussions";
  items: Conversation[];
  isCollapsed: boolean;
}

// ─── AI Chat Types ────────────────────────────────────────────
export type AIModel =
  | "aidea-default"
  | "gpt-4o"
  | "gpt-4o-mini"
  | "claude-3-5-sonnet"
  | "claude-3-haiku"
  | "gemini-1-5-pro"
  | "gemini-1-5-flash"
  | "llama-3-70b"
  | "custom";

export interface AIConversation extends Conversation {
  model: AIModel;
  systemPrompt?: string;
  temperature?: number;
  contextIdeas?: string[]; // linked idea IDs
}




// chat/_components/types.ts - اضافه کن به انتهای فایل

export interface VoiceMessage {
  id: string;
  url: string;
  duration: number; // seconds
  waveform: number[]; // amplitude data for visualization
  transcription?: string;
}

export interface ReadReceipt {
  userId: string;
  userName: string;
  userAvatar?: string;
  readAt: Date;
}

export interface Reaction {
  emoji: string;
  count: number;
  userIds: string[];
  users: string[];
}

export interface DMMessage {
  id: string;
  content: string;
  senderId: string;
  senderName: string;
  senderAvatar?: string;
  timestamp: Date;
  edited?: boolean;
  editedAt?: Date;
  deleted?: boolean;
  
  // Reply
  replyTo?: {
    id: string;
    content: string;
    senderName: string;
    type: 'text' | 'voice' | 'image' | 'file';
  };
  
  // Voice
  voiceMessage?: VoiceMessage;
  
  // Attachments
  attachments?: {
    id: string;
    name: string;
    url: string;
    type: 'image' | 'video' | 'file';
    size: number;
    mimeType: string;
    thumbnail?: string;
    width?: number;
    height?: number;
  }[];
  
  // Social
  reactions: Reaction[];
  readReceipts: ReadReceipt[];
  
  // Status
  status: 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
  isPinned?: boolean;
  isStarred?: boolean;
}

export interface DMConversation {
  id: string;
  participant: {
    id: string;
    name: string;
    avatar?: string;
    status: 'online' | 'idle' | 'dnd' | 'offline';
    statusMessage?: string;
    role?: string;
    joinedAt?: Date;
    lastSeen?: Date;
  };
  messages: DMMessage[];
  isTyping: boolean;
  isPinned: boolean;
  isMuted: boolean;
  unreadCount: number;
  lastActivity: Date;
}
