// chat/_components/types.ts

export type MessageStatus = 'sending' | 'sent' | 'delivered' | 'read' | 'failed';
export type MessageType = 'text' | 'image' | 'file' | 'voice' | 'code' | 'system' | 'ai' | 'ai_response';
export type ConversationType = 'dm' | 'channel' | 'ai' | 'group';
export type UserStatus = 'online' | 'away' | 'busy' | 'offline';
export type ChannelType = 'public' | 'private' | 'announcement';
export interface DMMessage extends Omit<Message, "replyTo"> {
  senderName: string;
  senderAvatar?: string | null;
  timestamp: string | Date;
  deleted?: boolean;
  isPinned?: boolean;
  readReceipts?: ReadReceipt[];

  // مدل جدید و صحیح که reply-preview.tsx انتظار دارد
  replyTo?: {
    id: string;
    content: string;
    senderName: string;
    type: "text" | "voice" | "image" | "file";
  };
}


export interface ReadReceipt {
  userId: string;
  userName: string;
  userAvatar: string | null;
  readAt: Date;
}

export interface VoiceMessage {
  id: string;
  url: string;
  duration: number;
  waveform: number[];
}


export interface User {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  status: UserStatus;
  role?: string;
  lastSeen?: string;
  bio?: string;
  timezone?: string;
}

export interface MessageReaction {
  emoji: string;
  count: number;
  userIds: string[];
}

export interface MessageAttachment {
  id: string;
  name: string;
  size: number;
  type: string;
  url: string;
  thumbnail?: string;
}

export interface Message {
  id: string;
  conversationId: string;
  
  content: string;
  type: MessageType;
  senderId: string;
  sender: Pick<User, 'id' | 'name' | 'username' | 'avatar' | 'role'>;
  status: MessageStatus;
  reactions: MessageReaction[];
  attachments: MessageAttachment[];
  replyTo?: Pick<Message, 'id' | 'content' | 'sender'>;
  editedAt?: string;
  createdAt: string;
  isAI?: boolean;
  voiceMessage?: VoiceMessage;
  codeLanguage?: string;
  metadata?: Record<string, unknown>;
}

export interface Channel {
  id: string;
  name: string;
  slug: string;
  description: string;
  type: ChannelType;
  memberCount: number;
  isJoined: boolean;
  isPinned: boolean;
  isMuted: boolean;
  unreadCount: number;
  lastMessage?: Pick<Message, 'id' | 'content' | 'createdAt' | 'sender'>;
  createdAt: string;
  topic?: string;
  tags: string[];
}

export interface DirectMessage {
  id: string;
  participant: User;
  unreadCount: number;
  isPinned: boolean;
  isMuted: boolean;
  lastMessage?: Pick<Message, 'id' | 'content' | 'createdAt' | 'sender'>;
  createdAt: string;
}

export interface AIConversation {
  id: string;
  title: string;
  model: string;
  messageCount: number;
  lastMessage?: Pick<Message, 'id' | 'content' | 'createdAt'>;
  createdAt: string;
  updatedAt: string;
  isPinned: boolean;
  tags: string[];
}

export interface SidebarSection {
  id: string;
  label: string;
  type: ConversationType;
  collapsed: boolean;
  items: Channel[] | DirectMessage[] | AIConversation[];
}

// ─── Mock Data ────────────────────────────────────────────────

