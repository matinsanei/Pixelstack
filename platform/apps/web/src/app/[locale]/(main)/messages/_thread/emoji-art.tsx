/* Sticker/animated-emoji art: gift packs, big-emoji segmentation,
 * telemoji animations, reply excerpts, reaction bursts, GIF pack. */
"use client";
import { useEffect, useState } from "react";
import { LottieView } from "./icons";
import { renderWithEmoji } from "@/features/social/emoji-img";
import type { SocialMessage } from "@/features/social/types";

let stickerManifest: Array<{ slug: string; file: string }> | null = null;

export function GiftSticker({ slug }: { slug: string }) {
  const [file, setFile] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        if (!stickerManifest) {
          const r = await fetch("/mock/stickers/manifest.json");
          if (!r.ok) throw new Error("no manifest");
          stickerManifest = await r.json();
        }
        const hit = stickerManifest?.find((s) => s.slug === slug)?.file ?? null;
        if (alive) setFile(hit);
      } catch {
        if (alive) setFile(null);
      }
    })();
    return () => {
      alive = false;
    };
  }, [slug]);
  if (file === null) {
    return <span className="text-content">:gift:{slug}:</span>;
  }
  return <LottieView src={file} loop autoplay fallback={<span className="text-content">:gift:{slug}:</span>} />;
}

export const GIFT_RE = /^:gift:([\w-]+):$/;

// Big-emoji messages (telegram: 1 emoji = jumbo, 2-3 = large, no bubble).
// One shared Segmenter for the whole module: constructing an Intl.Segmenter is
// expensive and this runs for every message on every render. Cached results
// keep repeat renders (scrolling, re-parenting) allocation-free.
export const graphemeSegmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter("en", { granularity: "grapheme" })
    : null;
export const bigEmojiCache = new Map<string, string[]>();
export function bigEmojiSegs(text: string): string[] {
  if (text.length > 64) return [];
  const cached = bigEmojiCache.get(text);
  if (cached) return cached;
  const t = text.trim();
  if (!t || /[^\s\p{Extended_Pictographic}\u200D\uFE0F]/u.test(t)) return [];
  let segs: string[];
  try {
    segs = graphemeSegmenter
      ? [...graphemeSegmenter.segment(t)].map((s) => s.segment).filter((s) => s.trim())
      : [...t.replace(/\s/g, "")];
  } catch {
    segs = [...t.replace(/\s/g, "")];
  }
  const result =
    !segs.length || segs.length > 3 || !segs.every((s) => /\p{Extended_Pictographic}/u.test(s))
      ? []
      : segs;
  if (bigEmojiCache.size > 2000) bigEmojiCache.clear();
  bigEmojiCache.set(text, result);
  return result;
}
// Animated single emoji (telemoji Lottie set, Unicode-mapped): plays once,
// freezes on the last frame, click replays. Unmapped -> static Apple PNG.
let animManifest: Record<string, string | string[]> | null = null;
let animManifestPromise: Promise<Record<string, string | string[]>> | null = null;
export function loadAnimManifest(): Promise<Record<string, string | string[]>> {
  if (animManifest) return Promise.resolve(animManifest);
  if (!animManifestPromise) {
    animManifestPromise = fetch("/emoji/anim/manifest.json")
      .then((r) => (r.ok ? (r.json() as Promise<Record<string, string | string[]>>) : {}))
      .then((m) => {
        animManifest = m;
        return m;
      })
      .catch(() => {
        animManifest = {};
        return animManifest;
      });
  }
  return animManifestPromise;
}
// Deterministic dice seed: 32-bit FNV-1a — tiny, zero-dep, well-dispersed.
function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function AnimEmoji({ ch, seed }: { ch: string; seed?: string }) {
  const [file, setFile] = useState<string | null>(null);
  const [playKey, setPlayKey] = useState(0);
  useEffect(() => {
    let alive = true;
    void loadAnimManifest().then((m) => {
      if (!alive) return;
      const plain = ch.replace(/[\uFE0F]/g, "");
      const dice = m[`${ch}:dice`] ?? m[`${plain}:dice`];
      if (Array.isArray(dice) && dice.length) {
        // Dice: the face must be DETERMINISTIC per message or the two ends
        // (and every future reopen) show different rolls. The server does
        // not pick a value yet, so we hash the message id — same face for
        // sender/receiver, stable across reloads, still random per roll.
        // Falls back to the char when no message id is available.
        setFile((prev) => prev ?? dice[hashString(seed || ch) % dice.length]);
        return;
      }
      const v = m[ch] ?? m[plain];
      setFile(typeof v === "string" ? v : null);
    });
    return () => {
      alive = false;
    };
  }, [ch, seed]);
  if (file === null) return <>{renderWithEmoji(ch, `st-${ch}`, "1em")}</>;
  return (
    <span className="emoji-anim" title={ch} onClick={() => setPlayKey((k) => k + 1)}>
      <LottieView
        key={playKey}
        src={file}
        loop={false}
        autoplay
        className="h-full w-full"
        fallback={renderWithEmoji(ch, `fb-${ch}-${playKey}`, "1em")}
      />
    </span>
  );
}

