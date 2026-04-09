"use client";

import { useState, useRef, useEffect, useCallback, type KeyboardEvent } from "react";
import type { MessageAttachment } from "./types";
export interface ChatUser {
  id: string;
  username: string;
  displayName: string;
  status: string;
  isAI?: boolean;
}



interface ChatMessage {
  id: string;
  author: ChatUser;
  content: string;
  type: "text" | "ai_response";
  attachments: MessageAttachment[];
  isEdited?: boolean;
  status: "sending" | "sent" | "delivered";
  createdAt: Date;
  updatedAt: Date;
}




/* ───────── Message Status ───────── */

export type MessageStatus =
  | "sending"
  | "sent"
  | "delivered"
  | "failed";





/* ───────── Message Type ───────── */

export type ChatMessageType =
  | "text"
  | "ai_response";


/* ───────── Base Message ───────── */

export interface BaseMessage {
  id: string;
  author: ChatUser;
  content: string;
  attachments: MessageAttachment[];

  status: MessageStatus;

  createdAt: Date;
  updatedAt: Date;

  isEdited?: boolean;
}


/* ───────── AI Model ───────── */

export type AIModel =
  | "aidea-default"
  | "gpt-4o"
  | "gpt-4o-mini"
  | "claude-3-5-sonnet"
  | "claude-3-haiku"
  | "gemini-1-5-pro";

// ─── Types ─────────────────────────────────────────────────────────────────
export interface AIMessage extends BaseMessage {
  type: ChatMessageType;

  isStreaming?: boolean;

  tokensUsed?: number;

  aiModel?: AIModel;
}


interface ModelOption {
  id: AIModel;
  name: string;
  provider: string;
  description: string;
  contextWindow: string;
  isFree: boolean;
  isByom: boolean;
  color: string;
}

// ─── Constants ─────────────────────────────────────────────────────────────
const MODEL_OPTIONS: ModelOption[] = [
  {
    id: "aidea-default",
    name: "Aidea Default",
    provider: "Aidea",
    description: "Optimized for ideas & creativity",
    contextWindow: "128K",
    isFree: true,
    isByom: false,
    color: "#6366f1",
  },
  {
    id: "gpt-4o",
    name: "GPT-4o",
    provider: "OpenAI",
    description: "Most capable, multimodal",
    contextWindow: "128K",
    isFree: false,
    isByom: true,
    color: "#10a37f",
  },
  {
    id: "gpt-4o-mini",
    name: "GPT-4o Mini",
    provider: "OpenAI",
    description: "Fast & cost-effective",
    contextWindow: "128K",
    isFree: false,
    isByom: true,
    color: "#10a37f",
  },
  {
    id: "claude-3-5-sonnet",
    name: "Claude 3.5 Sonnet",
    provider: "Anthropic",
    description: "Best for coding & analysis",
    contextWindow: "200K",
    isFree: false,
    isByom: true,
    color: "#d97706",
  },
  {
    id: "claude-3-haiku",
    name: "Claude 3 Haiku",
    provider: "Anthropic",
    description: "Ultra-fast responses",
    contextWindow: "200K",
    isFree: false,
    isByom: true,
    color: "#d97706",
  },
  {
    id: "gemini-1-5-pro",
    name: "Gemini 1.5 Pro",
    provider: "Google",
    description: "Longest context window",
    contextWindow: "1M",
    isFree: false,
    isByom: true,
    color: "#4285f4",
  },
];

const PROMPT_TEMPLATES = [
  {
    icon: "💡",
    label: "Analyze my idea",
    prompt: "Analyze this idea and provide feedback on its strengths, weaknesses, and potential improvements: ",
  },
  {
    icon: "📝",
    label: "Summarize discussion",
    prompt: "Please summarize the key points from this discussion: ",
  },
  {
    icon: "🚀",
    label: "Brainstorm features",
    prompt: "Help me brainstorm features for: ",
  },
  {
    icon: "🔍",
    label: "Research topic",
    prompt: "Research and explain the following topic in detail: ",
  },
  {
    icon: "✍️",
    label: "Improve writing",
    prompt: "Please improve the writing and clarity of: ",
  },
  {
    icon: "⚡",
    label: "Code review",
    prompt: "Review this code and suggest improvements: ",
  },
];