export const MOCK_USERS: User[] = [
  {
    id: 'u1',
    name: 'Sara Ahmadi',
    username: 'sara.ahmadi',
    avatar: null,
    status: 'online',
    role: 'Product Designer',
    lastSeen: '2026-04-09T10:00:00Z',
    bio: 'Designing experiences that matter.',
    timezone: 'Asia/Tehran',
  },
  {
    id: 'u2',
    name: 'Reza Karimi',
    username: 'reza.karimi',
    avatar: null,
    status: 'away',
    role: 'Senior Engineer',
    lastSeen: '2026-04-09T09:30:00Z',
    bio: 'Building scalable systems.',
    timezone: 'Europe/Berlin',
  },
  {
    id: 'u3',
    name: 'Nadia Hosseini',
    username: 'nadia.h',
    avatar: null,
    status: 'busy',
    role: 'AI Researcher',
    lastSeen: '2026-04-09T08:00:00Z',
    bio: 'LLMs, Agents, and everything in between.',
    timezone: 'America/New_York',
  },
  {
    id: 'u4',
    name: 'Ali Moradi',
    username: 'ali.moradi',
    avatar: null,
    status: 'offline',
    role: 'Backend Developer',
    lastSeen: '2026-04-08T20:00:00Z',
    bio: 'APIs and microservices.',
    timezone: 'Asia/Tehran',
  },
  {
    id: 'me',
    name: 'You',
    username: 'current.user',
    avatar: null,
    status: 'online',
    role: 'Full Stack Developer',
    timezone: 'Asia/Tehran',
  },
];

export const MOCK_CHANNELS: Channel[] = [
  {
    id: 'ch1',
    name: 'general',
    slug: 'general',
    description: 'General discussions for the whole team',
    type: 'public',
    memberCount: 128,
    isJoined: true,
    isPinned: true,
    isMuted: false,
    unreadCount: 5,
    topic: 'Team-wide announcements and discussions',
    tags: ['team', 'general'],
    lastMessage: {
      id: 'm1',
      content: 'Has anyone reviewed the new design specs?',
      createdAt: '2026-04-09T09:55:00Z',
      sender: { id: 'u1', name: 'Sara Ahmadi', username: 'sara.ahmadi', avatar: null },
    },
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ch2',
    name: 'engineering',
    slug: 'engineering',
    description: 'All things technical — architecture, code reviews, deployments',
    type: 'public',
    memberCount: 64,
    isJoined: true,
    isPinned: false,
    isMuted: false,
    unreadCount: 12,
    topic: 'Current sprint: v2.4.0 release',
    tags: ['tech', 'code'],
    lastMessage: {
      id: 'm2',
      content: 'PR #284 is ready for review',
      createdAt: '2026-04-09T10:05:00Z',
      sender: { id: 'u2', name: 'Reza Karimi', username: 'reza.karimi', avatar: null },
    },
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ch3',
    name: 'design-system',
    slug: 'design-system',
    description: 'Component library, tokens, and design decisions',
    type: 'private',
    memberCount: 18,
    isJoined: true,
    isPinned: false,
    isMuted: true,
    unreadCount: 0,
    tags: ['design', 'ui'],
    createdAt: '2026-02-01T00:00:00Z',
  },
  {
    id: 'ch4',
    name: 'announcements',
    slug: 'announcements',
    description: 'Official company announcements',
    type: 'announcement',
    memberCount: 256,
    isJoined: true,
    isPinned: true,
    isMuted: false,
    unreadCount: 1,
    tags: ['company'],
    lastMessage: {
      id: 'm3',
      content: 'Q1 2026 results are out — record revenue!',
      createdAt: '2026-04-08T12:00:00Z',
      sender: { id: 'u3', name: 'Nadia Hosseini', username: 'nadia.h', avatar: null },
    },
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ch5',
    name: 'random',
    slug: 'random',
    description: 'Off-topic conversations and fun stuff',
    type: 'public',
    memberCount: 96,
    isJoined: false,
    isPinned: false,
    isMuted: false,
    unreadCount: 0,
    tags: ['fun'],
    createdAt: '2026-01-15T00:00:00Z',
  },
];

