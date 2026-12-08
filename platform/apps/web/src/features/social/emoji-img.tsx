"use client";

/**
 * Emoji images (Telegram parity): Telegram does NOT use the system emoji
 * font in messages — it renders its own Apple-style pack as inline images
 * (`img-apple-64/<unified>.png` from the `emoji-data-ios` npm package,
 * copied into /public/emoji/apple-64). Same mapping rule as telegram-tt
 * `nativeToUnifiedExtended`: lowercase hex padded to 4, VS16 stripped.
 * Falls back to the font glyph when a file is missing.
 */

import React, { useState } from "react";

export function emojiFile(emoji: string): string | null {
  const cps: string[] = [];
  // Iterate by code point (for..of handles surrogate pairs).
  for (const ch of emoji) {
    const cp = ch.codePointAt(0)!;
    if (cp === 0xfe0f) continue; // strip VS16, like nativeToUnifiedExtended
    cps.push(cp.toString(16).padStart(4, "0"));
  }
  if (!cps.length) return null;
  return `/emoji/apple-64/${cps.join("-")}.png`;
}

export function EmojiImg({ emoji, size = "1.25em" }: { emoji: string; size?: string }) {
  const [missing, setMissing] = useState(false);
  const src = emojiFile(emoji);
  if (!src || missing) return <>{emoji}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src={src}
      alt={emoji}
      draggable={false}
      loading="lazy"
      onError={() => setMissing(true)}
      className="emoji-img"
      style={{ width: size, height: size }}
    />
  );
}

// Split a run of text so emoji become image elements (Telegram renders every
// message emoji as an image, including inside bold/italic/quotes).
const EMOJI_RUN =
  /\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F|\p{Emoji_Modifier})?)*|\p{Regional_Indicator}{2}|[0-9#*]\uFE0F?\u20E3/gu;

export function renderWithEmoji(text: string, keyPrefix: string | number, size?: string): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let last = 0;
  let k = 0;
  EMOJI_RUN.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = EMOJI_RUN.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    out.push(<EmojiImg key={`${keyPrefix}-e${k++}`} emoji={m[0]} size={size} />);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
