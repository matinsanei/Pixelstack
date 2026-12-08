/* Pinned message bar (preview + jump + unpin). */

"use client";

import Icon from "@/shared/ui/AppIcon";
import { TgIconButton } from "../tg-ui";
import { GIFT_RE } from "./emoji-art";

/**
 * Plain single-line preview. MessageBody renders block-level nodes
 * (paragraphs, headings, code, quote blocks) — great in bubbles, fatal in
 * the bar: the preview wraps into a tall column and pushes the header down.
 * Strip the inherited reply-quote chain and light markdown instead, then
 * collapse to one truncating line.
 */
function pinnedPreview(body: string): string {
  const trimmed = body.trim();
  if (GIFT_RE.exec(trimmed)) return "Sticker";

  // A pinned reply quotes its ancestor — preview what the pinned message
  // SAID, not the embedded quote chain.
  const lines = body.split("\n");
  let qi = 0;
  while (qi < lines.length && lines[qi].trimStart().startsWith(">")) qi++;
  const quoted = qi > 0 ? lines.slice(0, qi).map((l) => l.trim().replace(/^>+\s?/, "")).filter(Boolean).pop() ?? "" : "";
  const text = (qi > 0 ? lines.slice(qi).join("\n") : body).trim() || quoted;

  const flat = text
    .replace(/```([\s\S]*?)```/g, (_m, code: string) => ((code as string).trim().split("\n")[0] as string).trim() || "Code")
    .replace(/`([^`\n]+)`/g, "$1")
    .replace(/^#{1,3}\s+/gm, "")
    .replace(/\*\*?([^*]+)\*\*?/g, "$1")
    .replace(/~~([^~]+)~~/g, "$1")
    .replace(/_([^_\n]+)_/g, "$1")
    .replace(/^>\s?/gm, "")
    .replace(/!?\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*[-*+]\s+/gm, "")
    .replace(/^\s*\d+[-.)]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();

  const cut = flat.length > 140 ? `${flat.slice(0, 140)}…` : flat;
  return cut || "Message";
}

export function PinnedBar({ pinned, onJump, onUnpin }: {
  pinned: { id: string | null; body: string };
  onJump: () => void;
  onUnpin: () => void;
}) {
  return (
    <div className="relative z-[5] flex animate-[tg-drop-in_0.15s_ease-out] justify-center px-4 pt-2 max-sm:px-2">
      <div className="flex min-h-11 w-[calc(100%-2rem)] max-w-[47.5rem] items-center gap-2 rounded-xl border border-tg-border bg-tg-bg py-1.5 pl-2.5 pr-1.5 text-start">
        {/* Pin glyph, not the peer's avatar — Telegram parity: the pinned bar
            sits INSIDE the chat, the peer identity lives in the header. */}
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-tg-hover text-tg-primary" aria-hidden="true">
          <Icon name="PushPin" size={15} />
        </span>
        <button
          type="button"
          onClick={onJump}
          title="Go to pinned message"
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 py-0.5 text-start transition-colors hover:bg-tg-hover"
        >
          <span className="w-0.5 shrink-0 self-stretch rounded-sm bg-tg-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold leading-snug text-tg-primary">Pinned message</span>
            <span className="block truncate text-[13px] leading-snug text-tg-sub" dir="auto">{pinnedPreview(pinned.body)}</span>
          </span>
        </button>
        <TgIconButton label="Go to pinned message" onClick={onJump}>
          <Icon name="MessageSquare" size={18} />
        </TgIconButton>
        <TgIconButton label="Unpin message" title="Unpin" onClick={onUnpin}>
          <Icon name="Close" size={18} />
        </TgIconButton>
      </div>
    </div>
  );
}
