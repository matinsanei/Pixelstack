// _components/MessageBubble.tsx
'use client';

import { Message } from '../_types/conversation.types';
import { formatMessageTime } from '../_lib/message-helpers';
import { 
  Check, CheckCheck, MoreVertical, Reply, Edit, Trash2, 
  Copy, Pin, PinOff, Download, Star 
} from 'lucide-react';
import { Menu, Transition } from '@headlessui/react';
import { Fragment, useState, useRef, useEffect } from 'react';
import clsx from 'clsx';

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  showAvatar: boolean;
  senderName?: string;
  onReply: () => void;
  onEdit: (newContent: string) => void;
  onDelete: () => void;
  onAddReaction: (emoji: string) => void;
  onRemoveReaction: (emoji: string) => void;
}

const EMOJIS = ['👍', '❤️', '🔥', '😮', '😂', '🙏', '💯', '👏'];

export function MessageBubble({
  message,
  isOwn,
  showAvatar,
  senderName,
  onReply,
  onEdit,
  onDelete,
  onAddReaction,
  onRemoveReaction,
}: MessageBubbleProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editContent, setEditContent] = useState(message.content);
  const [showReactionMenu, setShowReactionMenu] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  
  // Auto-resize textarea
  useEffect(() => {
    if (isEditing && textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 120)}px`;
    }
  }, [isEditing, editContent]);

  if (message.isDeleted) {
    return (
      <div className="flex justify-start my-2 px-4 animate-fade-in">
        <div className="relative text-xs italic text-gray-500 bg-gray-800/20 backdrop-blur-sm px-4 py-1.5 rounded-full border border-gray-700/30">
          <span className="opacity-60">✕</span> Message deleted
        </div>
      </div>
    );
  }

  const handleEditSubmit = () => {
    if (editContent.trim() && editContent !== message.content) {
      onEdit(editContent);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleEditSubmit();
    }
    if (e.key === 'Escape') {
      setIsEditing(false);
      setEditContent(message.content);
    }
  };

  const reactionGroups: { emoji: string; count: number; hasUser: boolean }[] = [];
  if (message.reactions) {
    const map = new Map<string, string[]>();
    message.reactions.forEach((r) => {
      map.set(r.emoji, r.userIds);
    });
    map.forEach((userIds, emoji) => {
      reactionGroups.push({
        emoji,
        count: userIds.length,
        hasUser: userIds.includes('currentUser'),
      });
    });
  }

  const initials = senderName?.charAt(0).toUpperCase() || '?';

  return (
    <div 
      className={clsx(
        'flex gap-3 my-2 group animate-message-slide',
        isOwn ? 'flex-row-reverse' : 'flex-row'
      )}
    >
      {/* Avatar with gradient glow effect */}
      {!isOwn && (
        <div className="flex-shrink-0 relative">
          {showAvatar ? (
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-gradient-to-br from-primary/50 to-accent/50 blur-md opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
              <div className="relative w-9 h-9 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center text-white text-sm font-bold shadow-lg">
                {initials}
              </div>
            </div>
          ) : (
            <div className="w-9" />
          )}
        </div>
      )}

      <div className={clsx('flex flex-col', isOwn ? 'items-end' : 'items-start')}>
        {/* Sender name */}
        {!isOwn && senderName && showAvatar && (
          <span className="text-xs font-medium text-gray-400 mb-1 ml-1">
            {senderName}
          </span>
        )}

        {/* Message bubble with modern glass/styled design */}
        {isEditing ? (
          <div className="bg-gray-800/90 backdrop-blur-sm rounded-2xl p-3 min-w-[260px] border border-gray-700 shadow-xl">
            <textarea
              ref={textareaRef}
              value={editContent}
              onChange={(e) => setEditContent(e.target.value)}
              onKeyDown={handleKeyDown}
              className="w-full bg-gray-900/80 text-white rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 resize-none"
              rows={2}
            />
            <div className="flex justify-end gap-2 mt-3">
              <button
                onClick={() => setIsEditing(false)}
                className="px-3 py-1 text-xs text-gray-400 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleEditSubmit}
                className="px-3 py-1 text-xs bg-primary/20 text-primary rounded-lg hover:bg-primary/30 transition-all"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <div className="relative max-w-[85%]">
            {/* Bubble */}
            <div
              className={clsx(
                'relative rounded-2xl px-4 py-2.5 shadow-lg transition-all duration-200 hover:scale-[1.01]',
                isOwn
                  ? [
                      'bg-gradient-to-br from-primary to-primary/80 text-white',
                      'rounded-tr-md',
                      'shadow-primary/20'
                    ]
                  : [
                      'bg-gradient-to-br from-gray-800/90 to-gray-800/70 backdrop-blur-sm',
                      'border border-gray-700/50 text-gray-100',
                      'rounded-tl-md'
                    ]
              )}
            >
              {/* Reply indicator */}
              {message.replyToId && (
                <div className="flex items-center gap-1 text-xs text-gray-400 border-l-2 border-primary/60 pl-2 mb-1.5 -mt-1">
                  <Reply className="w-3 h-3" />
                  <span>Reply to message</span>
                </div>
              )}

              {/* Message content */}
              <p className="whitespace-pre-wrap break-words text-[15px] leading-relaxed">
                {message.content}
              </p>

              {/* Attachments */}
              {message.attachments && message.attachments.length > 0 && (
                <div className="mt-2 pt-1 space-y-1">
                  {message.attachments.map((att) => (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={clsx(
                        'flex items-center gap-2 text-xs transition-colors group/attach',
                        isOwn ? 'text-white/80 hover:text-white' : 'text-gray-400 hover:text-primary'
                      )}
                    >
                      <Download className="w-3 h-3" />
                      <span className="underline-offset-2 group-hover/attach:underline">
                        {att.name}
                      </span>
                    </a>
                  ))}
                </div>
              )}

              {/* Footer with time and status */}
              <div className="flex justify-end items-center gap-1.5 mt-1.5">
                <span className={clsx(
                  'text-[10px] font-medium',
                  isOwn ? 'text-white/60' : 'text-gray-500'
                )}>
                  {formatMessageTime(message.createdAt)}
                  {message.isEdited && ' · edited'}
                </span>
                {isOwn && message.status === 'sent' && (
                  <Check className="w-3.5 h-3.5 text-white/60" />
                )}
                {isOwn && message.status === 'read' && (
                  <CheckCheck className="w-3.5 h-3.5 text-accent" />
                )}
                {isOwn && message.status === 'delivered' && (
                  <CheckCheck className="w-3.5 h-3.5 text-white/40" />
                )}
              </div>

              {/* Reactions row */}
              {reactionGroups.length > 0 && (
                <div className="flex flex-wrap gap-1 mt-2 pt-1.5 border-t border-white/10">
                  {reactionGroups.map((r) => (
                    <button
                      key={r.emoji}
                      onClick={() => (r.hasUser ? onRemoveReaction(r.emoji) : onAddReaction(r.emoji))}
                      className={clsx(
                        'text-xs px-1.5 py-0.5 rounded-full border transition-all duration-200 hover:scale-105',
                        r.hasUser
                          ? 'bg-primary/30 border-primary/50 text-primary shadow-sm'
                          : 'bg-gray-700/40 border-gray-600 text-gray-300 hover:bg-gray-600/60'
                      )}
                    >
                      {r.emoji} <span className="text-[11px] ml-0.5">{r.count}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Action buttons (appear on hover) */}
            <div
              className={clsx(
                'absolute top-1/2 -translate-y-1/2 flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200',
                isOwn ? '-left-12 flex-row-reverse' : '-right-12'
              )}
            >
              {/* Reply button */}
              <button
                onClick={onReply}
                className="p-1.5 rounded-full bg-gray-800/80 backdrop-blur-sm border border-gray-700 text-gray-400 hover:text-primary hover:border-primary/50 transition-all hover:scale-110"
                title="Reply"
              >
                <Reply className="w-3.5 h-3.5" />
              </button>

              {/* Reactions quick menu */}
              <Menu as="div" className="relative">
                <Menu.Button
                  className="p-1.5 rounded-full bg-gray-800/80 backdrop-blur-sm border border-gray-700 text-gray-400 hover:text-yellow-400 hover:border-yellow-400/50 transition-all hover:scale-110"
                  title="React"
                >
                  <Star className="w-3.5 h-3.5" />
                </Menu.Button>
                <Transition
                  as={Fragment}
                  enter="transition ease-out duration-150"
                  enterFrom="transform opacity-0 scale-75 translate-y-2"
                  enterTo="transform opacity-100 scale-100 translate-y-0"
                  leave="transition ease-in duration-100"
                  leaveFrom="transform opacity-100 scale-100 translate-y-0"
                  leaveTo="transform opacity-0 scale-75 translate-y-2"
                >
                  <Menu.Items className={clsx(
                    'absolute bottom-full mb-2 p-2 bg-gray-800/95 backdrop-blur-md border border-gray-700 rounded-2xl shadow-2xl flex gap-1 z-50',
                    isOwn ? 'right-0' : 'left-0'
                  )}>
                    {EMOJIS.map((emoji) => (
                      <Menu.Item key={emoji}>
                        {({ active }) => (
                          <button
                            onClick={() => onAddReaction(emoji)}
                            className={clsx(
                              'text-xl p-1.5 rounded-xl transition-all duration-150',
                              active && 'bg-gray-700/70 scale-110'
                            )}
                          >
                            {emoji}
                          </button>
                        )}
                      </Menu.Item>
                    ))}
                  </Menu.Items>
                </Transition>
              </Menu>

              {/* Edit/Delete for own messages */}
              {isOwn && (
                <>
                  <button
                    onClick={() => setIsEditing(true)}
                    className="p-1.5 rounded-full bg-gray-800/80 backdrop-blur-sm border border-gray-700 text-gray-400 hover:text-blue-400 hover:border-blue-400/50 transition-all hover:scale-110"
                    title="Edit"
                  >
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={onDelete}
                    className="p-1.5 rounded-full bg-gray-800/80 backdrop-blur-sm border border-gray-700 text-gray-400 hover:text-red-400 hover:border-red-400/50 transition-all hover:scale-110"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}

              {/* Copy button */}
              <button
                onClick={() => navigator.clipboard.writeText(message.content)}
                className="p-1.5 rounded-full bg-gray-800/80 backdrop-blur-sm border border-gray-700 text-gray-400 hover:text-green-400 hover:border-green-400/50 transition-all hover:scale-110"
                title="Copy text"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Empty space for alignment when own message (right side avatar) */}
      {isOwn && <div className="w-9 flex-shrink-0" />}
    </div>
  );
}