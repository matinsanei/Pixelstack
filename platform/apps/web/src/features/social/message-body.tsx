"use client";

/**
 * MessageBody — renders tokenized entities as React elements
 * (XSS-safe by construction, never dangerouslySetInnerHTML).
 *
 * Reply quotes (`> Name` / `> excerpt`, built by the composer) render
 * Telegram-style: colored sender name + excerpt under one accent bar,
 * clickable to jump to the original message when a handler is given.
 */
import React from "react";
import { Link } from "@/i18n/navigation";
import { tokenize } from "./entities";
import { SpoilerFx } from "./spoiler-fx";
import { renderWithEmoji } from "./emoji-img";
import Icon from "@/shared/ui/AppIcon";

// Peer name color — enterprise mono accent (hub orange, not rainbow).
const PEER_COLOR = "#ff6600";

export function peerColor(_name: string): string {
  return PEER_COLOR;
}

const Inline = React.memo(function Inline({ value, baseKey, containerId }: { value: string; baseKey: string; containerId?: string }) {
  const tokens = React.useMemo(() => tokenize(value), [value]);
  let k = 0;
  return (
    <>
      {tokens.map((t) => {
        const k2 = `${baseKey}-${k++}`;
        switch (t.kind) {
          case "text":
            return <React.Fragment key={k2}>{renderWithEmoji(t.value, k2)}</React.Fragment>;
          case "url":
            return (
              <a
                key={k2}
                href={t.href}
                target="_blank"
                rel="noreferrer nofollow"
                className="underline underline-offset-2"
                onClick={(e) => e.stopPropagation()}
              >
                {t.value}
              </a>
            );
          case "link":
            return (
              <a
                key={k2}
                dir="auto"
                href={t.href}
                target="_blank"
                rel="noreferrer nofollow"
                className="font-semibold text-tg-accent underline underline-offset-2 hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                {t.value}
              </a>
            );
          case "mention":
            return (
              <Link
                key={k2}
                href={`/u/${t.username}`}
                className="font-semibold underline-offset-2 hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                {t.value}
              </Link>
            );
          case "hashtag":
            return (
              <Link
                key={k2}
                href={`/explore?q=${encodeURIComponent(`#${t.tag}`)}`}
                className="font-semibold underline-offset-2 hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                {t.value}
              </Link>
            );
          case "bold":
            return <strong key={k2}>{renderWithEmoji(t.value, k2)}</strong>;
          case "italic":
            return <em key={k2}>{renderWithEmoji(t.value, k2)}</em>;
          case "strike":
            return <s key={k2}>{renderWithEmoji(t.value, k2)}</s>;
          case "spoiler":
            return <SpoilerFx key={k2} containerId={containerId}>{renderWithEmoji(t.value, k2)}</SpoilerFx>;
          case "code":
            return (
              <code
                key={k2}
                dir="ltr"
                className="rounded bg-black/10 px-1 py-0.5 font-mono text-[0.92em] dark:bg-white/15"
              >
                {t.value}
              </code>
            );
          case "pre":
            return (
              <pre
                key={k2}
                dir="ltr"
                className="mt-1 overflow-x-auto rounded-lg bg-black/10 p-2 font-mono text-[0.92em] dark:bg-white/10"
              >
                {t.value}
              </pre>
            );
        }
      })}
    </>
  );
});

export const MessageBody = React.memo(function MessageBody({ text, messageId, onReplyJump }: {
  text: string;
  messageId?: string;
  onReplyJump?: (excerpt: string, messageId: string) => void;
}) {
  // GitHub-flavoured-lite block parser — ALL output is React nodes (no
  // dangerouslySetInnerHTML anywhere), so nothing here can inject HTML.
  // Block order: fence ``` (factored out FIRST so its content can never be
  // mistaken for lists/headings) · reply-quote "> " · table | a | b | ·
  // heading #/##/### · task list · unordered list · ordered list · hr · para.
  const blocks = React.useMemo(() => {
    type Block =
      | { kind: "para"; text: string }
      | { kind: "fence"; value: string; lang?: string }
      | { kind: "quote"; lines: string[] }
      | { kind: "heading"; level: 1 | 2 | 3; text: string }
      | { kind: "ul"; items: Array<{ text: string; done: boolean | null }> }
      | { kind: "ol"; start: number; items: string[] }
      | { kind: "hr" }
      | { kind: "table"; head: string[]; rows: string[][] };

    const out: Block[] = [];

    // ── pass 1: factor out fenced code (odd segments) verbatim ──
    const segments = text.split("```");
    const openSegs: string[] = [];
    segments.forEach((seg, idx) => {
      if (idx % 2 === 1) {
        let value = seg.replace(/^\n|\n$/g, "");
        let lang: string | undefined;
        const nl = value.indexOf("\n");
        if (nl > 0 && nl <= 16 && /^[A-Za-z0-9+#._-]+$/.test(value.slice(0, nl))) {
          lang = value.slice(0, nl);
          value = value.slice(nl + 1);
        }
        out.push({ kind: "fence", value, lang });
      } else {
        openSegs.push(seg);
      }
    });

    // ── pass 2: line-block parse each open segment ──
    const looksLikeRow = (l: string) => /^\s*\|.+\|\s*$/.test(l) || (/^\s*\|.+/u.test(l) && l.includes("|"));
    const looksLikeDivider = (l: string) =>
      /^\s*\|?[\s:|-]*-{1,}[\s:|-]*(\|[\s:|-]*-{1,}[\s:|-]*)*\|?\s*$/.test(l) && l.includes("-");
    const hr = (l: string) => /^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(l);
    const headingOf = (l: string): { level: 1 | 2 | 3 | null; text: string } | null => {
      const m = l.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
      if (!m) return null;
      const n = m[1]!.length;
      return { level: (n > 3 ? null : (n as 1 | 2 | 3)), text: m[2]! };
    };
    const taskOf = (l: string): { text: string; done: boolean } | null => {
      const m = l.match(/^\s{0,4}[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (!m) return null;
      return { done: m[1]!.toLowerCase() === "x", text: m[2]! };
    };
    const ulOf = (l: string): string | null => {
      const m = l.match(/^\s{0,4}[-*]\s+(.*)$/);
      return m && !/^\[/.test(m[1]!) ? m[1]! : null;
    };
    const olOf = (l: string): { n: number; text: string } | null => {
      const m = l.match(/^\s{0,4}(\d{1,3})[.)]\s+(.*)$/);
      return m ? { n: Number(m[1]!), text: m[2]! } : null;
    };
    const cells = (l: string) =>
      l
        .trim()
        .replace(/^\|/, "")
        .replace(/\|$/, "")
        .split("|")
        .map((c) => c.trim());

    openSegs.forEach((seg) => {
      const lines = seg.split("\n");
      let i = 0;
      while (i < lines.length) {
        const line = lines[i]!;
        if (line.startsWith("> ")) {
          const q: string[] = [];
          while (i < lines.length && lines[i]!.startsWith("> ")) q.push(lines[i++]!.slice(2));
          out.push({ kind: "quote", lines: q });
          continue;
        }
        if (looksLikeRow(line) && i + 1 < lines.length && looksLikeDivider(lines[i + 1]!)) {
          const head = cells(line);
          i += 2;
          const rows: string[][] = [];
          while (i < lines.length && looksLikeRow(lines[i]!)) rows.push(cells(lines[i++]!));
          out.push({ kind: "table", head, rows });
          continue;
        }
        if (hr(line)) {
          out.push({ kind: "hr" });
          i += 1;
          continue;
        }
        const head = headingOf(line);
        if (head?.level) {
          out.push({ kind: "heading", level: head.level, text: head.text });
          i += 1;
          continue;
        }
        // Task list — GitHub checkbox rows (static display, chat parity).
        const task = taskOf(line);
        if (task) {
          const items: Array<{ text: string; done: boolean | null }> = [{ text: task.text, done: task.done }];
          i += 1;
          while (i < lines.length) {
            const t2 = taskOf(lines[i]!);
            const u2 = ulOf(lines[i]!);
            if (!t2 && !u2) break;
            items.push(t2 ? { text: t2.text, done: t2.done } : { text: u2!, done: null });
            i += 1;
          }
          out.push({ kind: "ul", items });
          continue;
        }
        const ul = ulOf(line);
        if (ul && !(looksLikeRow(line))) {
          const items: Array<{ text: string; done: boolean | null }> = [{ text: ul, done: null }];
          i += 1;
          while (i < lines.length && !(lines[i]!.startsWith("> ") || hr(lines[i]!))) {
            const t = taskOf(lines[i]!) ?? ulOf(lines[i]!);
            if (!t) break;
            items.push(typeof t === "string" ? { text: t, done: null } : { text: t.text, done: t.done });
            i += 1;
          }
          out.push({ kind: "ul", items });
          continue;
        }
        const olStart = olOf(line);
        if (olStart) {
          const items: string[] = [olStart.text];
          i += 1;
          while (i < lines.length && !(lines[i]!.startsWith("> ") || hr(lines[i]!))) {
            const t = olOf(lines[i]!) ?? ulOf(lines[i]!);
            if (!t) break;
            items.push(typeof t === "string" ? t : t.text);
            i += 1;
          }
          out.push({ kind: "ol", start: olStart.n, items });
          continue;
        }
        // Paragraph: runs until a structural trigger.
        const t: string[] = [];
        while (i < lines.length) {
          const l2 = lines[i]!;
          if (
            l2.startsWith("> ") ||
            hr(l2) ||
            (headingOf(l2)?.level) ||
            taskOf(l2) ||
            ulOf(l2) ||
            olOf(l2) ||
            (looksLikeRow(l2) && i + 1 < lines.length && looksLikeDivider(lines[i + 1]!))
          ) break;
          t.push(l2);
          i += 1;
        }
        out.push({ kind: "para", text: t.join("\n") });
      }
    });
    return out;
  }, [text]);
  let key = 0;
  return (
    <>
      {blocks.map((b) => {
        const k = key++;
        switch (b.kind) {
          case "fence":
            return (
              <span key={k} className="group relative my-1 block">
                {b.lang && (
                  <span dir="ltr" className="absolute right-2 top-1.5 z-[1] rounded bg-black/40 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white/90">
                    {b.lang}
                  </span>
                )}
                <pre
                  dir="ltr"
                  className="block overflow-x-auto rounded-lg bg-black/10 p-2 pt-3 font-mono text-[0.92em] dark:bg-white/10"
                >
                  {b.value}
                </pre>
              </span>
            );
          case "table":
            return (
              <div key={k} className="my-1 max-w-full overflow-x-auto rounded-lg border border-black/15 dark:border-white/15">
                <table dir="auto" className="w-full border-collapse text-sm">
                  <thead>
                    <tr>
                      {b.head.map((h, ci) => (
                        <th
                          key={ci}
                          dir="auto"
                          className="border-b border-black/20 bg-black/5 px-2 py-1 text-start font-semibold dark:border-white/20 dark:bg-white/8"
                        >
                          <Inline value={h} baseKey={`th${k}-${ci}`} containerId={messageId} />
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {b.rows.map((row, ri) => (
                      <tr key={ri} className="even:bg-black/[0.03] dark:even:bg-white/[0.04]">
                        {row.map((c, ci) => (
                          <td key={ci} dir="auto" className="border-b border-black/10 px-2 py-1 align-top last:border-0 dark:border-white/10">
                            <Inline value={c} baseKey={`td${k}-${ri}-${ci}`} containerId={messageId} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          case "heading":
            return (
              <span
                key={k}
                dir="auto"
                className={
                  b.level === 1
                    ? "mt-1 block text-[1.25rem] font-extrabold leading-snug tracking-tight"
                    : b.level === 2
                      ? "mt-1 block text-[1.08rem] font-bold leading-snug tracking-tight"
                      : "mt-0.5 block text-[0.98rem] font-bold leading-snug"
                }
              >
                <Inline value={b.text} baseKey={`h${k}`} containerId={messageId} />
              </span>
            );
          case "hr":
            return <span key={k} className="my-2 block h-px w-full bg-black/15 dark:bg-white/15" aria-hidden="true" />;
          case "ul":
            return (
              <ul key={k} dir="auto" className="my-1 ms-5 list-disc space-y-0.5 ps-0 marker:text-tg-sub/70">
                {b.items.map((it, ii) => (
                  <li key={ii} className="ps-0.5">
                    {it.done === null ? (
                      <Inline value={it.text} baseKey={`li${k}-${ii}`} containerId={messageId} />
                    ) : (
                      // Task-list row: GitHub checkbox (static in chat).
                      <span className="flex items-start gap-1.5">
                        <span
                          aria-hidden="true"
                          className={`mt-[0.15em] flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            it.done ? "border-tg-accent bg-tg-accent text-white" : "border-black/30 dark:border-white/40"
                          }`}
                        >
                          {it.done && <Icon name="Check" size={11} />}
                        </span>
                        <span className={it.done ? "opacity-60 line-through" : undefined}>
                          <Inline value={it.text} baseKey={`t${k}-${ii}`} containerId={messageId} />
                        </span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={k} dir="auto" start={b.start} className="my-1 ms-5 list-decimal space-y-0.5 ps-0 marker:text-tg-sub/70">
                {b.items.map((it, ii) => (
                  <li key={ii} className="ps-0.5">
                    <Inline value={it} baseKey={`oi${k}-${ii}`} containerId={messageId} />
                  </li>
                ))}
              </ol>
            );
          case "para":
            return (
              <span key={k} dir="auto" className="block whitespace-pre-wrap break-words">
                <Inline value={b.text} baseKey={`b${k}`} containerId={messageId} />
              </span>
            );
          case "quote": {
            // Reply quote: first line is the sender name, the rest is the excerpt.
            const lines = b.lines;
            const name = lines.length > 1 ? lines[0]!.trim() : null;
            const excerpt = (name ? lines.slice(1).join("\n") : b.lines.join("\n")).trim();
            const color = name ? peerColor(name) : "var(--color-active)";
            const clickable = !!onReplyJump && !!messageId && !!excerpt;
            return (
              <span
                key={k}
                dir="auto"
                role={clickable ? "button" : undefined}
                tabIndex={clickable ? 0 : undefined}
                title={clickable ? "Go to original message" : undefined}
                onClick={
                  clickable
                    ? (e) => {
                        e.stopPropagation();
                        onReplyJump!(excerpt, messageId!);
                      }
                    : undefined
                }
                onKeyDown={
                  clickable
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          e.stopPropagation();
                          onReplyJump!(excerpt, messageId!);
                        }
                      }
                    : undefined
                }
                className={`tg-quote mb-1 block overflow-hidden rounded-md border-s-[3px] bg-black/[0.12] py-1 ps-2 pe-2 text-start dark:bg-white/10 ${
                  clickable ? "cursor-pointer hover:bg-black/20 dark:hover:bg-white/15" : ""
                }`}
                style={{ borderColor: color }}
              >
                {name && (
                  <span className="block truncate text-[13px] font-semibold leading-snug" style={{ color }}>
                    {name}
                  </span>
                )}
                <span className="block truncate text-sm leading-snug opacity-80">
                  <Inline value={excerpt} baseKey={`q${k}`} containerId={messageId} />
                </span>
              </span>
            );
          }
        }
      })}
    </>
  );
});
