// chat/_components/dm-chat-interface.tsx
'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { DMConversation, DMMessage, VoiceMessage } from './types';
import MessageBubble from './message-bubble';
import VoiceMessageRecorder from './voice-message-recorder';
import ReplyPreview from './reply-preview';

// ─── Mock Data ────────────────────────────────────────────────────────────────

const MOCK_CONVERSATION: DMConversation = {
  id: 'dm_sara',
  participant: {
    id: 'user_sara',
    name: 'سارا احمدی',
    status: 'online',
    statusMessage: '🎯 در حال کار روی پروژه‌ی جدید',
    role: 'Frontend Developer',
    joinedAt: new Date('2024-01-15'),
    lastSeen: new Date(),
  },
  messages: [
    {
      id: 'msg_1',
      content: 'سلام! داری روی پروژه‌ی Aidea کار می‌کنی؟',
      senderId: 'user_sara',
      senderName: 'سارا احمدی',
      timestamp: new Date(Date.now() - 3600000 * 2),
      reactions: [{ emoji: '👋', count: 1, userIds: ['currentUser'], users: ['من'] }],
      readReceipts: [],
      status: 'read',
    },
    {
      id: 'msg_2',
      content: 'آره، دارم بخش chat رو توسعه می‌دم. یه سیستم پیام‌رسان کامل با AI integration.',
      senderId: 'currentUser',
      senderName: 'من',
      timestamp: new Date(Date.now() - 3600000 * 1.9),
      reactions: [],
      readReceipts: [{ userId: 'user_sara', userName: 'سارا احمدی', readAt: new Date() }],
      status: 'read',
    },
    {
      id: 'msg_3',
      content: 'واو، جالبه! قابلیت voice message هم داره؟',
      senderId: 'user_sara',
      senderName: 'سارا احمدی',
      timestamp: new Date(Date.now() - 3600000 * 1.5),
      reactions: [],
      readReceipts: [],
      status: 'read',
    },
    {
      id: 'msg_4',
      content: 'آره! همین الان دارم روی اون کار می‌کنم 😄',
      senderId: 'currentUser',
      senderName: 'من',
      timestamp: new Date(Date.now() - 3600000),
      reactions: [
        { emoji: '🔥', count: 2, userIds: ['user_sara'], users: ['سارا احمدی'] },
        { emoji: '❤️', count: 1, userIds: ['user_sara'], users: ['سارا احمدی'] },
      ],
      readReceipts: [{ userId: 'user_sara', userName: 'سارا احمدی', readAt: new Date() }],
      status: 'read',
    },
    {
      id: 'msg_5',
      content: 'عالیه! می‌تونم یه دمو ببینم؟',
      senderId: 'user_sara',
      senderName: 'سارا احمدی',
      timestamp: new Date(Date.now() - 1800000),
      replyTo: {
        id: 'msg_4',
        content: 'آره! همین الان دارم روی اون کار می‌کنم 😄',
        senderName: 'من',
        type: 'text',
      },
      reactions: [],
      readReceipts: [],
      status: 'read',
    },
    {
      id: 'msg_6',
      content: 'البته! این یه پیام صوتی نمونه‌ست 🎵',
      senderId: 'currentUser',
      senderName: 'من',
      timestamp: new Date(Date.now() - 900000),
      voiceMessage: {
        id: 'voice_1',
        url: '',
        duration: 12,
        waveform: [30, 45, 60, 80, 90, 75, 65, 85, 95, 70, 60, 50, 40, 55, 75, 85, 80, 65, 50, 40],
      },
      reactions: [{ emoji: '😮', count: 1, userIds: ['user_sara'], users: ['سارا احمدی'] }],
      readReceipts: [{ userId: 'user_sara', userName: 'سارا احمدی', readAt: new Date() }],
      status: 'read',
    },
  ],
  isTyping: false,
  isPinned: false,
  isMuted: false,
  unreadCount: 0,
  lastActivity: new Date(),
};

// ─── Helper Sub-Components ────────────────────────────────────────────────────

