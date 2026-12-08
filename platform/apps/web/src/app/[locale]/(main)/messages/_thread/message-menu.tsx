/* Long-press / right-click message context menu (reactions, actions). */
"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { EMOJI_CATEGORIES } from "@/features/social/emoji";
import { EmojiImg } from "@/features/social/emoji-img";
import { NO_INPUT_RING } from "../tg-ui";
import { ReplyIcon, CopyIcon, SelectIcon } from "./icons";
import { GIFT_RE, QUICK_REACTIONS, reactBurst } from "./emoji-art";
import type { SocialMessage } from "@/features/social/types";

// ── message context menu (MessageContextMenu parity) ──

export function MessageMenu({ x, y, m, mine, isPinned, onClose, onCopy, onCopyImage, onDownload, onEdit, onDelete, onReply, onPin, onForward, onSelectMode, onToggleReaction, onBigEffect, onSave }: {
  x: number;
  y: number;
  m: SocialMessage;
  mine: boolean;
  isPinned: boolean;
  onClose: () => void;
  onCopy: () => void;
  onCopyImage: () => void;
  onDownload: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onReply: () => void;
  onPin: () => void;
  onForward: () => void;
  onSelectMode: () => void;
  onToggleReaction: (emoji: string) => void;
  onBigEffect: (emoji: string) => void;
  onSave: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [customOpen, setCustomOpen] = useState(false);
  const [customQuery, setCustomQuery] = useState("");
  // Press-and-hold reaction: the emoji grows gradually while held; a full
  // hold fires the big effect on the message itself.
  const HOLD_MS = 650;
  const [holdEmoji, setHoldEmoji] = useState<string | null>(null);
  const [holdScale, setHoldScale] = useState(1);
  const holdRaf = useRef<number | null>(null);
  const holdFired = useRef(false);
  const holdHandled = useRef(false);
  const holdBtn = useRef<HTMLElement | null>(null);

  // Smart placement (useMenuPosition idea): flip around the anchor so the
  // whole block (preview + selector + menu) stays in the viewport with a
  // 16px comfort margin; pop animation radiates from the click point.
  const [pos, setPos] = useState<{ left: number; top: number; origin: string } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const M = 16;
    let left: number;
    if (x + w + M < vw) left = x + 3;
    else if (x - w > 0) left = x - w - 3;
    else left = M;
    left = Math.max(M, Math.min(left, vw - w - M));
    let top: number;
    if (y + h < vh) top = y;
    else top = y - h;
    top = Math.max(M, Math.min(top, vh - h - M));
    const ox = Math.max(0, Math.min(x - left, w));
    const oy = Math.max(0, Math.min(y - top, h));
    setPos({ left, top, origin: `${ox}px ${oy}px` });
  }, [x, y, customOpen, confirmDelete]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (holdRaf.current !== null) cancelAnimationFrame(holdRaf.current);
    };
  }, []);

  const chosen = new Set((m.reactions ?? []).filter((r) => r.chosen).map((r) => r.emoji));
  const editable = mine && !m.url && !GIFT_RE.exec(m.body) && m.status !== "sending";
  const isPhoto = !!m.url;

  const stopHoldVisual = () => {
    if (holdRaf.current !== null) {
      cancelAnimationFrame(holdRaf.current);
      holdRaf.current = null;
    }
    holdBtn.current?.style.setProperty("transform", "");
    holdBtn.current = null;
    setHoldEmoji(null);
    setHoldScale(1);
  };

  const react = (emoji: string, ev?: { clientX: number; clientY: number }) => {
    stopHoldVisual();
    setPreview(null);
    onToggleReaction(emoji);
    if (ev) reactBurst(emoji, ev.clientX, ev.clientY);
    onClose();
  };

  const fireBig = (emoji: string) => {
    holdFired.current = true;
    stopHoldVisual();
    setPreview(null);
    onToggleReaction(emoji);
    onBigEffect(emoji);
    onClose();
  };

  const startHold = (emoji: string, btn: HTMLElement) => {
    if (holdRaf.current !== null) cancelAnimationFrame(holdRaf.current);
    holdFired.current = false;
    holdHandled.current = false;
    holdBtn.current = btn;
    setHoldEmoji(emoji);
    setHoldScale(1);
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min((now - t0) / HOLD_MS, 1);
      const s = 1 + p * 1.3;
      setHoldScale(s);
      holdBtn.current?.style.setProperty("transform", `scale(${s})`);
      if (p >= 1) {
        holdRaf.current = null;
        fireBig(emoji);
        return;
      }
      holdRaf.current = requestAnimationFrame(tick);
    };
    holdRaf.current = requestAnimationFrame(tick);
  };

  const endHold = (emoji: string, ev?: { clientX: number; clientY: number }) => {
    if (holdHandled.current) return;
    holdHandled.current = true;
    if (holdFired.current) return;
    react(emoji, ev);
  };

  const cancelHold = () => {
    holdHandled.current = true;
    stopHoldVisual();
    setPreview(null);
  };

  const customEmojis = customQuery.trim()
    ? EMOJI_CATEGORIES.flatMap((c) => c.emojis).filter((e) => e.includes(customQuery.trim()))
    : null;

  return (
    <>
      <div className="fixed inset-0 z-[90]" onClick={onClose} onContextMenu={(e) => { e.preventDefault(); onClose(); }} />
      <div
        ref={ref}
        className="MessageContextMenu"
        style={pos
          ? { left: pos.left, top: pos.top, transformOrigin: pos.origin }
          : { left: x, top: y, visibility: "hidden" }}
        role="menu"
      >
        <div className="ReactionSelector">
          {(holdEmoji ?? preview) && (
            <div className="ReactionPreview" aria-hidden="true">
              <span style={{ transform: holdEmoji ? `scale(${holdScale})` : undefined }}>
                <EmojiImg emoji={(holdEmoji ?? preview)!} size="2.5rem" />
              </span>
            </div>
          )}
          {QUICK_REACTIONS.map((e, i) => (
            <button
              key={e}
              className={`react${chosen.has(e) ? " chosen" : ""}`}
              style={{ animationDelay: `${i * 55}ms` }}
              title={e}
              aria-label={`React with ${e}. Press and hold for the big effect.`}
              onClick={(ev) => {
                // Pointer path already handled selection on pointer-up;
                // click-only (keyboard) selects here.
                if (holdHandled.current) {
                  holdHandled.current = false;
                  return;
                }
                react(e, ev);
              }}
              onPointerEnter={() => {
                if (!holdEmoji) setPreview(e);
              }}
              onPointerLeave={() => {
                if (holdEmoji) cancelHold();
                else setPreview(null);
              }}
              onPointerDown={(ev) => startHold(e, ev.currentTarget)}
              onPointerUp={(ev) => endHold(e, ev)}
              onPointerCancel={cancelHold}
              onContextMenu={(e2) => e2.preventDefault()}
            >
              <EmojiImg emoji={e} />
            </button>
          ))}
          <button
            className="react react-more"
            style={{ animationDelay: `${QUICK_REACTIONS.length * 55}ms` }}
            title="More reactions"
            aria-label="More reactions"
            aria-expanded={customOpen}
            onClick={() => setCustomOpen((v) => !v)}
          >
            <Icon name="ChevronDown" size={18} />
          </button>
          <span className="tail-big" aria-hidden="true" />
          <span className="tail-small" aria-hidden="true" />
        </div>
        {customOpen && (
          <div className="ReactionCustom">
            <div className="search-box">
              <Icon name="Search" size={16} />
              <input
                value={customQuery}
                onChange={(e) => setCustomQuery(e.target.value)}
                placeholder="Search emoji"
                aria-label="Search emoji"
                style={NO_INPUT_RING}
              />
            </div>
            <div className="custom-grid">
              {(customEmojis ?? EMOJI_CATEGORIES.flatMap((c) => c.emojis).slice(0, 126)).map((e) => (
                <button key={e} onClick={(ev) => react(e, ev)} title={e}>
                  <EmojiImg emoji={e} size="1.25rem" />
                </button>
              ))}
            </div>
          </div>
        )}
        {!customOpen && (
          <div className="menu-items">
          <button className="MenuItem" onClick={onReply} role="menuitem">
            <ReplyIcon />
            Reply
          </button>
          {isPhoto && (
            <button className="MenuItem" onClick={onCopyImage} role="menuitem">
              <CopyIcon />
              Copy Image
            </button>
          )}
          {!isPhoto && m.body && (
            <button className="MenuItem" onClick={onCopy} role="menuitem">
              <CopyIcon />
              Copy Text
            </button>
          )}
          {editable && (
            <button className="MenuItem" onClick={onEdit} role="menuitem">
              <Icon name="Edit" size={18} />
              Edit
            </button>
          )}
          <button className="MenuItem" onClick={onPin} role="menuitem">
            <Icon name="MapPin" size={18} />
            {isPinned ? "Unpin" : "Pin"}
          </button>
          {isPhoto && (
            <button className="MenuItem" onClick={onDownload} role="menuitem">
              <Icon name="ArrowDown" size={18} />
              Download
            </button>
          )}
          <button className="MenuItem" onClick={onForward} role="menuitem">
            <Icon name="Share" size={18} />
            Forward
          </button>
          <button className="MenuItem" onClick={onSave} role="menuitem">
            <Icon name="Bookmark" size={18} />
            Save
          </button>
          <button className="MenuItem" onClick={onSelectMode} role="menuitem">
            <SelectIcon />
            Select
          </button>
          {mine && <div className="MenuSeparator" />}
          {mine && !confirmDelete && (
            <button className="MenuItem destructive" onClick={() => setConfirmDelete(true)} role="menuitem">
              <Icon name="Trash" size={18} />
              Delete
            </button>
          )}
          {mine && confirmDelete && (
            <div className="menu-details">
              <div className="mb-2 font-semibold" style={{ color: "var(--color-text)" }}>Delete this message?</div>
              <div className="flex gap-2">
                <button
                  className="flex-1 rounded-lg py-1.5 font-semibold text-white"
                  style={{ background: "#ff595a" }}
                  onClick={onDelete}
                >
                  Delete
                </button>
                <button
                  className="flex-1 rounded-lg py-1.5 font-semibold"
                  style={{ background: "var(--color-chat-hover)", color: "var(--color-text)" }}
                  onClick={() => setConfirmDelete(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    </>
  );
}
