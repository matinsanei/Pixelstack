"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { SidebarSection, Conversation, UserStatus } from "./conversation-types";

type ChannelConv = Extract<Conversation, { type: "channel" }>;

// ─── Mock Data ────────────────────────────────────────────────
const MOCK_SECTIONS: SidebarSection[] = [
  {
    id: "ai",
    label: "Aidea AI",
    type: "ai",
    isCollapsed: false,
    items: [
      {
        id: "ai-main",
        type: "ai",
        name: "Aidea Assistant",
        description: "Your intelligent workspace companion",
        participants: [],
        unreadCount: 0,
        isPinned: true,
        isMuted: false,
        isArchived: false,
        createdAt: new Date(),
      },
    ],
  },
  {
    id: "dms",
    label: "Direct Messages",
    type: "dms",
    isCollapsed: false,
    items: [
      {
        id: "dm-1",
        type: "dm",
        name: "Sara Ahmadi",
        participants: [
          {
            id: "u1",
            username: "sara_a",
            displayName: "Sara Ahmadi",
            status: "online",
            avatarUrl: undefined,
          },
        ],
        unreadCount: 3,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        lastMessage: {
          id: "m1",
          conversationId: "dm-1",
          author: {
            id: "u1",
            username: "sara_a",
            displayName: "Sara Ahmadi",
            status: "online",
          },
          content: "Hey, did you check the new idea?",
          type: "text",
          attachments: [],
          reactions: [],
          linkPreviews: [],
          isPinned: false,
          isEdited: false,
          isDeleted: false,
          status: "delivered",
          createdAt: new Date(Date.now() - 300_000),
          updatedAt: new Date(Date.now() - 300_000),
        },
        createdAt: new Date(),
      },
      {
        id: "dm-2",
        type: "dm",
        name: "Ali Rezaei",
        participants: [
          {
            id: "u2",
            username: "ali_r",
            displayName: "Ali Rezaei",
            status: "idle",
            avatarUrl: undefined,
          },
        ],
        unreadCount: 0,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        lastMessage: {
          id: "m2",
          conversationId: "dm-2",
          author: {
            id: "me",
            username: "me",
            displayName: "Me",
            status: "online",
          },
          content: "Sure, let me review it.",
          type: "text",
          attachments: [],
          reactions: [],
          linkPreviews: [],
          isPinned: false,
          isEdited: false,
          isDeleted: false,
          status: "read",
          createdAt: new Date(Date.now() - 3_600_000),
          updatedAt: new Date(Date.now() - 3_600_000),
        },
        createdAt: new Date(),
      },
      {
        id: "group-1",
        type: "group",
        name: "Product Team",
        participants: [],
        unreadCount: 12,
        isPinned: true,
        isMuted: false,
        isArchived: false,
        lastMessage: {
          id: "m3",
          conversationId: "group-1",
          author: {
            id: "u3",
            username: "reza_k",
            displayName: "Reza K",
            status: "online",
          },
          content: "Let's meet tomorrow at 10.",
          type: "text",
          attachments: [],
          reactions: [],
          linkPreviews: [],
          isPinned: false,
          isEdited: false,
          isDeleted: false,
          status: "delivered",
          createdAt: new Date(Date.now() - 600_000),
          updatedAt: new Date(Date.now() - 600_000),
        },
        createdAt: new Date(),
      },
    ],
  },
  {
    id: "channels",
    label: "Channels",
    type: "channels",
    isCollapsed: false,
    items: [
      {
        id: "ch-general",
        type: "channel",
        name: "general",
        channelType: "text",
        participants: [],
        unreadCount: 0,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        createdAt: new Date(),
      },
      {
        id: "ch-ideas",
        type: "channel",
        name: "ideas-showcase",
        channelType: "text",
        participants: [],
        unreadCount: 5,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        createdAt: new Date(),
      },
      {
        id: "ch-announcements",
        type: "channel",
        name: "announcements",
        channelType: "announcement",
        participants: [],
        unreadCount: 1,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        createdAt: new Date(),
      },
      {
        id: "ch-dev",
        type: "channel",
        name: "development",
        channelType: "forum",
        participants: [],
        unreadCount: 0,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        createdAt: new Date(),
      },
    ],
  },
  {
    id: "discussions",
    label: "Discussions",
    type: "discussions",
    isCollapsed: false,
    items: [
      {
        id: "disc-1",
        type: "discussion",
        name: "Roadmap Q2 2026",
        tags: ["planning", "roadmap"],
        isAnswered: false,
        voteCount: 24,
        participants: [],
        unreadCount: 2,
        isPinned: true,
        isMuted: false,
        isArchived: false,
        createdAt: new Date(),
      },
      {
        id: "disc-2",
        type: "discussion",
        name: "AI Integration Best Practices",
        tags: ["ai", "engineering"],
        isAnswered: true,
        voteCount: 47,
        participants: [],
        unreadCount: 0,
        isPinned: false,
        isMuted: false,
        isArchived: false,
        createdAt: new Date(),
      },
    ],
  },
];

