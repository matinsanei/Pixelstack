"use client";

/**
 * chat-media — rich message kinds for chat (group + channel + DMs).
 *
 * Encoded messages reuse the SAME wire pair (url + durationMs + body marker)
 * the photo flow already has, so nothing but REST endpoints is needed:
 *
 *  Poll         body  ":poll:{question}|{opt0}|{opt1}…"  votes = reaction tokens "q{i}"
 *   Checklist    body  ":check:{title?}|{item0}|{item1}…" done = tokens "k{i}"
 *   Date/event   body  ":date:{iso}|{title}"
 *   Article      body  ":article:{url}|{title}|{desc?}"
 *   Music/song   body  ":audio:{title?}|{performer?}" + url + durationMs
 *   Voice note   body  "w|{barchars}|{caption?}" + url + durationMs
 *
 * Votes and checklist state ride the EXISTING reactions endpoints (emoji
 * gate accepts any 1-32 char token), so fan-out, caching and the
 * viewer-relative `chosen` summaries work for free in groups/channels
 * AND private chats.
 */
import React from "react";
import Icon from "@/shared/ui/AppIcon";
import clsx from "clsx";
import { MessageBody } from "./message-body";
import type { SocialMessage } from "./types";

/* ── body encoders (composer side) ─────────────────────────────────── */

export function encodePollBody(question: string, options: string[]): string {
  return `:poll:${question.replace(/\|/g, "/")}|${options.map((o) => o.replace(/\|/g, "/")).join("|")}`;
}

export function encodeChecklistBody(title: string, items: Array<{ text: string; done?: boolean }>): string {
  return `:check:${title.replace(/\|/g, "/")}|${items.map((i) => `${i.done ? "*" : ""}${i.text.replace(/\|/g, "/")}`).join("|")}`;
}

export function encodeDateBody(iso: string, title: string): string {
  return `:date:${iso}|${title.replace(/\|/g, "/")}`;
}

export function encodeArticleBody(url: string, title: string, desc: string): string {
  return `:article:${url}|${title.replace(/\|/g, "/")}|${desc.replace(/\|/g, "/")}`;
}

export function encodeAudioBody(title: string, performer: string): string {
  return `:audio:${title.replace(/\|/g, "/")}|${performer.replace(/\|/g, "/")}`;
}

/** Long-text overflow → .txt (kind=file). name rides the message body. */
export function encodeFileBody(name: string): string {
  return `:file:${name.replace(/\|/g, "/").slice(0, 120)}|`;
}

/* ── body decoders ─────────────────────────────────────────────────── */

export type SpecialBody =
  | { kind: "poll"; question: string; options: string[] }
  | { kind: "file"; name: string }
  | { kind: "checklist"; title: string; items: Array<{ text: string; done: boolean }> }
  | { kind: "date"; iso: string; title: string }
  | { kind: "article"; url: string; title: string; desc: string }
  | { kind: "audio"; title: string; performer: string };

export function parseSpecialBody(body: string): SpecialBody | null {
  if (!body) return null;
  if (body.startsWith(":poll:")) {
    const parts = body.slice(6).split("|");
    return { kind: "poll", question: parts[0] ?? "", options: parts.slice(1).filter((o) => o.trim()) };
  }
  if (body.startsWith(":check:")) {
    const parts = body.slice(7).split("|");
    const [title, ...items] = parts;
    return {
      kind: "checklist",
      title: title ?? "",
      items: (items ?? [])
        .map((i) => ({ done: i.startsWith("*"), text: i.replace(/^\*/, "") }))
        .filter((i) => i.text.trim()),
    };
  }
  if (body.startsWith(":date:")) {
    const parts = body.slice(6).split("|");
    return { kind: "date", iso: parts[0] ?? "", title: parts[1] || "" };
  }
  if (body.startsWith(":article:")) {
    const parts = body.slice(9).split("|");
    return { kind: "article", url: parts[0] ?? "", title: parts[1] || "Article", desc: parts[2] || "" };
  }
  if (body.startsWith(":audio:")) {
    const parts = body.slice(7).split("\n")[0]?.split("|") ?? [];
    return { kind: "audio", title: parts[0] || "Audio", performer: parts[1] || "" };
  }
  if (body.startsWith(":file:")) {
    const parts = body.slice(6).split("\n")[0]?.split("|") ?? [];
    return { kind: "file", name: parts[0] || "file.txt" };
  }
  return null;
}