export const MOCK_DMS: DirectMessage[] = [
  {
    id: 'dm1',
    participant: MOCK_USERS[0],
    unreadCount: 2,
    isPinned: true,
    isMuted: false,
    lastMessage: {
      id: 'dm-m1',
      content: 'Can you send me the Figma link?',
      createdAt: '2026-04-09T10:10:00Z',
      sender: { id: 'u1', name: 'Sara Ahmadi', username: 'sara.ahmadi', avatar: null },
    },
    createdAt: '2026-03-01T00:00:00Z',
  },
  {
    id: 'dm2',
    participant: MOCK_USERS[1],
    unreadCount: 0,
    isPinned: false,
    isMuted: false,
    lastMessage: {
      id: 'dm-m2',
      content: 'Done! Deployed to staging.',
      createdAt: '2026-04-09T08:30:00Z',
      sender: { id: 'u2', name: 'Reza Karimi', username: 'reza.karimi', avatar: null },
    },
    createdAt: '2026-03-01T00:00:00Z',
  },
  {
    id: 'dm3',
    participant: MOCK_USERS[2],
    unreadCount: 0,
    isPinned: false,
    isMuted: true,
    lastMessage: {
      id: 'dm-m3',
      content: 'The model accuracy improved by 4%.',
      createdAt: '2026-04-08T16:00:00Z',
      sender: { id: 'u3', name: 'Nadia Hosseini', username: 'nadia.h', avatar: null },
    },
    createdAt: '2026-02-15T00:00:00Z',
  },
];

export const MOCK_AI_CONVERSATIONS: AIConversation[] = [
  {
    id: 'ai1',
    title: 'Product Roadmap Analysis',
    model: 'GPT-4o',
    messageCount: 24,
    isPinned: true,
    tags: ['product', 'strategy'],
    lastMessage: {
      id: 'ai-m1',
      content: 'Based on the data, I recommend prioritizing the mobile app in Q2.',
      createdAt: '2026-04-09T09:00:00Z',
    },
    createdAt: '2026-04-08T10:00:00Z',
    updatedAt: '2026-04-09T09:00:00Z',
  },
  {
    id: 'ai2',
    title: 'Code Review Assistant',
    model: 'Claude 3.5',
    messageCount: 8,
    isPinned: false,
    tags: ['code', 'review'],
    lastMessage: {
      id: 'ai-m2',
      content: 'This function has a memory leak on line 42.',
      createdAt: '2026-04-09T07:30:00Z',
    },
    createdAt: '2026-04-09T07:00:00Z',
    updatedAt: '2026-04-09T07:30:00Z',
  },
  {
    id: 'ai3',
    title: 'Marketing Copy Generation',
    model: 'GPT-4o',
    messageCount: 15,
    isPinned: false,
    tags: ['marketing', 'content'],
    lastMessage: {
      id: 'ai-m3',
      content: 'Here are 5 headline variations for the landing page.',
      createdAt: '2026-04-08T14:00:00Z',
    },
    createdAt: '2026-04-08T13:00:00Z',
    updatedAt: '2026-04-08T14:00:00Z',
  },
];

