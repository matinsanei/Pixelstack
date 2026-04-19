'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';

interface Message {
  id: string;
  sender: 'me' | 'other';
  content: string;
  timestamp: Date;
}

interface DMChatInterfaceProps {
  userId: string;
}
export default function DMChatInterface({ userId }: DMChatInterfaceProps) {
   console.log("Chat opened with user:", userId);
    const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'other',
      content: 'سلام متین 👋 حالت چطوره؟',
      timestamp: new Date(Date.now() - 1000 * 60 * 5),
    },
    {
      id: '2',
      sender: 'me',
      content: 'سلام، خوبم مرسی! دارم روی بخش چت کار می‌کنم 😄',
      timestamp: new Date(Date.now() - 1000 * 60 * 4),
    },
    {
      id: '3',
      sender: 'other',
      content: 'عالیه 🚀 لازمه کمکت کنم؟',
      timestamp: new Date(Date.now() - 1000 * 60 * 3),
    },
  ]);

  const [input, setInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [showScroll, setShowScroll] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  // Scroll to bottom when messages change
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  // Simulate other user typing & auto-reply
  useEffect(() => {
    if (messages[messages.length - 1]?.sender === 'me') {
      const timer = setTimeout(() => {
        setIsTyping(true);
        setTimeout(() => {
          setIsTyping(false);
          setMessages(prev => [
            ...prev,
            {
              id: String(Date.now()),
              sender: 'other',
              content: getRandomReply(),
              timestamp: new Date(),
            },
          ]);
        }, 1500);
      }, 1000);
      return () => clearTimeout(timer);
    }
  }, [messages]);

  const getRandomReply = () => {
    const replies = ['جالبه ✨', 'دمت گرم 👏', '👍 خیلی خوبه', 'منتظر نتیجه‌ام 💪', 'اوکیه ✅'];
    return replies[Math.floor(Math.random() * replies.length)];
  };

  const handleSend = () => {
    if (!input.trim()) return;
    setMessages(prev => [
      ...prev,
      { id: String(Date.now()), sender: 'me', content: input, timestamp: new Date() },
    ]);
    setInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Scroll handling
  const handleScroll = useCallback(() => {
    if (!listRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = listRef.current;
    setShowScroll(scrollHeight - scrollTop - clientHeight > 120);
  }, []);

  // Scroll to bottom button
  const scrollToBottom = () => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  };

  return (
    <div
      style={{
        display: 'flex',
        height: '100%',
        background: '#101018',
        color: 'white',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <div
        style={{
          height: '60px',
          display: 'flex',
          alignItems: 'center',
          borderBottom: '1px solid rgba(255,255,255,0.1)',
          padding: '0 16px',
          justifyContent: 'space-between',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '50%',
              background: 'linear-gradient(135deg, #6366f1, #8b5cf6)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 'bold',
            }}
          >
            س
          </div>
          <div>
            <div style={{ fontSize: '14px', fontWeight: 600 }}>سارا احمدی</div>
            <div style={{ fontSize: '11px', color: 'rgba(255,255,255,0.5)' }}>
              {isTyping ? <span style={{ color: '#6366f1' }}>در حال تایپ...</span> : 'آنلاین ✅'}
            </div>
          </div>
        </div>
        <span style={{ fontSize: '11px', opacity: 0.6 }}>چت آزمایشی</span>
      </div>

      {/* Messages */}
      <div
        ref={listRef}
        onScroll={handleScroll}
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
          scrollBehavior: 'smooth',
        }}
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            style={{
              display: 'flex',
              justifyContent: msg.sender === 'me' ? 'flex-end' : 'flex-start',
            }}
          >
            <div
              style={{
                maxWidth: '70%',
                background:
                  msg.sender === 'me'
                    ? 'linear-gradient(135deg,#6366f1,#8b5cf6)'
                    : 'rgba(255,255,255,0.08)',
                borderRadius:
                  msg.sender === 'me'
                    ? '12px 12px 0px 12px'
                    : '12px 12px 12px 0px',
                padding: '10px 14px',
                fontSize: '13px',
                lineHeight: 1.4,
                whiteSpace: 'pre-wrap',
                direction: 'rtl',
              }}
            >
              {msg.content}
              <div
                style={{
                  fontSize: '10px',
                  color: 'rgba(255,255,255,0.5)',
                  textAlign: msg.sender === 'me' ? 'left' : 'right',
                  marginTop: '4px',
                }}
              >
                {msg.timestamp.toLocaleTimeString('fa-IR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </div>
            </div>
          </div>
        ))}

        {/* Typing indicator */}
        {isTyping && (
          <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
            <div
              style={{
                width: '28px',
                height: '28px',
                background: 'linear-gradient(135deg,#6366f1,#8b5cf6)',
                borderRadius: '50%',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '12px',
              }}
            >
              س
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                background: 'rgba(255,255,255,0.05)',
                borderRadius: '12px',
                padding: '8px 12px',
                gap: '4px',
              }}
            >
              {[0, 1, 2].map((i) => (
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
      </div>

      {/* Scroll to bottom */}
      {showScroll && (
        <button
          onClick={scrollToBottom}
          style={{
            position: 'absolute',
            bottom: '90px',
            right: '20px',
            background: 'rgba(50,50,70,0.9)',
            border: '1px solid rgba(255,255,255,0.15)',
            borderRadius: '50%',
            width: '34px',
            height: '34px',
            color: 'white',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          ↓
        </button>
      )}

      {/* Input area */}
      <div
        style={{
          padding: '10px 16px',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          background: 'rgba(255,255,255,0.02)',
          flexShrink: 0,
        }}
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="پیامی بنویس..."
          style={{
            width: '100%',
            resize: 'none',
            border: 'none',
            outline: 'none',
            borderRadius: '10px',
            background: 'rgba(255,255,255,0.05)',
            color: 'white',
            fontSize: '13px',
            padding: '10px 12px',
            lineHeight: '1.5',
            direction: 'rtl',
            fontFamily: 'inherit',
          }}
        />
      </div>

      {/* Style for typing animation */}
      <style>{`
        @keyframes typingDot {
          0%, 100% { opacity: 0.3; transform: translateY(0); }
          50% { opacity: 1; transform: translateY(-3px); }
        }
      `}</style>
    </div>
  );
}