// ─── Helpers ──────────────────────────────────────────────────
function getConversationHref(item: Conversation): string {
  switch (item.type) {
    case "ai":
      return "/platform/chat/ai";
    case "dm":
    case "group":
      return `/platform/chat/dm/${item.id}`;
    case "channel":
      return `/platform/chat/channel/${item.id}`;
    case "discussion":
      return `/platform/chat/discussion/${item.id}`;
    default:
      return "/platform/chat";
  }
}

function formatTime(date: Date): string {
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) return "now";
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  return `${Math.floor(diffHr / 24)}d`;
}

function truncate(str: string, max: number): string {
  return str.length > max ? str.slice(0, max) + "…" : str;
}

// ─── Status Dot ───────────────────────────────────────────────
const STATUS_COLORS: Record<UserStatus, string> = {
  online: "#22c55e",
  idle: "#f59e0b",
  dnd: "#ef4444",
  offline: "#6b7280",
};

function StatusDot({ status }: { status: UserStatus }) {
  return (
    <span
      style={{
        display: "inline-block",
        width: "8px",
        height: "8px",
        borderRadius: "50%",
        backgroundColor: STATUS_COLORS[status],
        flexShrink: 0,
        boxShadow: status === "online" ? `0 0 0 2px #141416, 0 0 6px ${STATUS_COLORS.online}40` : "none",
      }}
    />
  );
}