const AI_USER: ChatUser = {
  id: "aidea-ai",
  username: "aidea_ai",
  displayName: "Aidea AI",
  status: "online",
  isAI: true,
};

const ME_USER: ChatUser = {
  id: "me",
  username: "me",
  displayName: "You",
  status: "online",
};


// ─── Helpers ───────────────────────────────────────────────────────────────
function formatTokens(n: number): string {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return `${n}`;
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

// Fake streaming simulation — در production جایگزین با fetch SSE میشه
async function* fakeStream(text: string): AsyncGenerator<string> {
  const words = text.split(" ");
  for (const word of words) {
    await new Promise((r) => setTimeout(r, 30 + Math.random() * 60));
    yield word + " ";
  }
}

// ─── Model Selector ────────────────────────────────────────────────────────
function ModelSelector({
  selected,
  onSelect,
}: {
  selected: AIModel;
  onSelect: (m: AIModel) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = MODEL_OPTIONS.find((m) => m.id === selected) ?? MODEL_OPTIONS[0];

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  return (
    <div ref={ref} style={{ position: "relative" }}>
      <button
        onClick={() => setOpen((v) => !v)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: "8px",
          padding: "6px 12px",
          borderRadius: "8px",
          border: `1px solid ${current.color}30`,
          backgroundColor: `${current.color}10`,
          cursor: "pointer",
          color: "rgba(255,255,255,0.85)",
          fontSize: "13px",
          fontWeight: 500,
          transition: "all 0.15s",
        }}
      >
        <span
          style={{
            width: "8px",
            height: "8px",
            borderRadius: "50%",
            backgroundColor: current.color,
            flexShrink: 0,
          }}
        />
        {current.name}
        <svg
          width="12"
          height="12"
          viewBox="0 0 24 24"
          fill="none"
          style={{ transform: open ? "rotate(180deg)" : "rotate(0)", transition: "transform 0.2s" }}
        >
          <path d="M6 9l6 6 6-6" stroke="rgba(255,255,255,0.5)" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: "absolute",
            top: "calc(100% + 8px)",
            left: 0,
            width: "300px",
            backgroundColor: "#1a1a1f",
            border: "1px solid rgba(255,255,255,0.1)",
            borderRadius: "12px",
            padding: "8px",
            zIndex: 50,
            boxShadow: "0 16px 48px rgba(0,0,0,0.5)",
          }}
        >
          {MODEL_OPTIONS.map((model) => (
            <button
              key={model.id}
              onClick={() => {
                onSelect(model.id);
                setOpen(false);
              }}
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: "10px",
                width: "100%",
                padding: "10px",
                borderRadius: "8px",
                border: "none",
                backgroundColor:
                  selected === model.id ? "rgba(255,255,255,0.06)" : "transparent",
                cursor: "pointer",
                textAlign: "left",
                transition: "background 0.15s",
              }}
            >
              <span
                style={{
                  width: "10px",
                  height: "10px",
                  borderRadius: "50%",
                  backgroundColor: model.color,
                  flexShrink: 0,
                  marginTop: "3px",
                }}
              />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "6px",
                    marginBottom: "2px",
                  }}
                >
                  <span
                    style={{
                      fontSize: "13px",
                      fontWeight: 600,
                      color: "rgba(255,255,255,0.9)",
                    }}
                  >
                    {model.name}
                  </span>
                  <span
                    style={{
                      fontSize: "10px",
                      color: "rgba(255,255,255,0.4)",
                      backgroundColor: "rgba(255,255,255,0.06)",
                      padding: "1px 5px",
                      borderRadius: "4px",
                    }}
                  >
                    {model.provider}
                  </span>
                  {model.isByom && (
                    <span
                      style={{
                        fontSize: "10px",
                        color: "#f59e0b",
                        backgroundColor: "rgba(245,158,11,0.1)",
                        padding: "1px 5px",
                        borderRadius: "4px",
                      }}
                    >
                      BYOM
                    </span>
                  )}
                  {model.isFree && (
                    <span
                      style={{
                        fontSize: "10px",
                        color: "#22c55e",
                        backgroundColor: "rgba(34,197,94,0.1)",
                        padding: "1px 5px",
                        borderRadius: "4px",
                      }}
                    >
                      Free
                    </span>
                  )}
                </div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                  }}
                >
                  <span
                    style={{ fontSize: "11px", color: "rgba(255,255,255,0.4)" }}
                  >
                    {model.description}
                  </span>
                  <span
                    style={{
                      fontSize: "10px",
                      color: "rgba(255,255,255,0.25)",
                      flexShrink: 0,
                    }}
                  >
                    {model.contextWindow} ctx
                  </span>
                </div>
              </div>
              {selected === model.id && (
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" style={{ flexShrink: 0 }}>
                  <path d="M5 13l4 4L19 7" stroke="#6366f1" strokeWidth="2" strokeLinecap="round" />
                </svg>
              )}
            </button>
          ))}

          {/* BYOM link */}
          <div
            style={{
              borderTop: "1px solid rgba(255,255,255,0.06)",
              marginTop: "6px",
              paddingTop: "6px",
            }}
          >
            <a
              href="/platform/settings/byom"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "8px 10px",
                borderRadius: "6px",
                color: "#a5b4fc",
                fontSize: "12px",
                textDecoration: "none",
              }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              Add your own API key (BYOM)
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Message Bubble (AI specific) ─────────────────────────────────────────
function AIMessageBubble({ message }: { message: AIMessage }) {
  const isAI = message.author.isAI;
  const [copied, setCopied] = useState(false);

  const handleCopy = useCallback(() => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [message.content]);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: isAI ? "flex-start" : "flex-end",
        gap: "4px",
        maxWidth: "100%",
        animation: "fadeSlideIn 0.2s ease",
      }}
    >
      {/* Avatar + Name row (AI only) */}
      {isAI && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            paddingLeft: "4px",
          }}
        >
          <div
            style={{
              width: "24px",
              height: "24px",
              borderRadius: "8px",
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 2L13.5 8.5L20 10L13.5 11.5L12 18L10.5 11.5L4 10L10.5 8.5L12 2Z"
                fill="white"
              />
            </svg>
          </div>
          <span style={{ fontSize: "12px", fontWeight: 600, color: "#a5b4fc" }}>
            Aidea AI
          </span>
          {message.aiModel && message.aiModel !== "aidea-default" && (
            <span
              style={{
                fontSize: "10px",
                color: "rgba(255,255,255,0.3)",
                backgroundColor: "rgba(255,255,255,0.05)",
                padding: "1px 5px",
                borderRadius: "4px",
              }}
            >
              {message.aiModel}
            </span>
          )}
          <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.25)" }}>
            {formatTime(message.createdAt)}
          </span>
        </div>
      )}

      {/* Bubble */}
      <div
        style={{
          maxWidth: "85%",
          position: "relative",
        }}
      >
        <div
          style={{
            padding: isAI ? "14px 16px" : "10px 14px",
            borderRadius: isAI ? "4px 16px 16px 16px" : "16px 4px 16px 16px",
            backgroundColor: isAI
              ? "rgba(255,255,255,0.04)"
              : "rgba(99,102,241,0.2)",
            border: isAI
              ? "1px solid rgba(255,255,255,0.07)"
              : "1px solid rgba(99,102,241,0.3)",
            color: "rgba(255,255,255,0.88)",
            fontSize: "14px",
            lineHeight: 1.7,
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
            position: "relative",
          }}
        >
          {/* Streaming cursor */}
          {message.isStreaming ? (
            <>
              {message.content}
              <span
                style={{
                  display: "inline-block",
                  width: "2px",
                  height: "16px",
                  backgroundColor: "#6366f1",
                  marginLeft: "2px",
                  verticalAlign: "middle",
                  animation: "blink 1s ease infinite",
                }}
              />
            </>
          ) : (
            message.content
          )}
        </div>

        {/* Actions (AI messages only, after streaming done) */}
        {isAI && !message.isStreaming && (
          <div
            style={{
              display: "flex",
              gap: "6px",
              marginTop: "6px",
              paddingLeft: "4px",
            }}
          >
            {[
              {
                icon: copied ? "✓" : "⎘",
                label: copied ? "Copied!" : "Copy",
                onClick: handleCopy,
                active: copied,
              },
              {
                icon: "↺",
                label: "Regenerate",
                onClick: () => console.log("regenerate"),
                active: false,
              },
              {
                icon: "👍",
                label: "Good",
                onClick: () => console.log("good"),
                active: false,
              },
              {
                icon: "👎",
                label: "Bad",
                onClick: () => console.log("bad"),
                active: false,
              },
            ].map((action) => (
              <button
                key={action.label}
                onClick={action.onClick}
                title={action.label}
                style={{
                  background: "none",
                  border: "1px solid rgba(255,255,255,0.07)",
                  borderRadius: "6px",
                  padding: "3px 8px",
                  cursor: "pointer",
                  fontSize: "11px",
                  color: action.active
                    ? "#a5b4fc"
                    : "rgba(255,255,255,0.35)",
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  transition: "all 0.15s",
                  backgroundColor: action.active
                    ? "rgba(99,102,241,0.1)"
                    : "transparent",
                }}
              >
                <span>{action.icon}</span>
                <span>{action.label}</span>
              </button>
            ))}

            {/* Token count */}
            {message.tokensUsed && (
              <span
                style={{
                  fontSize: "11px",
                  color: "rgba(255,255,255,0.2)",
                  marginLeft: "auto",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {formatTokens(message.tokensUsed)} tokens
              </span>
            )}
          </div>
        )}
      </div>

      {/* User time */}
      {!isAI && (
        <span
          style={{
            fontSize: "11px",
            color: "rgba(255,255,255,0.25)",
            paddingRight: "4px",
          }}
        >
          {formatTime(message.createdAt)}
        </span>
      )}
    </div>
  );
}