export const MOCK_MESSAGES: Message[] = [
  {
    id: 'msg1',
    conversationId: 'ch1',
    content: 'Good morning team! Quick reminder: design review at 3PM today.',
    type: 'text',
    senderId: 'u1',
    sender: { id: 'u1', name: 'Sara Ahmadi', username: 'sara.ahmadi', avatar: null, role: 'Product Designer' },
    status: 'read',
    reactions: [{ emoji: 'thumbsup', count: 4, userIds: ['u2', 'u3', 'u4', 'me'] }],
    attachments: [],
    createdAt: '2026-04-09T08:00:00Z',
  },
  {
    id: 'msg2',
    conversationId: 'ch1',
    content: 'Will the new components be ready by then?',
    type: 'text',
    senderId: 'u2',
    sender: { id: 'u2', name: 'Reza Karimi', username: 'reza.karimi', avatar: null, role: 'Senior Engineer' },
    status: 'read',
    reactions: [],
    attachments: [],
    replyTo: { id: 'msg1', content: 'Good morning team! Quick reminder: design review at 3PM today.', sender: { id: 'u1', name: 'Sara Ahmadi', username: 'sara.ahmadi', avatar: null } },
    createdAt: '2026-04-09T08:05:00Z',
  },
  {
    id: 'msg3',
    conversationId: 'ch1',
    content: 'Yes, I just pushed the last batch. Check PR #284.',
    type: 'text',
    senderId: 'u1',
    sender: { id: 'u1', name: 'Sara Ahmadi', username: 'sara.ahmadi', avatar: null, role: 'Product Designer' },
    status: 'read',
    reactions: [{ emoji: 'rocket', count: 2, userIds: ['u2', 'u3'] }],
    attachments: [],
    createdAt: '2026-04-09T08:07:00Z',
  },
  {
    id: 'msg4',
    conversationId: 'ch1',
    content: 'const fetchUser = async (id: string) => {\n  const res = await api.get(`/users/${id}`);\n  return res.data;\n};',
    type: 'code',
    codeLanguage: 'typescript',
    senderId: 'u2',
    sender: { id: 'u2', name: 'Reza Karimi', username: 'reza.karimi', avatar: null, role: 'Senior Engineer' },
    status: 'read',
    reactions: [],
    attachments: [],
    createdAt: '2026-04-09T08:10:00Z',
  },
  {
    id: 'msg5',
    conversationId: 'ch1',
    content: 'Here is the latest design spec document.',
    type: 'file',
    senderId: 'u1',
    sender: { id: 'u1', name: 'Sara Ahmadi', username: 'sara.ahmadi', avatar: null, role: 'Product Designer' },
    status: 'read',
    reactions: [],
    attachments: [
      {
        id: 'att1',
        name: 'design-spec-v3.pdf',
        size: 2_400_000,
        type: 'application/pdf',
        url: '#',
      },
    ],
    createdAt: '2026-04-09T09:00:00Z',
  },
  {
    id: 'msg6',
    conversationId: 'ch1',
    content: 'Has anyone reviewed the new design specs?',
    type: 'text',
    senderId: 'me',
    sender: { id: 'me', name: 'You', username: 'current.user', avatar: null },
    status: 'delivered',
    reactions: [],
    attachments: [],
    createdAt: '2026-04-09T09:55:00Z',
  },
];

export const MOCK_AI_MESSAGES: Message[] = [
  {
    id: 'ai-msg1',
    conversationId: 'ai1',
    content: 'Analyze our product roadmap and suggest priorities for Q2 2026.',
    type: 'text',
    senderId: 'me',
    sender: { id: 'me', name: 'You', username: 'current.user', avatar: null },
    status: 'read',
    reactions: [],
    attachments: [],
    createdAt: '2026-04-09T08:50:00Z',
  },
  {
    id: 'ai-msg2',
    conversationId: 'ai1',
    content: 'Based on your current trajectory and market signals, here are my recommendations for Q2 2026:\n\n**1. Mobile App (High Priority)**\nUser engagement on mobile is 3x higher than desktop for your core features. Investing in native mobile will directly impact retention.\n\n**2. API Rate Limiting & Performance**\nThree enterprise clients have flagged latency issues. Resolving this in Q2 protects $240K ARR.\n\n**3. AI-Powered Search**\nCompetitors launched semantic search in Q1. This is now table stakes for your category.\n\nShall I break down the effort estimates for each?',
    type: 'ai',
    senderId: 'ai',
    sender: { id: 'ai', name: 'GPT-4o', username: 'gpt-4o', avatar: null, role: 'AI Assistant' },
    status: 'read',
    reactions: [],
    attachments: [],
    isAI: true,
    createdAt: '2026-04-09T08:50:05Z',
  },
  {
    id: 'ai-msg3',
    conversationId: 'ai1',
    content: 'Yes, break down effort estimates for each item.',
    type: 'text',
    senderId: 'me',
    sender: { id: 'me', name: 'You', username: 'current.user', avatar: null },
    status: 'read',
    reactions: [],
    attachments: [],
    createdAt: '2026-04-09T08:52:00Z',
  },
];

export const formatFileSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1_048_576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1_048_576).toFixed(1)} MB`;
};

export const formatMessageTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });

export const formatLastSeen = (iso: string): string => {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
};