// ─── Avatar ───────────────────────────────────────────────────
function Avatar({
  name,
  avatarUrl,
  size = 32,
  status,
  isAI,
}: {
  name: string;
  avatarUrl?: string;
  size?: number;
  status?: UserStatus;
  isAI?: boolean;
}) {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  // AI gradient
  const bgGradient = isAI
    ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
    : `linear-gradient(135deg, #1e3a5f, #2d5a9e)`;

  return (
    <div style={{ position: "relative", flexShrink: 0 }}>
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: isAI ? "10px" : "50%",
          background: avatarUrl ? "transparent" : bgGradient,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: `${Math.floor(size * 0.38)}px`,
          fontWeight: 600,
          color: "#fff",
          overflow: "hidden",
          flexShrink: 0,
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        ) : isAI ? (
          // AI sparkle icon
          <svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2L13.5 8.5L20 10L13.5 11.5L12 18L10.5 11.5L4 10L10.5 8.5L12 2Z"
              fill="white"
              fillOpacity="0.9"
            />
            <path
              d="M19 16L19.8 18.2L22 19L19.8 19.8L19 22L18.2 19.8L16 19L18.2 18.2L19 16Z"
              fill="white"
              fillOpacity="0.6"
            />
          </svg>
        ) : (
          initials
        )}
      </div>
      {status && (
        <div
          style={{
            position: "absolute",
            bottom: "-1px",
            right: "-1px",
            width: "10px",
            height: "10px",
            borderRadius: "50%",
            backgroundColor: STATUS_COLORS[status],
            border: "2px solid #141416",
          }}
        />
      )}
    </div>
  );
}
// ─── Channel Icon ─────────────────────────────────────────────
function ChannelIcon({ type }: { type: ChannelConv["channelType"] }) {
    const color = "rgba(255,255,255,0.4)";
  switch (type) {
    case "announcement":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path
            d="M3 11L18.5 4L13 20L10.5 14L3 11Z"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "voice":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 1C8.686 1 6 3.686 6 7v5c0 3.314 2.686 6 6 6s6-2.686 6-6V7c0-3.314-2.686-6-6-6z"
            stroke={color}
            strokeWidth="2"
          />
          <path d="M3 12c0 4.97 4.03 9 9 9s9-4.03 9-9" stroke={color} strokeWidth="2" strokeLinecap="round" />
          <line x1="12" y1="21" x2="12" y2="23" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "forum":
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path
            d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    default:
      return (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
          <path d="M4 6h16M4 10h16M4 14h12" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
  }
}

// ─── Unread Badge ─────────────────────────────────────────────
function UnreadBadge({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <span
      style={{
        backgroundColor: "#6366f1",
        color: "#fff",
        fontSize: "11px",
        fontWeight: 700,
        borderRadius: "10px",
        padding: "1px 6px",
        minWidth: "18px",
        textAlign: "center",
        lineHeight: "16px",
        flexShrink: 0,
      }}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

// ─── Sidebar Item ─────────────────────────────────────────────
function SidebarItem({
  item,
  isActive,
}: {
  item: Conversation;
  isActive: boolean;
}) {
  const [isHovered, setIsHovered] = useState(false);
  const href = getConversationHref(item);
  const isAI = item.type === "ai";
  const isDM = item.type === "dm" || item.type === "group";
  const isChannel = item.type === "channel";
  const isDiscussion = item.type === "discussion";

  const participant = isDM ? item.participants[0] : undefined;

  return (
    <Link
      href={href}
      style={{ textDecoration: "none" }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          padding: "6px 8px",
          borderRadius: "8px",
          cursor: "pointer",
          transition: "background 0.15s ease",
          backgroundColor: isActive
            ? "rgba(99, 102, 241, 0.15)"
            : isHovered
            ? "rgba(255,255,255,0.05)"
            : "transparent",
          borderLeft: isActive ? "2px solid #6366f1" : "2px solid transparent",
          position: "relative",
        }}
      >
        {/* Avatar / Icon */}
        {isAI && (
          <Avatar name="Aidea AI" size={32} isAI={true} />
        )}
        {isDM && (
          <Avatar
            name={item.name}
            avatarUrl={participant?.avatarUrl}
            size={32}
            status={participant?.status}
          />
        )}
        {item.type === "group" && (
          <div
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "50%",
              background: "linear-gradient(135deg, #0f766e, #0891b2)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "14px",
              flexShrink: 0,
            }}
          >
            👥
          </div>
        )}

        {/* Text content */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            gap: "1px",
          }}
        >
          {/* Row 1: Name + time */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "4px",
            }}
          >
            {/* Channel / discussion label */}
            {isChannel && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                <ChannelIcon type={item.channelType} />
                <span
                  style={{
                    fontSize: "13px",
                    fontWeight: item.unreadCount > 0 ? 600 : 400,
                    color:
                      isActive
                        ? "#a5b4fc"
                        : item.unreadCount > 0
                        ? "rgba(255,255,255,0.9)"
                        : "rgba(255,255,255,0.55)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.name}
                </span>
              </div>
            )}

            {/* Discussion label */}
            {isDiscussion && (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  flex: 1,
                  minWidth: 0,
                }}
              >
                {item.isAnswered ? (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" fill="#22c55e" fillOpacity="0.3" />
                    <path d="M8 12l3 3 5-5" stroke="#22c55e" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
                    <path d="M12 8v4M12 16h.01" stroke="rgba(255,255,255,0.5)" strokeWidth="2" strokeLinecap="round" />
                  </svg>
                )}
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: item.unreadCount > 0 ? 600 : 400,
                    color:
                      isActive
                        ? "#a5b4fc"
                        : item.unreadCount > 0
                        ? "rgba(255,255,255,0.9)"
                        : "rgba(255,255,255,0.55)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.name}
                </span>
                {item.voteCount !== undefined && (
                  <span
                    style={{
                      fontSize: "10px",
                      color: "rgba(255,255,255,0.3)",
                      marginLeft: "auto",
                      flexShrink: 0,
                    }}
                  >
                    ▲{item.voteCount}
                  </span>
                )}
              </div>
            )}

            {/* DM / Group / AI label */}
{["dm", "ai", "group"].includes(item.type) && (
                <>
                <span
                  style={{
                    fontSize: "13px",
                    fontWeight: item.unreadCount > 0 ? 600 : 400,
                    color:
                      isActive
                        ? "#a5b4fc"
                        : item.unreadCount > 0
                        ? "rgba(255,255,255,0.9)"
                        : "rgba(255,255,255,0.75)",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    flex: 1,
                  }}
                >
                  {item.name}
                </span>
                {item.lastMessage && (
                  <span
                    style={{
                      fontSize: "11px",
                      color: "rgba(255,255,255,0.3)",
                      flexShrink: 0,
                    }}
                  >
                    {formatTime(item.lastMessage.createdAt)}
                  </span>
                )}
              </>
            )}
          </div>

          {/* Row 2: Last message preview */}
          {["dm", "group"].includes(item.type) && item.lastMessage && (
               <span
              style={{
                fontSize: "12px",
                color: "rgba(255,255,255,0.35)",
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {item.lastMessage.author.id === "me" ? "You: " : ""}
              {truncate(item.lastMessage.content, 35)}
            </span>
          )}

          {/* AI subtitle */}
          {isAI && (
            <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.3)" }}>
              {item.description}
            </span>
          )}

          {/* Discussion tags */}
          {isDiscussion && item.tags && item.tags.length > 0 && (
            <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", marginTop: "2px" }}>
              {item.tags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  style={{
                    fontSize: "10px",
                    backgroundColor: "rgba(99,102,241,0.15)",
                    color: "#a5b4fc",
                    padding: "1px 5px",
                    borderRadius: "4px",
                  }}
                >
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Unread badge */}
        {item.unreadCount > 0 && <UnreadBadge count={item.unreadCount} />}
      </div>
    </Link>
  );
}

// ─── Section Header ───────────────────────────────────────────
function SectionHeader({
  label,
  isCollapsed,
  onToggle,
  onAdd,
}: {
  label: string;
  isCollapsed: boolean;
  onToggle: () => void;
  onAdd?: () => void;
}) {
  const [addHovered, setAddHovered] = useState(false);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        padding: "4px 8px",
        marginBottom: "2px",
        cursor: "pointer",
      }}
      onClick={onToggle}
    >
      <span
        style={{
          fontSize: "11px",
          fontWeight: 700,
          letterSpacing: "0.08em",
          color: "rgba(255,255,255,0.3)",
          textTransform: "uppercase",
          flex: 1,
          userSelect: "none",
        }}
      >
        {label}
      </span>
      {/* Collapse arrow */}
      <svg
        width="12"
        height="12"
        viewBox="0 0 24 24"
        fill="none"
        style={{
          transform: isCollapsed ? "rotate(-90deg)" : "rotate(0)",
          transition: "transform 0.2s ease",
          color: "rgba(255,255,255,0.3)",
        }}
      >
        <path d="M6 9l6 6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      {/* Add button */}
      {onAdd && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onAdd();
          }}
          onMouseEnter={() => setAddHovered(true)}
          onMouseLeave={() => setAddHovered(false)}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "2px",
            marginLeft: "4px",
            borderRadius: "4px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: addHovered ? "rgba(255,255,255,0.08)" : "transparent",
            transition: "background 0.15s",
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M12 5v14M5 12h14" stroke="rgba(255,255,255,0.4)" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}