// ─── Prompt Templates Panel ────────────────────────────────────────────────
function PromptTemplates({ onSelect }: { onSelect: (prompt: string) => void }) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))",
        gap: "8px",
        padding: "0 0 16px",
      }}
    >
      {PROMPT_TEMPLATES.map((t) => (
        <button
          key={t.label}
          onClick={() => onSelect(t.prompt)}
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: "10px",
            padding: "12px",
            borderRadius: "10px",
            border: "1px solid rgba(255,255,255,0.07)",
            backgroundColor: "rgba(255,255,255,0.03)",
            cursor: "pointer",
            textAlign: "left",
            transition: "all 0.15s",
            color: "rgba(255,255,255,0.7)",
          }}
        >
          <span style={{ fontSize: "18px" }}>{t.icon}</span>
          <span style={{ fontSize: "12px", lineHeight: 1.4 }}>{t.label}</span>
        </button>
      ))}
    </div>
  );
}

// ─── Welcome Screen ────────────────────────────────────────────────────────
function WelcomeScreen({ onTemplateSelect }: { onTemplateSelect: (p: string) => void }) {
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        flex: 1,
        padding: "40px 24px",
        gap: "24px",
        textAlign: "center",
      }}
    >
      {/* Logo */}
      <div
        style={{
          width: "72px",
          height: "72px",
          borderRadius: "22px",
          background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 12px 40px rgba(99,102,241,0.35)",
        }}
      >
        <svg width="36" height="36" viewBox="0 0 24 24" fill="none">
          <path
            d="M12 2L13.5 8.5L20 10L13.5 11.5L12 18L10.5 11.5L4 10L10.5 8.5L12 2Z"
            fill="white"
            fillOpacity="0.95"
          />
          <path
            d="M19 16L19.8 18.2L22 19L19.8 19.8L19 22L18.2 19.8L16 19L18.2 18.2L19 16Z"
            fill="white"
            fillOpacity="0.6"
          />
        </svg>
      </div>

      <div>
        <h2
          style={{
            fontSize: "24px",
            fontWeight: 700,
            color: "rgba(255,255,255,0.92)",
            margin: "0 0 8px",
            letterSpacing: "-0.02em",
          }}
        >
          Hi, I'm Aidea AI
        </h2>
        <p
          style={{
            fontSize: "15px",
            color: "rgba(255,255,255,0.45)",
            margin: 0,
            maxWidth: "380px",
            lineHeight: 1.65,
          }}
        >
          Your intelligent workspace companion. Ask me anything, analyze ideas,
          brainstorm features, or get help with writing and code.
        </p>
      </div>

      {/* Capabilities */}
      <div
        style={{
          display: "flex",
          gap: "10px",
          flexWrap: "wrap",
          justifyContent: "center",
          maxWidth: "500px",
        }}
      >
        {[
          "💡 Idea analysis",
          "📊 Data insights",
          "✍️ Writing help",
          "💻 Code review",
          "🔍 Research",
          "📝 Summaries",
        ].map((cap) => (
          <span
            key={cap}
            style={{
              fontSize: "12px",
              padding: "5px 12px",
              borderRadius: "20px",
              backgroundColor: "rgba(255,255,255,0.05)",
              border: "1px solid rgba(255,255,255,0.08)",
              color: "rgba(255,255,255,0.55)",
            }}
          >
            {cap}
          </span>
        ))}
      </div>

      {/* Template suggestions */}
      <div style={{ width: "100%", maxWidth: "600px" }}>
        <p
          style={{
            fontSize: "12px",
            fontWeight: 600,
            color: "rgba(255,255,255,0.3)",
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            marginBottom: "10px",
          }}
        >
          Quick Start
        </p>
        <PromptTemplates onSelect={onTemplateSelect} />
      </div>
    </div>
  );
}