/** Distinct reaction tokens carry poll votes / checklist done-state — the
 * reactions pill row must NOT render them like normal stickers. */
export function isMetaReactionToken(emoji: string): boolean {
  return /^(q|k)\d{1,2}$/.test(emoji);
}

/* ── shared player (voice + audio) ─────────────────────────────────── */

function fmtTime(s: number) {
  if (!Number.isFinite(s)) return "0:00";
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
}

const BAR_COLORS = {
  base: "bg-tg-text/30",
  filled: "bg-tg-accent",
};

/** VoiceBubble / playable audio. Waveform bars render from the recorded
 * peaks encoded in the body (`w|<chars>`), falling back to a
 * duration-seeded pattern. Progress fill + click-to-seek like Telegram. */
/** VoiceBubble / playable audio. Waveform bars render from the recorded
 * peaks encoded in the body (`w|<chars>`), falling back to a
 * duration-seeded pattern. Progress fill + click-to-seek like Telegram.
 * The bubble chrome (.message-content has-solid-background) IS the card —
 * this module paints NO background of its own, otherwise you get the
 * double-card look (user report). Colors come from the chrome tokens so
 * the time label stays readable in both themes. */
export function VoiceBubble({ m, mine }: { m: SocialMessage; mine: boolean }) {
  const bars = React.useMemo(() => parseWaveBars(m.body) ?? pseudoBars(m.id), [m.body, m.id]);
  const [pos, setPos] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);
  const dur = (m.durationMs ?? 0) / 1000;
  const caption = waveCaption(m.body);

  const toggle = () => {
    if (!audioRef.current) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      void audioRef.current.play().catch(() => undefined);
      setPlaying(true);
    }
  };

  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    if (audioRef.current && dur > 0) {
      audioRef.current.currentTime = pct * dur;
      setPos(pct);
    }
  };

  return (
    <div className={clsx("w-[min(15rem,64vw)] max-w-full min-w-0", mine && "text-white")}>
      <div className="flex items-center gap-2.5">
        <audio
          ref={audioRef}
          src={m.url}
          preload="metadata"
          onTimeUpdate={(e) => setPos((e.target as HTMLAudioElement).currentTime / (dur || 1))}
          onEnded={() => { setPlaying(false); setPos(0); }}
        />
        <button
          onClick={toggle}
          aria-label={playing ? "Pause" : "Play"}
          className={clsx(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform active:scale-90",
            mine ? "bg-white/25" : "bg-tg-text/10",
          )}
        >
          {playing ? <Icon name="Pause" size={18} /> : <Icon name="Play" size={18} />}
        </button>
        <div
          className="flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-[2px] overflow-hidden"
          onClick={seek}
          role="slider"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos * 100)}
          aria-label="Playback position"
        >
          {bars.map((b, i) => {
            const filled = i / bars.length <= pos;
            return (
              <span
                key={i}
                className={clsx(
                  "shrink-0 rounded-full transition-[background-color] duration-150",
                  filled
                    ? mine ? "bg-white" : BAR_COLORS.filled
                    : mine ? "bg-white/40" : BAR_COLORS.base,
                )}
                style={{ height: `${Math.max(2, Math.round(b * 28))}px`, width: 3 }}
              />
            );
          })}
        </div>
        <span className={clsx("shrink-0 text-xs tabular-nums", mine ? "opacity-90" : "text-tg-sub")}>
          {fmtTime(Math.max((playing ? dur : pos * dur), dur || pos * dur))}
        </span>
      </div>
      {caption && <div className="mt-1 px-1 pb-0.5 text-sm"><MessageBody text={caption} /></div>}
    </div>
  );
}