// One-line reply excerpt (telegram quote preview).
export function replyExcerpt(m: SocialMessage): string {
  if (m.url) return "Photo";
  if (GIFT_RE.exec(m.body)) return "Sticker";
  // Strip inherited reply-quote blocks: quoting a reply must quote what the
  // LAST message said, not re-embed the whole ancestor chain — nested quotes
  // snowballed (every new reply flattened its parents' quote into itself,
  // compounding the bubble until it overflowed the viewport).
  const own = m.body.replace(/^(?:[>][^\n]*\n?)+/, "").trim();
  const one = (own || m.body).replace(/\s+/g, " ").trim();
  if (!own) return "Message";
  if (!one) return "Message";
  return one.length > 120 ? `${one.slice(0, 120)}…` : one;
}

// Quick reactions row (telegram shows the chat's top set; fixed core set here).
export const QUICK_REACTIONS = ["❤️", "👍", "🔥", "🎉", "😁", "😮", "😢"];

// Floating reaction burst (ReactionButton pop): a sent reaction plays a
// one-shot WAAPI pop on the pill plus an emoji that rises and fades.
export function reactBurst(emoji: string, x: number, y: number) {
  try {
    const el = document.createElement("span");
    el.className = "react-burst";
    el.textContent = emoji;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.appendChild(el);
    window.setTimeout(() => el.remove(), 500);
  } catch {
    /* ignore */
  }
}
// Animated GIF pack (user-supplied iPhone-style pack): sent as photo messages.
export const ANIMATED_GIFS: Array<{ file: string; emoji: string; label: string }> = [
  { file: "44214-laugh.gif", emoji: "😂", label: "Laugh" },
  { file: "85136-sob.gif", emoji: "😭", label: "Sob" },
  { file: "29364-hearteyes.gif", emoji: "😍", label: "Heart eyes" },
  { file: "61731-inlove.gif", emoji: "🥰", label: "In love" },
  { file: "25729-wink.gif", emoji: "😉", label: "Wink" },
  { file: "98717-kiss.gif", emoji: "😘", label: "Kiss" },
  { file: "98791-scream.gif", emoji: "😱", label: "Scream" },
  { file: "28021-nerd.gif", emoji: "🤓", label: "Nerd" },
  { file: "46858-think.gif", emoji: "🤔", label: "Think" },
  { file: "11438-smirk.gif", emoji: "😏", label: "Smirk" },
  { file: "1352-yum.gif", emoji: "😋", label: "Yum" },
  { file: "13961-party.gif", emoji: "🥳", label: "Party" },
  { file: "83447-sleep.gif", emoji: "😴", label: "Sleep" },
  { file: "17320-yawn.gif", emoji: "🥱", label: "Yawn" },
  { file: "95835-money.gif", emoji: "🤑", label: "Money" },
  { file: "96566-starstruck.gif", emoji: "🤩", label: "Starstruck" },
  { file: "69855-mindblown.gif", emoji: "🤯", label: "Mind blown" },
  { file: "20543-gasp.gif", emoji: "😲", label: "Gasp" },
  { file: "49113-anxious.gif", emoji: "😰", label: "Anxious" },
  { file: "67648-nervous.gif", emoji: "😬", label: "Nervous" },
  { file: "68034-sad.gif", emoji: "😞", label: "Sad" },
  { file: "25754-swear.gif", emoji: "🤬", label: "Swear" },
  { file: "53155-vomit.gif", emoji: "🤮", label: "Vomit" },
  { file: "30949-hot.gif", emoji: "🥵", label: "Hot" },
  { file: "81026-silent.gif", emoji: "🤫", label: "Silent" },
  { file: "78235-liar.gif", emoji: "🤥", label: "Liar" },
  { file: "6153-freaky-2.gif", emoji: "🤪", label: "Freaky" },
  { file: "60341-skull.gif", emoji: "💀", label: "Skull" },
  { file: "7091-shy.gif", emoji: "☺️", label: "Shy" },
];