// ─── AI Input Bar ──────────────────────────────────────────────────────────
function AIInputBar({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled: boolean;
}) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = `${Math.min(ta.scrollHeight, 200)}px`;
  }, [value]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!isStreaming && value.trim()) onSend();
      }
    },
    [onSend, isStreaming, value]
  );

  return (
    <div
      style={{
        borderRadius: "14px",
        border: isFocused
          ? "1px solid rgba(99,102,241,0.5)"
          : "1px solid rgba(255,255,255,0.08)",
        backgroundColor: "rgba(255,255,255,0.04)",
        transition: "border-color 0.2s",
        overflow: "hidden",
      }}
    >
      {/* Textarea */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder="Ask Aidea AI anything… (Shift+Enter for new line)"
        disabled={disabled}
        rows={1}
        style={{
          width: "100%",
          padding: "14px 16px 4px",
          background: "none",
          border: "none",
          outline: "none",
          color: "rgba(255,255,255,0.88)",
          fontSize: "14px",
          lineHeight: 1.6,
          resize: "none",
          fontFamily: "inherit",
          caretColor: "#6366f1",
          boxSizing: "border-box",
          minHeight: "52px",
          maxHeight: "200px",
          overflowY: "auto",
        }}
      />

      {/* Toolbar row */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          padding: "8px 12px",
          gap: "8px",
        }}
      >
        {/* Attachment buttons */}
        {[
          {
            title: "Attach file",
            icon: (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ),
          },
          {
            title: "Add image",
            icon: (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" strokeWidth="2" />
                <circle cx="8.5" cy="8.5" r="1.5" fill="currentColor" />
                <path d="M21 15l-5-5L5 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            ),
          },
          {
            title: "Link idea",
            icon: (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path
                  d="M12 2L13.5 8.5L20 10L13.5 11.5L12 18L10.5 11.5L4 10L10.5 8.5L12 2Z"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ),
          },
        ].map((btn) => (
          <button
            key={btn.title}
            title={btn.title}
            style={{
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "4px",
              borderRadius: "6px",
              color: "rgba(255,255,255,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              transition: "color 0.15s",
            }}
          >
            {btn.icon}
          </button>
        ))}

        {/* Char count */}
        {value.length > 0 && (
          <span
            style={{
              fontSize: "11px",
              color:
                value.length > 3800
                  ? "#ef4444"
                  : "rgba(255,255,255,0.25)",
              marginLeft: "4px",
            }}
          >
            {value.length}/4000
          </span>
        )}

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Hint */}
        <span style={{ fontSize: "11px", color: "rgba(255,255,255,0.2)" }}>
          {isStreaming ? "" : "Enter ↵ to send"}
        </span>

        {/* Send / Stop */}
        {isStreaming ? (
          <button
            onClick={onStop}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 14px",
              borderRadius: "10px",
              border: "1px solid rgba(239,68,68,0.3)",
              backgroundColor: "rgba(239,68,68,0.1)",
              color: "#f87171",
              fontSize: "13px",
              fontWeight: 500,
              cursor: "pointer",
              transition: "all 0.15s",
            }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none">
              <rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" />
            </svg>
            Stop
          </button>
        ) : (
          <button
            onClick={onSend}
            disabled={!value.trim() || disabled}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "6px",
              padding: "8px 16px",
              borderRadius: "10px",
              border: "none",
              backgroundColor:
                value.trim() && !disabled ? "#6366f1" : "rgba(99,102,241,0.2)",
              color: value.trim() && !disabled ? "#fff" : "rgba(255,255,255,0.3)",
              fontSize: "13px",
              fontWeight: 600,
              cursor: value.trim() && !disabled ? "pointer" : "not-allowed",
              transition: "all 0.2s",
              boxShadow:
                value.trim() && !disabled
                  ? "0 4px 16px rgba(99,102,241,0.4)"
                  : "none",
            }}
          >
            Send
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}