/** Audio/song card (title + performer + player bar). */
export function AudioCard({ m, mine }: { m: SocialMessage; mine: boolean }) {
  const sp = parseSpecialBody(m.body);
  const title = sp?.kind === "audio" ? sp.title : "Audio";
  const performer = sp?.kind === "audio" ? sp.performer : "";
  const dur = (m.durationMs ?? 0) / 1000;
  const [pos, setPos] = React.useState(0);
  const [playing, setPlaying] = React.useState(false);
  const audioRef = React.useRef<HTMLAudioElement | null>(null);

  return (
    <div className={clsx("w-64 rounded-2xl border border-tg-border bg-tg-hover p-2 font-sans", mine && "bg-[#ff6600]/15")}>
      <div className="mb-1.5 flex items-center gap-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tg-active">
          <Icon name="Music" size={18} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-tg-text">{title}</span>
          {performer && <span className="block truncate text-xs text-tg-sub">{performer}</span>}
        </span>
      </div>
      <div className="flex items-center gap-2 px-0.5">
        <audio
          ref={audioRef}
          src={m.url}
          preload="metadata"
          onTimeUpdate={(e) => setPos((e.target as HTMLAudioElement).currentTime / (dur || 1))}
          onEnded={() => { setPlaying(false); setPos(0); }}
        />
        <button
          onClick={() => {
            if (!audioRef.current) return;
            if (playing) { audioRef.current.pause(); setPlaying(false); }
            else { void audioRef.current.play().catch(() => undefined); setPlaying(true); }
          }}
          aria-label={playing ? "Pause" : "Play"}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black transition-transform active:scale-90"
        >
          <Icon name={playing ? "Pause" : "Play"} size={14} />
        </button>
        <div
          className="h-1.5 flex-1 cursor-pointer overflow-hidden rounded-full bg-tg-active"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const pct = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
            if (audioRef.current && dur > 0) audioRef.current.currentTime = pct * dur;
            setPos(pct);
          }}
          role="slider"
          aria-label="Seek"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos * 100)}
        >
          <div className="h-full rounded-full bg-[#ff6600] transition-[width] duration-150" style={{ width: `${pos * 100}%` }} />
        </div>
        <span className="text-xs tabular-nums text-tg-sub">{fmtTime(dur)}</span>
      </div>
    </div>
  );
}

/* ── document attachment card (.txt overflow etc.) ─────────────────── */