// ─── Search Bar ───────────────────────────────────────────────
function SearchBar({
  value,
  onChange,
}: {
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "8px",
        backgroundColor: "rgba(255,255,255,0.06)",
        borderRadius: "8px",
        padding: "7px 10px",
        border: "1px solid rgba(255,255,255,0.06)",
        transition: "border-color 0.15s",
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
        <circle cx="11" cy="11" r="8" stroke="rgba(255,255,255,0.3)" strokeWidth="2" />
        <path d="m21 21-4.35-4.35" stroke="rgba(255,255,255,0.3)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <input
        type="text"
        placeholder="Search messages..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{
          background: "none",
          border: "none",
          outline: "none",
          color: "rgba(255,255,255,0.8)",
          fontSize: "13px",
          flex: 1,
          caretColor: "#6366f1",
        }}
      />
      {value && (
        <button
          onClick={() => onChange("")}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: 0,
            display: "flex",
            color: "rgba(255,255,255,0.4)",
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
            <path d="M18 6L6 18M6 6l12 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
      )}
    </div>
  );
}

// ─── New Chat Button ──────────────────────────────────────────
function NewChatButton({ onClick }: { onClick: () => void }) {
  const [hovered, setHovered] = useState(false);
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px",
        padding: "8px 12px",
        borderRadius: "8px",
        border: "1px solid rgba(99,102,241,0.3)",
        backgroundColor: hovered ? "rgba(99,102,241,0.15)" : "rgba(99,102,241,0.08)",
        color: "#a5b4fc",
        fontSize: "13px",
        fontWeight: 500,
        cursor: "pointer",
        transition: "all 0.15s ease",
        width: "100%",
      }}
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      New Conversation
    </button>
  );
}