interface HeaderIconButtonProps {
  title: string;
  onClick: () => void;
  icon: React.ReactNode;
  active?: boolean;
}

function HeaderIconButton({ title, onClick, icon, active = false }: HeaderIconButtonProps) {
  const [hovered, setHovered] = useState(false);

  return (
    <button
      title={title}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: active || hovered ? 'rgba(99,102,241,0.15)' : 'transparent',
        border: active ? '1px solid rgba(99,102,241,0.3)' : '1px solid transparent',
        borderRadius: '8px',
        padding: '7px',
        cursor: 'pointer',
        color: active ? '#6366f1' : hovered ? '#a78bfa' : 'rgba(255,255,255,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'all 0.15s',
      }}
    >
      {icon}
    </button>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface DMChatInterfaceProps {
  userId?: string;
}

export default function DMChatInterface({ userId }: DMChatInterfaceProps) {
  const [conversation, setConversation] = useState<DMConversation>(MOCK_CONVERSATION);
  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<DMMessage | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [showUserInfo, setShowUserInfo] = useState(false);
  const [editingMessage, setEditingMessage] = useState<DMMessage | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimerRef = useRef<NodeJS.Timeout | null>(null);

  // ─── Scroll ──────────────────────────────────────────────────────────────

  const scrollToBottom = useCallback((smooth = true) => {
    messagesEndRef.current?.scrollIntoView({
      behavior: smooth ? 'smooth' : 'instant',
    });
  }, []);

  useEffect(() => {
    scrollToBottom(false);
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [conversation.messages.length]);

  const handleScroll = useCallback(() => {
    if (!messagesContainerRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = messagesContainerRef.current;
    setShowScrollDown(scrollHeight - scrollTop - clientHeight > 100);
  }, []);

  // ─── Typing Simulation ───────────────────────────────────────────────────

  useEffect(() => {
    if (inputText.length > 0 && !isTyping) {
      setIsTyping(true);
      setTimeout(() => {
        setConversation(prev => ({ ...prev, isTyping: true }));
      }, 2000);
    }

    if (typingTimerRef.current) clearTimeout(typingTimerRef.current);
    typingTimerRef.current = setTimeout(() => {
      setIsTyping(false);
      setConversation(prev => ({ ...prev, isTyping: false }));
    }, 3000);
  }, [inputText]);

  // ─── Message Actions ──────────────────────────────────────────────────────

  const sendMessage = useCallback(
    (content: string, voice?: VoiceMessage) => {
      if (!content.trim() && !voice) return;

      const newMessage: DMMessage = {
        id: `msg_${Date.now()}`,
        content: voice ? '' : content.trim(),
        senderId: 'currentUser',
        senderName: 'من',
        timestamp: new Date(),
        voiceMessage: voice,
        replyTo: replyingTo
          ? {
              id: replyingTo.id,
              content: replyingTo.content,
              senderName: replyingTo.senderName,
              type: replyingTo.voiceMessage ? 'voice' : 'text',
            }
          : undefined,
        reactions: [],
        readReceipts: [],
        status: 'sending',
      };

      setConversation(prev => ({
        ...prev,
        messages: [...prev.messages, newMessage],
      }));
      setInputText('');
      setReplyingTo(null);
      setEditingMessage(null);

      // Simulate delivery
      setTimeout(() => {
        setConversation(prev => ({
          ...prev,
          messages: prev.messages.map(m =>
            m.id === newMessage.id ? { ...m, status: 'delivered' } : m
          ),
        }));
      }, 800);

      // Simulate read
      setTimeout(() => {
        setConversation(prev => ({
          ...prev,
          messages: prev.messages.map(m =>
            m.id === newMessage.id
              ? {
                  ...m,
                  status: 'read',
                  readReceipts: [
                    {
                      userId: 'user_sara',
                      userName: 'سارا احمدی',
                      readAt: new Date(),
                    },
                  ],
                }
              : m
          ),
        }));
      }, 2000);

      // Simulate auto-reply
      if (!voice && content.trim()) {
        setTimeout(() => {
          setConversation(prev => ({ ...prev, isTyping: true }));
          setTimeout(() => {
            const replies = [
              'جالبه! ادامه بده 🚀',
              'خیلی باحاله، ممنون 🙏',
              '👍 عالی',
              'اوکی، فهمیدم ✅',
              'منتظر نتیجه نهایی هستم! 🎯',
            ];
            const reply = replies[Math.floor(Math.random() * replies.length)];
            setConversation(prev => ({
              ...prev,
              isTyping: false,
              messages: [
                ...prev.messages,
                {
                  id: `msg_auto_${Date.now()}`,
                  content: reply,
                  senderId: 'user_sara',
                  senderName: 'سارا احمدی',
                  timestamp: new Date(),
                  reactions: [],
                  readReceipts: [],
                  status: 'read',
                },
              ],
            }));
          }, 1500);
        }, 1000);
      }
    },
    [replyingTo]
  );

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (editingMessage) {
        handleSaveEdit();
      } else {
        sendMessage(inputText);
      }
    }
    if (e.key === 'Escape') {
      setReplyingTo(null);
      setEditingMessage(null);
      setInputText('');
    }
  };

  const handleReact = useCallback((messageId: string, emoji: string) => {
    setConversation(prev => ({
      ...prev,
      messages: prev.messages.map(m => {
        if (m.id !== messageId) return m;
        const existing = m.reactions.find(r => r.emoji === emoji);
        const hasReacted = existing?.userIds.includes('currentUser');

        if (hasReacted) {
          return {
            ...m,
            reactions: m.reactions
              .map(r =>
                r.emoji === emoji
                  ? {
                      ...r,
                      count: r.count - 1,
                      userIds: r.userIds.filter(id => id !== 'currentUser'),
                      users: r.users.filter(u => u !== 'من'),
                    }
                  : r
              )
              .filter(r => r.count > 0),
          };
        } else if (existing) {
          return {
            ...m,
            reactions: m.reactions.map(r =>
              r.emoji === emoji
                ? {
                    ...r,
                    count: r.count + 1,
                    userIds: [...r.userIds, 'currentUser'],
                    users: [...r.users, 'من'],
                  }
                : r
            ),
          };
        } else {
          return {
            ...m,
            reactions: [
              ...m.reactions,
              { emoji, count: 1, userIds: ['currentUser'], users: ['من'] },
            ],
          };
        }
      }),
    }));
  }, []);

  const handleDelete = useCallback((messageId: string) => {
    setConversation(prev => ({
      ...prev,
      messages: prev.messages.map(m =>
        m.id === messageId ? { ...m, deleted: true, content: '' } : m
      ),
    }));
  }, []);

  const handleEdit = useCallback((message: DMMessage) => {
    setEditingMessage(message);
    setInputText(message.content);
    inputRef.current?.focus();
  }, []);

  const handleSaveEdit = useCallback(() => {
    if (!editingMessage || !inputText.trim()) return;
    setConversation(prev => ({
      ...prev,
      messages: prev.messages.map(m =>
        m.id === editingMessage.id
          ? { ...m, content: inputText.trim(), edited: true, editedAt: new Date() }
          : m
      ),
    }));
    setEditingMessage(null);
    setInputText('');
  }, [editingMessage, inputText]);

  const handlePin = useCallback((messageId: string) => {
    setConversation(prev => ({
      ...prev,
      messages: prev.messages.map(m =>
        m.id === messageId ? { ...m, isPinned: !m.isPinned } : m
      ),
    }));
  }, []);

  // ─── Helpers ──────────────────────────────────────────────────────────────

  const shouldShowAvatar = (messages: DMMessage[], index: number) => {
    if (index === 0) return true;
    const current = messages[index];
    const prev = messages[index - 1];
    return (
      current.senderId !== prev.senderId ||
      current.timestamp.getTime() - prev.timestamp.getTime() > 300000
    );
  };

  const shouldShowDateSeparator = (messages: DMMessage[], index: number) => {
    if (index === 0) return true;
    return (
      messages[index].timestamp.toDateString() !==
      messages[index - 1].timestamp.toDateString()
    );
  };

  const formatDateSeparator = (date: Date) => {
    const diff = Date.now() - date.getTime();
    if (diff < 86400000) return 'امروز';
    if (diff < 172800000) return 'دیروز';
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    }).format(date);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'online': return '#22c55e';
      case 'idle': return '#f59e0b';
      case 'dnd': return '#ef4444';
      default: return '#6b7280';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'online': return 'آنلاین';
      case 'idle': return 'دور از دسترس';
      case 'dnd': return 'مزاحم نشوید';
      default: return 'آفلاین';
    }
  };

  const filteredMessages = searchQuery
    ? conversation.messages.filter(m =>
        m.content.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : conversation.messages;

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        background: '#13131f',
        overflow: 'hidden',
        position: 'relative',
      }}
    >
      {/* ════════════════════════════════════════════════════
          MAIN CHAT COLUMN
      ════════════════════════════════════════════════════ */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          borderRight: showUserInfo ? '1px solid rgba(255,255,255,0.06)' : 'none',
        }}
      >
        {/* ── Header ─────────────────────────────────────── */}
        <div
          style={{
            height: '60px',
            borderBottom: '1px solid rgba(255,255,255,0.06)',
            display: 'flex',
            alignItems: 'center',
            padding: '0 16px',
            gap: '12px',
            background: 'rgba(255,255,255,0.02)',
            flexShrink: 0,
          }}
        >
          {/* Avatar */}
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '15px',
                color: 'white',
                fontWeight: 700,
              }}
            >
              {conversation.participant.name.charAt(0)}
            </div>
            <div
              style={{
                position: 'absolute',
                bottom: 0,
                right: 0,
                width: '10px',
                height: '10px',
                borderRadius: '50%',
                background: getStatusColor(conversation.participant.status),
                border: '2px solid #13131f',
              }}
            />
          </div>

          {/* Name & status */}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                fontSize: '14px',
                fontWeight: 600,
                color: 'white',
                lineHeight: 1.2,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {conversation.participant.name}
            </div>
            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>
              {conversation.isTyping ? (
                <span style={{ color: '#6366f1' }}>در حال تایپ...</span>
              ) : conversation.participant.status === 'online' ? (
                <span style={{ color: '#22c55e' }}>آنلاین</span>
              ) : (
                `آخرین بازدید: ${new Intl.DateTimeFormat('fa-IR', {
                  hour: '2-digit',
                  minute: '2-digit',
                }).format(conversation.participant.lastSeen)}`
              )}
            </div>
          </div>

          {/* Header action buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '2px' }}>
            <HeaderIconButton
              title="جستجو در پیام‌ها"
              active={showSearch}
              onClick={() => setShowSearch(s => !s)}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <circle cx="11" cy="11" r="8" stroke="currentColor" strokeWidth="2" />
                  <path d="M21 21l-4.35-4.35" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              }
            />
            <HeaderIconButton
              title="تماس ویدیویی"
              onClick={() => {}}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M15 10l5-5v14l-5-5V10z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  <rect x="2" y="7" width="13" height="10" rx="2" stroke="currentColor" strokeWidth="2" />
                </svg>
              }
            />
            <HeaderIconButton
              title="تماس صوتی"
              onClick={() => {}}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path
                    d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.65 3.28 2 2 0 0 1 3.62 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.56a16 16 0 0 0 6.29 6.29l.87-.87a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              }
            />
            <HeaderIconButton
              title="اطلاعات کاربر"
              active={showUserInfo}
              onClick={() => setShowUserInfo(s => !s)}
              icon={
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  <circle cx="12" cy="7" r="4" stroke="currentColor" strokeWidth="2" />
                </svg>
              }
            />
          </div>
        </div>

        {/* ── Search Bar ─────────────────────────────────── */}
        {showSearch && (
          <div
            style={{
              padding: '8px 16px',
              borderBottom: '1px solid rgba(255,255,255,0.06)',
              background: 'rgba(0,0,0,0.2)',
              flexShrink: 0,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: '8px',
                padding: '6px 12px',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ opacity: 0.5, flexShrink: 0 }}>
                <circle cx="11" cy="11" r="8" stroke="white" strokeWidth="2" />
                <path d="M21 21l-4.35-4.35" stroke="white" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                autoFocus
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="جستجو در پیام‌ها..."
                style={{
                  background: 'transparent',
                  border: 'none',
                  outline: 'none',
                  color: 'white',
                  fontSize: '13px',
                  flex: 1,
                  direction: 'rtl',
                }}
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    color: 'rgba(255,255,255,0.5)',
                    padding: '2px',
                    display: 'flex',
                  }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                    <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                </button>
              )}
            </div>
            {searchQuery && (
              <p
                style={{
                  fontSize: '11px',
                  color: 'rgba(255,255,255,0.4)',
                  margin: '4px 0 0',
                  textAlign: 'right',
                }}
              >
                {filteredMessages.length} نتیجه یافت شد
              </p>
            )}
          </div>
        )}

        {/* ── Messages Area ───────────────────────────────── */}
        <div
          ref={messagesContainerRef}
          onScroll={handleScroll}
          style={{
            flex: 1,
            overflowY: 'auto',
            overflowX: 'hidden',
            padding: '16px 0',
            display: 'flex',
            flexDirection: 'column',
            gap: '2px',
            scrollbarWidth: 'thin',
            scrollbarColor: 'rgba(255,255,255,0.1) transparent',
          }}
        >
          {filteredMessages.map((message, index) => (
            <div key={message.id}>
              {/* Date Separator */}
              {shouldShowDateSeparator(filteredMessages, index) && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    padding: '8px 16px',
                    margin: '8px 0',
                  }}
                >
                  <div
                    style={{
                      flex: 1,
                      height: '1px',
                      background: 'rgba(255,255,255,0.07)',
                    }}
                  />
                  <span
                    style={{
                      fontSize: '11px',
                      color: 'rgba(255,255,255,0.35)',
                      background: 'rgba(255,255,255,0.05)',
                      padding: '3px 10px',
                      borderRadius: '10px',
                      border: '1px solid rgba(255,255,255,0.08)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {formatDateSeparator(message.timestamp)}
                  </span>
                  <div
                    style={{
                      flex: 1,
                      height: '1px',
                      background: 'rgba(255,255,255,0.07)',
                    }}
                  />
                </div>
              )}

              {/* Message */}
              <MessageBubble
                message={message}
                isOwn={message.senderId === 'currentUser'}
                showAvatar={shouldShowAvatar(filteredMessages, index)}
                onReply={setReplyingTo}
                onReact={handleReact}
                onDelete={handleDelete}
                onEdit={handleEdit}
                onPin={handlePin}
              />
            </div>
          ))}

          {/* Typing Indicator */}
          {conversation.isTyping && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '4px 16px 8px',
              }}
            >
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '50%',
                  background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '13px',
                  color: 'white',
                  fontWeight: 700,
                  flexShrink: 0,
                }}
              >
                {conversation.participant.name.charAt(0)}
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'rgba(255,255,255,0.06)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '18px 18px 18px 4px',
                  padding: '10px 14px',
                }}
              >
                {[0, 1, 2].map(i => (
                  <div
                    key={i}
                    style={{
                      width: '6px',
                      height: '6px',
                      borderRadius: '50%',
                      background: 'rgba(255,255,255,0.5)',
                      animation: `typingDot 1.2s ease ${i * 0.2}s infinite`,
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Scroll-to-bottom button */}
        {showScrollDown && (
          <button
            onClick={() => scrollToBottom()}
            style={{
              position: 'absolute',
              bottom: '90px',
              right: showUserInfo ? 'calc(280px + 20px)' : '20px',
              background: 'rgba(30,30,50,0.95)',
              border: '1px solid rgba(255,255,255,0.15)',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: 'rgba(255,255,255,0.7)',
              boxShadow: '0 4px 15px rgba(0,0,0,0.3)',
              zIndex: 10,
            }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
              <path d="M7 13l5 5 5-5M7 6l5 5 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}

        {/* ── Input Area ──────────────────────────────────── */}
        <div
          style={{
            borderTop: '1px solid rgba(255,255,255,0.06)',
            padding: '12px 16px',
            background: 'rgba(255,255,255,0.01)',
            flexShrink: 0,
          }}
        >
          {/* Reply Preview */}
          {replyingTo && (
            <div style={{ marginBottom: '8px' }}>
              <ReplyPreview
                replyTo={{
                  id: replyingTo.id,
                  content: replyingTo.content,
                  senderName: replyingTo.senderName,
                  type: replyingTo.voiceMessage ? 'voice' : 'text',
                }}
                onCancel={() => setReplyingTo(null)}
              />
            </div>
          )}

          {/* Edit Indicator */}
          {editingMessage && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                marginBottom: '8px',
                padding: '6px 12px',
                background: 'rgba(245,158,11,0.1)',
                border: '1px solid rgba(245,158,11,0.2)',
                borderRadius: '8px',
                borderLeft: '3px solid #f59e0b',
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ color: '#f59e0b', flexShrink: 0 }}>
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" stroke="currentColor" strokeWidth="2" />
              </svg>
              <span style={{ fontSize: '12px', color: '#f59e0b', flex: 1 }}>
                در حال ویرایش پیام
              </span>
              <button
                onClick={() => { setEditingMessage(null); setInputText(''); }}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: '#f59e0b',
                  padding: '2px',
                  display: 'flex',
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
                  <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          )}

          {/* Input Row */}
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px' }}>
            {/* Attach button */}
            {!isRecording && (
              <AttachButton />
            )}

            {/* Voice Recorder OR Text Input */}
            {isRecording ? (
              <VoiceMessageRecorder
                onSend={voice => {
                  sendMessage('', voice);
                  setIsRecording(false);
                }}
                onCancel={() => setIsRecording(false)}
              />
            ) : (
              <div
                style={{
                  flex: 1,
                  display: 'flex',
                  alignItems: 'flex-end',
                  background: 'rgba(255,255,255,0.05)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: '12px',
                  padding: '8px 12px',
                  gap: '8px',
                }}
              >
                {/* Emoji button */}
                <button
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '18px',
                    padding: '0',
                    flexShrink: 0,
                    alignSelf: 'flex-end',
                    marginBottom: '1px',
                    opacity: 0.7,
                    lineHeight: 1,
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.opacity = '1';
                    e.currentTarget.style.transform = 'scale(1.2)';
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.opacity = '0.7';
                    e.currentTarget.style.transform = 'scale(1)';
                  }}
                >
                  😊
                </button>

                {/* Textarea */}
                <textarea
                  ref={inputRef}
                  value={inputText}
                  onChange={e => setInputText(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={
                    replyingTo
                      ? `پاسخ به ${replyingTo.senderName}...`
                      : 'پیامی بنویس...'
                  }
                  rows={1}
                  style={{
                    flex: 1,
                    background: 'transparent',
                    border: 'none',
                    outline: 'none',
                    color: 'white',
                    fontSize: '14px',
                    resize: 'none',
                    lineHeight: '1.5',
                    direction: 'rtl',
                    maxHeight: '120px',
                    overflowY: 'auto',
                    scrollbarWidth: 'none',
                    fontFamily: 'inherit',
                    paddingTop: '1px',
                  }}
                  onInput={e => {
                    const t = e.currentTarget;
                    t.style.height = 'auto';
                    t.style.height = Math.min(t.scrollHeight, 120) + 'px';
                  }}
                />
              </div>
            )}

            {/* Send / Voice button */}
            {!isRecording && (
              inputText.trim() || editingMessage ? (
                <SendButton
                  isEdit={!!editingMessage}
                  onClick={() => editingMessage ? handleSaveEdit() : sendMessage(inputText)}
                />
              ) : (
                <MicButton onClick={() => setIsRecording(true)} />
              )
            )}
          </div>

          {/* Shortcuts hint */}
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '6px' }}>
            <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.2)' }}>
              Enter ارسال &nbsp;•&nbsp; Shift+Enter خط جدید &nbsp;•&nbsp; Esc لغو
            </span>
          </div>
        </div>
      </div>

      {/* ════════════════════════════════════════════════════
          USER INFO PANEL
      ════════════════════════════════════════════════════ */}
      {showUserInfo && (
        <div
          style={{
            width: '280px',
            flexShrink: 0,
            overflowY: 'auto',
            background: 'rgba(255,255,255,0.015)',
            padding: '24px 16px',
            scrollbarWidth: 'thin',
            scrollbarColor: 'rgba(255,255,255,0.1) transparent',
          }}
        >
          {/* Large Avatar */}
          <div style={{ textAlign: 'center', marginBottom: '20px' }}>
            <div
              style={{
                width: '80px',
                height: '80px',
                borderRadius: '50%',
                background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '32px',
                color: 'white',
                fontWeight: 700,
                margin: '0 auto 12px',
                position: 'relative',
                boxShadow: '0 0 0 4px rgba(99,102,241,0.2)',
              }}
            >
              {conversation.participant.name.charAt(0)}
              <div
                style={{
                  position: 'absolute',
                  bottom: '4px',
                  right: '4px',
                  width: '14px',
                  height: '14px',
                  borderRadius: '50%',
                  background: getStatusColor(conversation.participant.status),
                  border: '2.5px solid #13131f',
                }}
              />
            </div>
            <h3 style={{ margin: '0 0 4px', fontSize: '16px', fontWeight: 700, color: 'white' }}>
              {conversation.participant.name}
            </h3>
            <p style={{ margin: '0 0 6px', fontSize: '12px', color: 'rgba(255,255,255,0.5)' }}>
              {conversation.participant.role}
            </p>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                fontSize: '11px',
                color: getStatusColor(conversation.participant.status),
                background: `${getStatusColor(conversation.participant.status)}18`,
                border: `1px solid ${getStatusColor(conversation.participant.status)}40`,
                padding: '3px 10px',
                borderRadius: '20px',
              }}
            >
              <div
                style={{
                  width: '6px',
                  height: '6px',
                  borderRadius: '50%',
                  background: getStatusColor(conversation.participant.status),
                }}
              />
              {getStatusLabel(conversation.participant.status)}
            </span>
          </div>

          {/* Status message */}
          {conversation.participant.statusMessage && (
            <div
              style={{
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid rgba(255,255,255,0.08)',
                borderRadius: '10px',
                padding: '10px 12px',
                marginBottom: '16px',
                fontSize: '12px',
                color: 'rgba(255,255,255,0.6)',
                textAlign: 'center',
                lineHeight: 1.5,
              }}
            >
              {conversation.participant.statusMessage}
            </div>
          )}

          {/* Divider */}
          <div
            style={{
              height: '1px',
              background: 'rgba(255,255,255,0.07)',
              margin: '0 0 16px',
            }}
          />

          {/* Info rows */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <InfoRow
              icon={
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                  <rect x="3" y="4" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                  <path d="M16 2v4M8 2v4M3 10h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              }
              label="تاریخ عضویت"
              value={
                conversation.participant.joinedAt
                  ? new Intl.DateTimeFormat('fa-IR', { year: 'numeric', month: 'long', day: 'numeric' }).format(
                      conversation.participant.joinedAt
                    )
                  : '—'
              }
            />
            <InfoRow
              icon={
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                  <path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              }
              label="آخرین بازدید"
              value={
                conversation.participant.lastSeen
                  ? new Intl.DateTimeFormat('fa-IR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(conversation.participant.lastSeen)
                  : '—'
              }
            />
            <InfoRow
              icon={
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              }
              label="تعداد پیام‌ها"
              value={`${conversation.messages.filter(m => !m.deleted).length} پیام`}
            />
          </div>

          {/* Divider */}
          <div
            style={{
              height: '1px',
              background: 'rgba(255,255,255,0.07)',
              margin: '16px 0',
            }}
          />

          {/* Actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <PanelActionButton
              label="بی‌صدا کردن"
              icon={
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M11 5L6 9H2v6h4l5 4V5zM23 9l-6 6M17 9l6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
              onClick={() => setConversation(prev => ({ ...prev, isMuted: !prev.isMuted }))}
              active={conversation.isMuted}
            />
            <PanelActionButton
              label="پین کردن مکالمه"
              icon={
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2L12 14M9 5L15 5M8 14H16L15 22H9L8 14Z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              }
              onClick={() => setConversation(prev => ({ ...prev, isPinned: !prev.isPinned }))}
              active={conversation.isPinned}
            />
          </div>
        </div>
      )}

      {/* Global keyframe animations */}
      <style>{`
        @keyframes typingDot {
          0%, 100% { opacity: 0.3; transform: translateY(0); }
          50% { opacity: 1; transform: translateY(-3px); }
        }
      `}</style>
    </div>
  );
}

// ─── Small Helper Components ──────────────────────────────────────────────────

function AttachButton() {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered ? 'rgba(99,102,241,0.15)' : 'rgba(255,255,255,0.05)',
        border: hovered ? '1px solid rgba(99,102,241,0.3)' : '1px solid rgba(255,255,255,0.1)',
        borderRadius: '10px',
        padding: '9px',
        cursor: 'pointer',
        color: hovered ? '#6366f1' : 'rgba(255,255,255,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        alignSelf: 'flex-end',
        transition: 'all 0.2s',
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path
          d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

function SendButton({ onClick, isEdit }: { onClick: () => void; isEdit: boolean }) {
  return (
    <button
      onClick={onClick}
      style={{
        background: 'linear-gradient(135deg, #6366f1, #7c3aed)',
        border: 'none',
        borderRadius: '10px',
        padding: '9px',
        cursor: 'pointer',
        color: 'white',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        boxShadow: '0 2px 12px rgba(99,102,241,0.4)',
        alignSelf: 'flex-end',
      }}
    >
      {isEdit ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <polyline points="20 6 9 17 4 12" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M22 2L11 13M22 2L15 22L11 13L2 9L22 2Z" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </button>
  );
}

function MicButton({ onClick }: { onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: hovered ? 'rgba(239,68,68,0.15)' : 'rgba(255,255,255,0.05)',
        border: hovered ? '1px solid rgba(239,68,68,0.3)' : '1px solid rgba(255,255,255,0.1)',
        borderRadius: '10px',
        padding: '9px',
        cursor: 'pointer',
        color: hovered ? '#ef4444' : 'rgba(255,255,255,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        alignSelf: 'flex-end',
        transition: 'all 0.2s',
      }}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M19 10v2a7 7 0 0 1-14 0v-2M12 19v4M8 23h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
    </button>
  );
}

function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
      <div
        style={{
          width: '28px',
          height: '28px',
          borderRadius: '7px',
          background: 'rgba(99,102,241,0.1)',
          border: '1px solid rgba(99,102,241,0.2)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#a78bfa',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: '10px', color: 'rgba(255,255,255,0.35)', marginBottom: '1px' }}>
          {label}
        </div>
        <div
          style={{
            fontSize: '12px',
            color: 'rgba(255,255,255,0.7)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {value}
        </div>
      </div>
    </div>
  );
}

function PanelActionButton({
  icon,
  label,
  onClick,
  active = false,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  active?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        width: '100%',
        padding: '8px 10px',
        background: active
          ? 'rgba(99,102,241,0.15)'
          : hovered
          ? 'rgba(255,255,255,0.05)'
          : 'transparent',
        border: active ? '1px solid rgba(99,102,241,0.3)' : '1px solid transparent',
        borderRadius: '8px',
        cursor: 'pointer',
        color: active ? '#6366f1' : 'rgba(255,255,255,0.6)',
        fontSize: '12px',
        textAlign: 'right',
        transition: 'all 0.15s',
      }}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