export function FileCard({ m, mine }: { m: SocialMessage; mine: boolean }) {
  const sp = parseSpecialBody(m.body);
  const name = sp?.kind === "file" ? sp.name : "file.txt";
  const ext = name.includes(".") ? (name.split(".").pop() ?? "").toUpperCase().slice(0, 4) : "TXT";
  return (
    <a
      href={m.url}
      target="_blank"
      rel="noreferrer nofollow"
      dir="ltr"
      className={clsx(
        "flex w-64 items-center gap-2.5 rounded-2xl border border-tg-border bg-tg-hover p-2.5 no-underline",
        mine && "bg-[#ff6600]/15",
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tg-active text-[10px] font-bold text-tg-text">
        {ext}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-tg-text">{name}</span>
        <span className="block text-xs text-tg-sub underline underline-offset-2">Open file</span>
      </span>
      <Icon name="FileText" size={18} />
    </a>
  );
}

/* ── poll with live votes (votes persist via reactions tokens q{i}) ── */

export function PollBubble({ m, onVote }: {
  m: SocialMessage;
  onVote?: (optionIndex: number) => void;
}) {
  const sp = parseSpecialBody(m.body);
  const options = sp?.kind === "poll" ? sp.options : [];
  const question = sp?.kind === "poll" ? sp.question : "";
  // Restrict to THIS poll's tokens — reactions contain both my state
  // (`chosen`) and everyone's counts.
  const counts: number[] = options.map((_, i) => {
    const row = m.reactions?.find((r) => r.emoji === `q${i}`);
    return row?.count ?? 0;
  });
  const myIndex = options.findIndex((_, i) => m.reactions?.find((r) => r.emoji === `q${i}`)?.chosen);
  const total = counts.reduce((a, b) => a + b, 0);
  const sortedCopy = [...counts].sort((a, b) => b - a);

  return (
    <div className="min-w-[16rem] max-w-[17rem] rounded-2xl border border-tg-border bg-tg-bg p-3">
      <div className="mb-0.5 flex items-center gap-1.5 text-xs text-tg-sub">
        <Icon name="BarChart3" size={14} />
        <span>Poll</span>
      </div>
      <p className="mb-2 text-sm font-medium leading-snug text-tg-text" dir="auto">{question}</p>
      <div className="flex flex-col gap-1.5">
        {options.map((o, i) => {
          const pct = total > 0 ? Math.round((counts[i]! / total) * 100) : 0;
          const fill = total > 0 ? pct : 0;
          const isMine = myIndex === i;
          const isTop = total > 0 && sortedCopy[0] === counts[i] && counts[i] > 0;
          return (
            <button
              key={i}
              onClick={() => onVote?.(i)}
              className={clsx(
                "group relative overflow-hidden rounded-lg border px-2.5 py-1.5 text-left transition-colors",
                isMine ? "border-[#ff6600]" : "border-tg-border",
              )}
            >
              <span
                aria-hidden="true"
                className={clsx(
                  "absolute inset-y-0 left-0 transition-[width] duration-300 ease-out",
                  isTop ? "bg-[#ff6600]/25" : "bg-tg-hover/70",
                )}
                style={{ width: `${fill}%` }}
              />
              <span className="relative flex items-center gap-2">
                <span
                  className={clsx(
                    "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2",
                    isMine ? "border-[#ff6600]" : "border-tg-sub",
                  )}
                >
                  {isMine && <span className="h-2 w-2 rounded-full bg-[#ff6600]" />}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-tg-text" dir="auto">{o}</span>
                {total > 0 && (
                  <span className={clsx("shrink-0 text-xs tabular-nums", isMine ? "font-bold text-[#ff6600]" : "text-tg-sub")}>
                    {pct}%
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-tg-sub">
        {total === 0 ? "No votes yet" : `${total} vote${total === 1 ? "" : "s"}`}
        {myIndex >= 0 && " · you voted"}
      </p>
    </div>
  );
}

/* ── checklist (per-user done state via tokens k{i}) ──────────────── */

export function ChecklistBubble({ m, onToggleItem }: {
  m: SocialMessage;
  onToggleItem?: (itemIndex: number) => void;
}) {
  const sp = parseSpecialBody(m.body);
  const items = sp?.kind === "checklist" ? sp.items : [];
  const title = sp?.kind === "checklist" ? sp.title : "";
  // My done-state: viewer-relative `chosen`; k{i} rows.
  const doneCount = items.reduce((n, _, i) => {
    const row = m.reactions?.find((r) => r.emoji === `k${i}`);
    return n + (row?.count ?? 0);
  }, 0);
  const allDone = items.length > 0 && items.every((_, i) => m.reactions?.find((r) => r.emoji === `k${i}`)?.chosen);

  return (
    <div className="min-w-[16rem] max-w-[17rem] rounded-2xl border border-tg-border bg-tg-bg p-3">
      <div className="mb-0.5 flex items-center gap-1.5 text-xs text-tg-sub">
        <Icon name="ListChecks" size={14} />
        <span>Checklist</span>
      </div>
      {title && <p className="mb-1.5 text-sm font-medium leading-snug text-tg-text" dir="auto">{title}</p>}
      <div className="flex flex-col gap-1">
        {items.map((it, i) => {
          const doneRow = m.reactions?.find((r) => r.emoji === `k${i}`);
          const done = !!doneRow?.chosen;
          return (
            <button
              key={i}
              onClick={() => onToggleItem?.(i)}
              className="flex items-start gap-2 text-left"
            >
              <span
                className={clsx(
                  "mt-0.5 flex h-4.5 w-4.5 h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                  done ? "border-[#ff6600] bg-[#ff6600]" : "border-tg-sub",
                )}
              >
                {done && <Icon name="Check" size={10} className="text-white" />}
              </span>
              <span
                className={clsx(
                  "min-w-0 flex-1 text-sm leading-snug text-tg-text",
                  done && "text-tg-sub line-through",
                )}
                dir="auto"
              >
                {it.text}
              </span>
              {(doneRow?.count ?? 0) > 0 && (
                <span className="shrink-0 text-xs tabular-nums text-tg-sub">{doneRow!.count}</span>
              )}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-tg-sub">
        {items.length === 0 ? "Empty list" : `${doneCount}/${items.length} done${allDone ? " — complete" : ""}`}
      </p>
    </div>
  );
}

/* ── event/date chip ──────────────────────────────────────────────── */

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function relDayLabel(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const now = new Date();
  const d = new Date(t);
  const a = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const b = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((b - a) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff > 1) return `in ${diff} days`;
  return `${-diff} days ago`;
}

export function DateCard({ m }: { m: SocialMessage }) {
  const sp = parseSpecialBody(m.body);
  const iso = sp?.kind === "date" ? sp.iso : "";
  const title = sp?.kind === "date" ? sp.title : "";
  const d = new Date(iso);
  const valid = !Number.isNaN(d.getTime());

  return (
    <div className="inline-flex items-center gap-3 rounded-2xl border border-tg-border bg-tg-bg px-4 py-3">
      <span className="flex h-14 w-14 flex-col items-center justify-center rounded-xl bg-[#ff6600]/10 text-[#ff6600]">
        <span className="text-lg font-extrabold leading-none">{valid ? d.getDate() : "--"}</span>
        <span className="text-[10px] font-semibold uppercase tracking-wide">{valid ? MONTHS[d.getMonth()]!.slice(0, 3) : ""}</span>
      </span>
      <span className="min-w-0">
        {title && <span className="block text-sm font-semibold text-tg-text" dir="auto">{title}</span>}
        <span className="block text-xs text-tg-sub">{valid ? `${WEEKDAYS[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}` : "Invalid date"}</span>
        <span className="block text-xs font-medium text-[#ff6600]">{valid ? relDayLabel(iso) : ""}</span>
      </span>
    </div>
  );
}

/* ── article (web-page card, Telegram link-preview parity) ────────── */

function hostOf(url: string) {
  try {
    return new URL(url).host.replace(/^www\./, "");
  } catch {
    return "link";
  }
}

function safeArticleUrl(raw: string): string {
  if (!raw) return "#";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : "#";
  } catch {
    return "#";
  }
}

export function ArticleCard({ m }: { m: SocialMessage }) {
  const sp = parseSpecialBody(m.body);
  const rawUrl = sp?.kind === "article" ? sp.url : "";
  const url = safeArticleUrl(rawUrl);
  const title = sp?.kind === "article" ? sp.title || hostOf(rawUrl) : "";
  const desc = sp?.kind === "article" ? sp.desc : "";
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer nofollow"
      dir="auto"
      className="block w-64 rounded-2xl border border-tg-border bg-tg-bg p-3 transition-colors hover:bg-tg-hover/40"
      onClick={(e) => e.stopPropagation()}
    >
      <span className="mb-1 flex items-center gap-1.5 text-xs font-medium text-tg-sub">
        <Icon name="Newspaper" size={13} />
        {hostOf(url)}
      </span>
      <span className="line-clamp-2 block text-sm font-semibold leading-snug text-tg-text">{title}</span>
      {desc && <span className="mt-0.5 line-clamp-2 block text-xs leading-snug text-tg-sub">{desc}</span>}
      <span className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-[#ff6600]">
        Read <Icon name="ArrowRight" size={12} />
      </span>
    </a>
  );
}

/* ── voice waveform body helpers ──────────────────────────────────── */

/** Bars pack into printable chars (33..96 = 64 levels) after "w|". */
export function encodeWaveBars(bars: number[]): string {
  const chars = bars
    .slice(0, 63)
    .map((v) => String.fromCharCode(33 + Math.max(0, Math.min(63, Math.round(v * 63)))));
  return `w|${chars.join("")}`;
}

function parseWaveBars(body: string): number[] | null {
  if (!body.startsWith("w|")) return null;
  const end = body.indexOf("|", 2);
  const raw = end === -1 ? body.slice(2) : body.slice(2, end);
  if (!raw) return null;
  const bars = Array.from(raw).map((c) => {
    const v = c.charCodeAt(0) - 33;
    return Math.max(0.06, Math.min(1, v / 63));
  });
  return bars.length >= 8 ? bars : null;
}

function waveCaption(body: string): string {
  if (!body.startsWith("w|")) return body || "";
  const end = body.indexOf("|", 2);
  return end === -1 ? "" : body.slice(end + 1).trim();
}

/** Deterministic fallback when recording peaks are missing. */
function pseudoBars(seed: string): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const bars: number[] = [];
  for (let i = 0; i < 30; i++) {
    h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
    // Speech envelope: rests + bursts, shaped like a real voice note.
    const burst = Math.sin(i * 0.9 + (h % 7)) * 0.3;
    bars.push(Math.max(0.08, Math.min(1, 0.5 + burst + ((h % 100) / 400))));
  }
  return bars;
}

/** Normal emoji vote tokens never render in the pill row (checked by
 * message-list) — this is only a hint that a row IS interactive. */
export function interactiveMeta(m: SocialMessage): "poll" | "checklist" | null {
  const sp = parseSpecialBody(m.body);
  if (sp?.kind === "poll") return "poll";
  if (sp?.kind === "checklist") return "checklist";
  return null;
}
