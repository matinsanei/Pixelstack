// chat/_components/message-bubble.tsx
'use client';

import { useState, useRef } from 'react';
import { DMMessage } from './types';
import ReadReceipts from './read-receipts';
import ReplyPreview from './reply-preview';

const EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥', '✅', '💯'];

interface MessageBubbleProps {
  message: DMMessage;
  isOwn: boolean;
  showAvatar: boolean;
  onReply: (message: DMMessage) => void;
  onReact: (messageId: string, emoji: string) => void;
  onDelete?: (messageId: string) => void;
  onEdit?: (message: DMMessage) => void;
  onPin?: (messageId: string) => void;
}

export default function MessageBubble({
  message,
  isOwn,
  showAvatar,
  onReply,
  onReact,
  onDelete,
  onEdit,
  onPin,
}: MessageBubbleProps) {
  const [showActions, setShowActions] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const hoverTimerRef = useRef<NodeJS.Timeout | null>(null);

  const formatTime = (date: Date) => {
    return new Intl.DateTimeFormat('fa-IR', {
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  };

  const formatVoiceDuration = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const toggleVoicePlayback = () => {
    if (!audioRef.current || !message.voiceMessage) return;
    if (isPlayingVoice) {
      audioRef.current.pause();
      setIsPlayingVoice(false);
    } else {
      audioRef.current.play();
      setIsPlayingVoice(true);
    }
  };

  const handleMouseEnter = () => {
    hoverTimerRef.current = setTimeout(() => setShowActions(true), 100);
  };

  const handleMouseLeave = () => {
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
    setTimeout(() => {
      setShowActions(false);
      setShowEmojiPicker(false);
    }, 300);
  };

  if (message.deleted) {
    return (
      <div style={{
        display: 'flex',
        justifyContent: isOwn ? 'flex-end' : 'flex-start',
        padding: '2px 16px',
      }}>
        <div style={{
          fontSize: '12px',
          color: 'rgba(255,255,255,0.3)',
          fontStyle: 'italic',
          padding: '6px 12px',
          background: 'rgba(255,255,255,0.04)',
          borderRadius: '8px',
          border: '1px solid rgba(255,255,255,0.08)',
        }}>
          🗑️ این پیام حذف شد
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: isOwn ? 'row-reverse' : 'row',
        alignItems: 'flex-end',
        gap: '8px',
        padding: '2px 16px',
        position: 'relative',
      }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Avatar */}
      <div style={{
        width: '32px',
        height: '32px',
        borderRadius: '50%',
        background: message.senderAvatar 
          ? `url(${message.senderAvatar}) center/cover`
          : 'linear-gradient(135deg, #6366f1, #8b5cf6)',
        flexShrink: 0,
        visibility: showAvatar ? 'visible' : 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '13px',
        color: 'white',
        fontWeight: 700,
      }}>
        {!message.senderAvatar && showAvatar && 
          message.senderName.charAt(0).toUpperCase()}
      </div>

      {/* Bubble + Actions */}
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: isOwn ? 'flex-end' : 'flex-start',
        maxWidth: '65%',
        position: 'relative',
      }}>
        {/* Sender name (برای DM معمولاً نمایش داده نمی‌شه ولی نگه می‌داریم) */}
        {!isOwn && showAvatar && (
          <span style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#a78bfa',
            marginBottom: '3px',
            paddingLeft: '4px',
          }}>
            {message.senderName}
          </span>
        )}

        {/* Bubble */}
        <div style={{
          background: isOwn 
            ? 'linear-gradient(135deg, #6366f1, #7c3aed)' 
            : 'rgba(255,255,255,0.06)',
          borderRadius: isOwn ? '18px 18px 4px 18px' : '18px 18px 18px 4px',
          padding: '10px 14px',
          boxShadow: isOwn 
            ? '0 2px 12px rgba(99,102,241,0.3)' 
            : '0 2px 8px rgba(0,0,0,0.2)',
          border: isOwn ? 'none' : '1px solid rgba(255,255,255,0.08)',
          position: 'relative',
          minWidth: '80px',
        }}>
          {/* Pin indicator */}
          {message.isPinned && (
            <div style={{
              position: 'absolute',
              top: '-8px',
              right: isOwn ? 'auto' : '-4px',
              left: isOwn ? '-4px' : 'auto',
              fontSize: '12px',
              filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.5))',
            }}>
              📌
            </div>
          )}

          {/* Reply preview (inside bubble) */}
          {message.replyTo && (
            <ReplyPreview replyTo={message.replyTo} isInBubble />
          )}

          {/* Voice message */}
          {message.voiceMessage ? (
            <div style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              minWidth: '180px',
            }}>
              {/* Play button */}
              <button
                onClick={toggleVoicePlayback}
                style={{
                  background: isOwn ? 'rgba(255,255,255,0.2)' : 'rgba(99,102,241,0.2)',
                  border: 'none',
                  borderRadius: '50%',
                  width: '36px',
                  height: '36px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  color: 'white',
                  flexShrink: 0,
                }}
              >
                {isPlayingVoice ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="4" width="4" height="16"/>
                    <rect x="14" y="4" width="4" height="16"/>
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5v14l11-7z"/>
                  </svg>
                )}
              </button>

              {/* Waveform */}
              <div style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                gap: '2px',
                height: '28px',
              }}>
                {(message.voiceMessage.waveform ?? []).slice(0, 30).map((amp: number, i: number) => {
                  const progress = message.voiceMessage 
                    ? (voiceProgress / message.voiceMessage.duration) * 30 
                    : 0;
                  return (
                    <div
                      key={i}
                      style={{
                        width: '3px',
                        height: `${Math.max(3, (amp / 100) * 24)}px`,
                        background: i < progress
                          ? (isOwn ? 'rgba(255,255,255,0.9)' : '#6366f1')
                          : (isOwn ? 'rgba(255,255,255,0.35)' : 'rgba(99,102,241,0.35)'),
                        borderRadius: '2px',
                        flexShrink: 0,
                      }}
                    />
                  );
                })}
              </div>

              {/* Duration */}
              <span style={{
                fontSize: '11px',
                color: isOwn ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.5)',
                fontFamily: 'monospace',
                flexShrink: 0,
              }}>
                {formatVoiceDuration(message.voiceMessage.duration)}
              </span>

              {/* Hidden audio */}
              {message.voiceMessage.url && (
                <audio
                  ref={audioRef}
                  src={message.voiceMessage.url}
                  onEnded={() => {
                    setIsPlayingVoice(false);
                    setVoiceProgress(0);
                  }}
                  onTimeUpdate={(e) => {
                    setVoiceProgress((e.target as HTMLAudioElement).currentTime);
                  }}
                  style={{ display: 'none' }}
                />
              )}
            </div>
          ) : (
            // Text content
            <div>
              {/* Text */}
              <p style={{
                margin: 0,
                fontSize: '14px',
                lineHeight: '1.5',
                color: isOwn ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.85)',
                wordBreak: 'break-word',
                direction: 'rtl',
              }}>
                {message.content}
              </p>

              {/* Image attachments */}
              {message.attachments && message.attachments.filter(a => a.type === 'image').length > 0 && (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: message.attachments.filter(a => a.type === 'image').length === 1 
                    ? '1fr' : 'repeat(2, 1fr)',
                  gap: '4px',
                  marginTop: message.content ? '8px' : '0',
                  borderRadius: '8px',
                  overflow: 'hidden',
                }}>
                  {message.attachments
                    .filter(a => a.type === 'image')
                    .map(att => (
                      <img
                        key={att.id}
                        src={att.url}
                        alt={att.name}
                        style={{
                          width: '100%',
                          maxWidth: '260px',
                          height: 'auto',
                          maxHeight: '200px',
                          objectFit: 'cover',
                          borderRadius: '6px',
                          cursor: 'pointer',
                        }}
                      />
                    ))
                  }
                </div>
              )}
            </div>
          )}

          {/* Timestamp + edited + status */}
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '4px',
            marginTop: '4px',
          }}>
            {message.editedAt && (
              <span style={{
                fontSize: '10px',
                color: isOwn ? 'rgba(255,255,255,0.45)' : 'rgba(255,255,255,0.35)',
              }}>
                ویرایش شد
              </span>
            )}
            <span style={{
              fontSize: '11px',
              color: isOwn ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.35)',
            }}>
{message.timestamp && formatTime(new Date(message.timestamp))}
            </span>
            
            {/* Send status icon (فقط برای پیام‌های خودمون) */}
            {isOwn && (
              <span style={{ fontSize: '10px', color: 'rgba(255,255,255,0.5)' }}>
                {message.status === 'sending' && '⏱'}
                {message.status === 'sent' && '✓'}
                {message.status === 'delivered' && '✓✓'}
                {message.status === 'failed' && '⚠️'}
              </span>
            )}
          </div>
        </div>

        {/* Reactions */}
        {message.reactions && message.reactions.length > 0 && (
          <div style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: '4px',
            marginTop: '4px',
            justifyContent: isOwn ? 'flex-end' : 'flex-start',
          }}>
            {message.reactions.map((reaction) => (
              <button
                key={reaction.emoji}
                onClick={() => onReact(message.id, reaction.emoji)}
                title={reaction.userIds.join(', ')}
                style={{
                  background: reaction.userIds.includes('currentUser') 
                    ? 'rgba(99,102,241,0.25)' 
                    : 'rgba(255,255,255,0.07)',
                  border: reaction.userIds.includes('currentUser')
                    ? '1px solid rgba(99,102,241,0.5)'
                    : '1px solid rgba(255,255,255,0.12)',
                  borderRadius: '10px',
                  padding: '2px 7px',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '12px',
                }}
              >
                <span>{reaction.emoji}</span>
                <span style={{
                  fontSize: '11px',
                  color: 'rgba(255,255,255,0.7)',
                  fontWeight: 600,
                }}>
                  {reaction.count}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Read Receipts (فقط برای پیام‌های خودمون) */}
        {isOwn && message.status === 'read' && (
            <ReadReceipts receipts={message.readReceipts ?? []} />
        )}
      </div>

      {/* Action toolbar - on hover */}
      {showActions && (
        <div style={{
          position: 'absolute',
          top: '-38px',
          [isOwn ? 'right' : 'left']: '48px',
          display: 'flex',
          alignItems: 'center',
          gap: '2px',
          background: '#1e1e2e',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: '10px',
          padding: '4px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.4)',
          zIndex: 50,
        }}>
          {/* Emoji quick react */}
          {[...EMOJIS.slice(0, 5)].map(emoji => (
            <button
              key={emoji}
              onClick={() => {
                onReact(message.id, emoji);
                setShowActions(false);
              }}
              style={{
                background: 'transparent',
                border: 'none',
                borderRadius: '6px',
                padding: '4px',
                cursor: 'pointer',
                fontSize: '14px',
                lineHeight: 1,
                transition: 'transform 0.1s',
              }}
              onMouseEnter={e => (e.currentTarget.style.transform = 'scale(1.3)')}
              onMouseLeave={e => (e.currentTarget.style.transform = 'scale(1)')}
            >
              {emoji}
            </button>
          ))}
          
          <div style={{ width: '1px', height: '16px', background: 'rgba(255,255,255,0.1)', margin: '0 2px' }}/>

          {/* Reply */}
          <ActionButton
            title="پاسخ"
            onClick={() => { onReply(message); setShowActions(false); }}
            icon={
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                <path d="M9 17l-5-5 5-5M20 18v-2a4 4 0 0 0-4-4H4" 
                  stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            }
          />

          {/* Pin */}
          {onPin && (
            <ActionButton
              title="پین کردن"
              onClick={() => { onPin(message.id); setShowActions(false); }}
              icon={
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                  <path d="M12 2L12 14M9 5L15 5M8 14H16L15 22H9L8 14Z" 
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              }
            />
          )}

          {/* Edit (فقط پیام‌های خودمون) */}
          {isOwn && onEdit && (
            <ActionButton
              title="ویرایش"
              onClick={() => { onEdit(message); setShowActions(false); }}
              icon={
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" 
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" 
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              }
            />
          )}

          {/* Delete (فقط پیام‌های خودمون) */}
          {isOwn && onDelete && (
            <ActionButton
              title="حذف"
              onClick={() => { onDelete(message.id); setShowActions(false); }}
              icon={
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none">
                  <polyline points="3 6 5 6 21 6" stroke="currentColor" strokeWidth="2" 
                    strokeLinecap="round"/>
                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" 
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                  <path d="M10 11v6M14 11v6M9 6V4h6v2" 
                    stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                </svg>
              }
              danger
            />
          )}
        </div>
      )}
    </div>
  );
}

// Helper component برای action buttons
function ActionButton({ 
  onClick, icon, title, danger = false 
}: { 
  onClick: () => void; 
  icon: React.ReactNode; 
  title: string; 
  danger?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      style={{
        background: 'transparent',
        border: 'none',
        borderRadius: '6px',
        padding: '5px',
        cursor: 'pointer',
        color: danger ? '#ef4444' : 'rgba(255,255,255,0.6)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'background 0.15s, color 0.15s',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.background = danger 
          ? 'rgba(239,68,68,0.15)' 
          : 'rgba(255,255,255,0.1)';
        e.currentTarget.style.color = danger ? '#ef4444' : 'white';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.background = 'transparent';
        e.currentTarget.style.color = danger ? '#ef4444' : 'rgba(255,255,255,0.6)';
      }}
    >
      {icon}
    </button>
  );
}
