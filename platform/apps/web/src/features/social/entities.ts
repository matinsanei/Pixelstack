/**
 * Message entity tokenizer (pure, no JSX) — Telegram-grade text parsing:
 * URLs · @mentions · #hashtags (Unicode incl. Persian) · **bold** ·
 * __italic__ · ~~strike~~ · `code` · ```pre```. Testable with plain node.
 */

export type Token =
  | { kind: "text"; value: string }
  | { kind: "url"; value: string; href: string }
  | { kind: "link"; value: string; href: string }
  | { kind: "mention"; value: string; username: string }
  | { kind: "hashtag"; value: string; tag: string }
  | { kind: "bold" | "italic" | "strike"; value: string }
  | { kind: "code"; value: string }
  | { kind: "pre"; value: string; lang?: string }
  | { kind: "spoiler"; value: string };

const URL_RE = /^(https?:\/\/[^\s<>"')\]]+|www\.[^\s<>"')\]]+)/i;
const MENTION_RE = /^@([a-z0-9_]{3,32})/i;
// Unicode-aware so Persian/Arabic hashtags work (#news).
const HASHTAG_RE = /^#([\p{L}\p{N}_]{1,64})/u;

export function normalizeUrl(raw: string): string {
  return /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
}

function isBoundary(prev: string | undefined): boolean {
  return prev === undefined || /[\s<>"'()[\]]/.test(prev);
}

function tokenizeInline(text: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  let buf = "";
  const flush = () => {
    if (buf) {
      tokens.push({ kind: "text", value: buf });
      buf = "";
    }
  };

  while (i < text.length) {
    const rest = text.slice(i);

    // Code span (single backtick, no newlines inside).
    if (rest.startsWith("`")) {
      const end = rest.indexOf("`", 1);
      if (end > 1 && !rest.slice(1, end).includes("\n")) {
        flush();
        tokens.push({ kind: "code", value: rest.slice(1, end) });
        i += end + 1;
        continue;
      }
    }

    // Bold **..**
    if (rest.startsWith("**")) {
      const end = rest.indexOf("**", 2);
      if (end > 2) {
        flush();
        tokens.push({ kind: "bold", value: rest.slice(2, end) });
        i += end + 2;
        continue;
      }
    }

    // Italic __..__
    if (rest.startsWith("__")) {
      const end = rest.indexOf("__", 2);
      if (end > 2) {
        flush();
        tokens.push({ kind: "italic", value: rest.slice(2, end) });
        i += end + 2;
        continue;
      }
    }

    // Strikethrough ~~..~~
    if (rest.startsWith("~~")) {
      const end = rest.indexOf("~~", 2);
      if (end > 2) {
        flush();
        tokens.push({ kind: "strike", value: rest.slice(2, end) });
        i += end + 2;
        continue;
      }
    }

    // GFM labelled link [label](https://…) — href is scheme-checked; the
    // label renders as the anchor text. Only http(s)/www hrefs survive.
    {
      const md = rest.match(/^\[([^\]\n]{1,200})\]\((https?:\/\/[^\s)]{1,2000}|www\.[^\s)]{1,2000})\)/);
      if (md) {
        flush();
        tokens.push({ kind: "link", value: md[1]!, href: normalizeUrl(md[2]!) });
        i += md[0].length;
        continue;
      }
    }

    // Spoiler ||..|| (no nested markers inside — Telegram parity).
    if (rest.startsWith("||")) {
      const end = rest.indexOf("||", 2);
      if (end > 2 && !rest.slice(2, end).includes("\n")) {
        flush();
        tokens.push({ kind: "spoiler", value: rest.slice(2, end) });
        i += end + 2;
        continue;
      }
    }

    const url = rest.match(URL_RE);
    if (url && isBoundary(text[i - 1])) {
      flush();
      // Trim trailing punctuation Telegram would exclude.
      const clean = url[0].replace(/[.,;:!?]+$/, "");
      tokens.push({ kind: "url", value: clean, href: normalizeUrl(clean) });
      i += clean.length;
      continue;
    }

    const mention = rest.match(MENTION_RE);
    if (mention && isBoundary(text[i - 1])) {
      flush();
      tokens.push({ kind: "mention", value: mention[0], username: mention[1] });
      i += mention[0].length;
      continue;
    }

    const hashtag = rest.match(HASHTAG_RE);
    if (hashtag && isBoundary(text[i - 1])) {
      flush();
      tokens.push({ kind: "hashtag", value: hashtag[0], tag: hashtag[1] });
      i += hashtag[0].length;
      continue;
    }

    buf += text[i];
    i += 1;
  }
  flush();
  return tokens;
}

/**
 * Split ```pre``` blocks first (they suppress all inner parsing),
 * then tokenize each segment inline.
 */
export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  const parts = text.split("```");
  parts.forEach((part, idx) => {
    if (idx % 2 === 1) {
      // Optional language tag: ```js\nconst x``` → lang "js".
      let value = part.replace(/^\n|\n$/g, "");
      let lang: string | undefined;
      const nl = value.indexOf("\n");
      if (nl > 0 && nl <= 16 && /^[A-Za-z0-9+#._-]+$/.test(value.slice(0, nl))) {
        lang = value.slice(0, nl);
        value = value.slice(nl + 1);
      }
      tokens.push({ kind: "pre", value, lang });
    } else {
      tokens.push(...tokenizeInline(part));
    }
  });
  return tokens;
}