// ─── User Footer ──────────────────────────────────────────────
function UserFooter() {
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);
  const statuses: UserStatus[] = ["online", "idle", "dnd", "offline"];
  const statusLabels: Record<UserStatus, string> = {
    online: "Online",
    idle: "Away",
    dnd: "Do Not Disturb",
    offline: "Appear Offline",
  };
  const [currentStatus, setCurrentStatus] = useState<UserStatus>("online");

  return (
    <div
      style={{
        borderTop: "1px solid rgba(255,255,255,0.06)",
        padding: "10px 12px",
        display: "flex",
        alignItems: "center",
        gap: "10px",
        position: "relative",
      }}
    >
      <Avatar name="You" size={32} status={currentStatus} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: "13px",
            fontWeight: 600,
            color: "rgba(255,255,255,0.9)",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          Matin
        </div>
        <button
          onClick={() => setStatusMenuOpen((v) => !v)}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: 0,
            display: "flex",
            alignItems: "center",
            gap: "4px",
          }}
        >
          <StatusDot status={currentStatus} />
          <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)" }}>
            {statusLabels[currentStatus]}
          </span>
        </button>
      </div>
      {/* Settings icon */}
      <Link href="/platform/settings">
        <button
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "4px",
            borderRadius: "6px",
            display: "flex",
            color: "rgba(255,255,255,0.3)",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path
              d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
        </button>
      </Link>

      {/* Status Menu */}
      {statusMenuOpen && (
        <div
          style={{
            position: "absolute",
            bottom: "60px",
            left: "12px",
            backgroundColor: "#1e1e22",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "10px",
            padding: "6px",
            zIndex: 100,
            minWidth: "180px",
            boxShadow: "0 8px 32px rgba(0,0,0,0.4)",
          }}
        >
          {statuses.map((s) => (
            <button
              key={s}
              onClick={() => {
                setCurrentStatus(s);
                setStatusMenuOpen(false);
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                width: "100%",
                padding: "8px 10px",
                borderRadius: "6px",
                border: "none",
                background: currentStatus === s ? "rgba(99,102,241,0.1)" : "none",
                cursor: "pointer",
                color: "rgba(255,255,255,0.8)",
                fontSize: "13px",
              }}
            >
              <StatusDot status={s} />
              {statusLabels[s]}
              {currentStatus === s && (
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{ marginLeft: "auto" }}
                >
                  <path
                    d="M5 13l4 4L19 7"
                    stroke="#6366f1"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Main Sidebar ─────────────────────────────────────────────
export function MessagingSidebar() {
  const pathname = usePathname();
  const [search, setSearch] = useState("");
  const [sections, setSections] = useState<SidebarSection[]>(MOCK_SECTIONS);

  const toggleSection = useCallback((sectionId: string) => {
    setSections((prev) =>
      prev.map((s) =>
        s.id === sectionId ? { ...s, isCollapsed: !s.isCollapsed } : s
      )
    );
  }, []);

  const filteredSections = sections.map((section) => ({
    ...section,
    items: search
      ? section.items.filter((item) =>
          item.name.toLowerCase().includes(search.toLowerCase()) ||
          item.lastMessage?.content.toLowerCase().includes(search.toLowerCase())
        )
      : section.items,
  }));

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        overflow: "hidden",
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: "16px 12px 12px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            marginBottom: "12px",
          }}
        >
          <div
            style={{
              width: "28px",
              height: "28px",
              borderRadius: "8px",
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
                fill="white"
                fillOpacity="0.9"
              />
            </svg>
          </div>
          <span
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "rgba(255,255,255,0.9)",
              letterSpacing: "-0.01em",
            }}
          >
            Messages
          </span>
        </div>
        <SearchBar value={search} onChange={setSearch} />
      </div>

      {/* Scrollable sections */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "8px 8px",
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,255,255,0.1) transparent",
        }}
      >
        {/* New chat button at top */}
        <div style={{ marginBottom: "12px" }}>
          <NewChatButton onClick={() => console.log("new chat")} />
        </div>

        {filteredSections.map((section) => (
          <div key={section.id} style={{ marginBottom: "16px" }}>
            <SectionHeader
              label={section.label}
              isCollapsed={section.isCollapsed}
              onToggle={() => toggleSection(section.id)}
              onAdd={
                section.type === "dms"
                  ? () => console.log("new DM")
                  : section.type === "channels"
                  ? () => console.log("new channel")
                  : undefined
              }
            />

            {!section.isCollapsed && (
              <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                {section.items.length === 0 ? (
                  <div
                    style={{
                      padding: "8px",
                      fontSize: "12px",
                      color: "rgba(255,255,255,0.25)",
                      textAlign: "center",
                    }}
                  >
                    {search ? "No results" : "Nothing here yet"}
                  </div>
                ) : (
                  section.items.map((item) => {
                    const href = getConversationHref(item);
                    const isActive = pathname === href || pathname.startsWith(href + "/");
                    return (
                      <SidebarItem key={item.id} item={item} isActive={isActive} />
                    );
                  })
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* User footer */}
      <UserFooter />
    </div>
  );
}