// ─── Main AI Chat Interface ────────────────────────────────────────────────
export function AIChatInterface() {
  const [messages, setMessages] = useState<AIMessage[]>([]);
  const [input, setInput] = useState("");
  const [selectedModel, setSelectedModel] = useState<AIModel>("aidea-default");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamAbort, setStreamAbort] = useState<(() => void) | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const streamingIdRef = useRef<string | null>(null);

  // Auto scroll
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // Send message
  const handleSend = useCallback(async () => {
    const content = input.trim();
    if (!content || isStreaming) return;

    setInput("");

    // Add user message
    const userMsg: AIMessage = {
      id: `user-${Date.now()}`,
      author: ME_USER,
      content,
      type: "text",
      attachments: [],
      isEdited: false,
      status: "sent",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // Add AI placeholder
    const aiMsgId = `ai-${Date.now()}`;
    const aiMsg: AIMessage = {
      id: aiMsgId,
      author: AI_USER,
      content: "",
      type: "ai_response",
      attachments: [],
      isEdited: false,
      status: "sending",
      createdAt: new Date(),
      updatedAt: new Date(),
      isStreaming: true,
      aiModel: selectedModel,
    };

    setMessages((prev) => [...prev, userMsg, aiMsg]);
    streamingIdRef.current = aiMsgId;
    setIsStreaming(true);

    // Fake AI response — در production اینجا fetch به AI API میره
    const fakeResponse = `That's a great question! Here's my analysis:

**Key Insights:**
- The concept you've described has strong potential in the current market landscape
- Consider focusing on user experience as the primary differentiator
- Integration with existing workflows will be crucial for adoption

**Recommended Next Steps:**
1. Validate with 5-10 target users
2. Build a minimum viable prototype
3. Measure engagement metrics early

**Potential Challenges:**
- Market saturation in adjacent spaces
- Technical complexity of real-time features
- User onboarding friction

Would you like me to dive deeper into any of these areas?`;

    let stopped = false;
    const stop = () => { stopped = true; };
    setStreamAbort(() => stop);

    try {
      let accumulated = "";
      for await (const chunk of fakeStream(fakeResponse)) {
        if (stopped) break;
        accumulated += chunk;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === aiMsgId
              ? { ...m, content: accumulated, updatedAt: new Date() }
              : m
          )
        );
      }

      // Mark done
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? {
                ...m,
                content: stopped ? accumulated + " [stopped]" : accumulated,
                isStreaming: false,
                status: "delivered" as const,
                tokensUsed: Math.floor(accumulated.length / 4),
                updatedAt: new Date(),
              }
            : m
        )
      );
    } finally {
      setIsStreaming(false);
      setStreamAbort(null);
      streamingIdRef.current = null;
    }
  }, [input, isStreaming, selectedModel]);

  const handleStop = useCallback(() => {
    streamAbort?.();
  }, [streamAbort]);

  const handleTemplateSelect = useCallback((prompt: string) => {
    setInput(prompt);
  }, []);

  const handleNewChat = useCallback(() => {
    setMessages([]);
    setInput("");
  }, []);

  const showWelcome = messages.length === 0;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        backgroundColor: "#0f0f10",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "12px",
          padding: "14px 20px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          backgroundColor: "#0f0f10",
          flexShrink: 0,
        }}
      >
        {/* AI Avatar */}
        <div
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "10px",
            background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
            boxShadow: "0 4px 12px rgba(99,102,241,0.3)",
          }}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
            <path
              d="M12 2L13.5 8.5L20 10L13.5 11.5L12 18L10.5 11.5L4 10L10.5 8.5L12 2Z"
              fill="white"
            />
          </svg>
        </div>

        <div style={{ flex: 1 }}>
          <div
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "rgba(255,255,255,0.92)",
              letterSpacing: "-0.01em",
            }}
          >
            Aidea AI
          </div>
          <div
            style={{
              fontSize: "12px",
              color: "rgba(255,255,255,0.35)",
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <span
              style={{
                width: "6px",
                height: "6px",
                borderRadius: "50%",
                backgroundColor: "#22c55e",
                display: "inline-block",
              }}
            />
            Always online · {messages.length} messages
          </div>
        </div>

        {/* Model selector */}
        <ModelSelector selected={selectedModel} onSelect={setSelectedModel} />

        {/* New chat */}
        <button
          onClick={handleNewChat}
          title="New conversation"
          style={{
            background: "none",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: "8px",
            padding: "7px 12px",
            cursor: "pointer",
            color: "rgba(255,255,255,0.5)",
            fontSize: "12px",
            display: "flex",
            alignItems: "center",
            gap: "6px",
            transition: "all 0.15s",
          }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
            <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          New Chat
        </button>

        {/* Export */}
        {messages.length > 0 && (
          <button
            title="Export conversation"
            style={{
              background: "none",
              border: "1px solid rgba(255,255,255,0.08)",
              borderRadius: "8px",
              padding: "7px",
              cursor: "pointer",
              color: "rgba(255,255,255,0.4)",
              display: "flex",
              alignItems: "center",
              transition: "all 0.15s",
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
              <path
                d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>

      {/* Messages area */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: showWelcome ? "0" : "20px 24px",
          display: "flex",
          flexDirection: "column",
          scrollbarWidth: "thin",
          scrollbarColor: "rgba(255,255,255,0.08) transparent",
        }}
      >
        {showWelcome ? (
          <WelcomeScreen onTemplateSelect={handleTemplateSelect} />
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "20px",
              maxWidth: "800px",
              width: "100%",
              margin: "0 auto",
            }}
          >
            {messages.map((msg) => (
              <AIMessageBubble key={msg.id} message={msg} />
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input area */}
      <div
        style={{
          padding: "16px 24px 20px",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          backgroundColor: "#0f0f10",
          flexShrink: 0,
        }}
      >
        <div style={{ maxWidth: "800px", margin: "0 auto" }}>
          <AIInputBar
            value={input}
            onChange={setInput}
            onSend={handleSend}
            onStop={handleStop}
            isStreaming={isStreaming}
            disabled={false}
          />
          <p
            style={{
              textAlign: "center",
              fontSize: "11px",
              color: "rgba(255,255,255,0.2)",
              margin: "10px 0 0",
            }}
          >
            Aidea AI can make mistakes. Verify important information.
          </p>
        </div>
      </div>

      {/* Global styles */}
      <style>{`
        @keyframes fadeSlideIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0; }
        }
      `}</style>
    </div>
  );
}
