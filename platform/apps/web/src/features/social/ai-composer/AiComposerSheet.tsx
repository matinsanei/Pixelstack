"use client";

/**
 * AI Composer — REAL AI plugin generation through the Artemis pipeline.
 *
 * Flow (level 1, user-controlled deploy):
 *   chat     → user describes what they want; AI (via /api/artemis/ai/chat,
 *              stream) answers short prose + ONE ```artemis-files JSON block
 *              (Component.tsx + plugin.json + package.json). The user never
 *              sees code — only a live "what AI is doing" activity feed:
 *              drafting → writing <file>… (parsed from the machine block).
 *   review   → AI finished: "It's built. Deploy?" The DEPLOY button is the
 *              user's action, never automatic.
 *   building → on Deploy: create deploy session → writeFile×N → publish-feed
 *              (Challenger bundle + guard + vault + feed_plugins), staged
 *              progress, then a success message: "Deployed as v1".
 *   build    → tune schema-driven props, LIVE preview (ArtemisComponentHost
 *              sandbox), then "Publish to feed" → pluginStack post.
 *
 * Ownership: the plugin id is registered CMS-side (feed_plugins) by the
 * bridge; the post create path is validated by the backend — the browser
 * cannot attach a plugin it does not own.
 *
 * Session management: every conversation is a server chat session
 * (/api/artemis/ai/chats, owner-asserted). "My builds" lists previous
 * sessions; reopening one restores messages + last published plugin.
 *
 * Open from anywhere:
 *   window.dispatchEvent(new CustomEvent("artemis:open-ai-composer"))
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useLocale } from "next-intl";
import { toast } from "sonner";
import Icon from "@/shared/ui/AppIcon";
import { useCreatePostMutation } from "../queries";
import ArtemisComponentHost from "@/modules/artemis/components/ArtemisComponentHost";
import PluginViewBox from "@/modules/artemis/components/PluginViewBox";
import { ARTEMIS_SANDBOX_ENABLED } from "@/modules/artemis/lib/sandbox-flag";

// ── public API ─────────────────────────────────────────────────────────────
export const AI_COMPOSER_OPEN_EVENT = "artemis:open-ai-composer";
export function openAiComposer() {
  window.dispatchEvent(new CustomEvent(AI_COMPOSER_OPEN_EVENT));
}

// ── types ──────────────────────────────────────────────────────────────────

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface GeneratedFile {
  path: string;
  content: string;
}

interface PublishResult {
  slug: string;
  component_id: string;
  name: string;
  version: number;
  schema: {
    properties: Record<
      string,
      { type: string; label?: string; required?: boolean; default?: unknown; options?: string[] }
    >;
    required?: string[];
  };
  defaults: Record<string, string | number | boolean>;
}

interface ServerChat {
  id: string;
  title: string;
  messageCount: number;
  createdAt: string;
  updatedAt: string;
}

interface ServerChatFull {
  id: string;
  title: string;
  messages: ChatMessage[];
  files?: GeneratedFile[];
  generatedCode?: string;
}

type Step = "chat" | "review" | "building" | "build";

interface BuildActivity {
  /** Parsed file names streaming in from the machine block. */
  files: string[];
  /** True once the fenced block has started (machine part of the stream). */
  compiling: boolean;
}

// ── system prompt (feed-specific plugin contract) ──────────────────────────

function buildSystemPrompt(): string {
  return `You are the Artemify feed builder AI. The user types ONE idea in Persian or English; you build a REAL, WORKING, self-contained React plugin for their feed post. You never show code — your reply is short prose + ONE machine block.

## Runtime rules (hard constraints)
- Artemis compiles your TSX at runtime (strips types, converts JSX to React.createElement, inlines Tailwind classes). React 18 and its hooks are GLOBAL — no react import.
- NEVER import any package except local files you declared in the same files[] list (relative like ./uiHelpers).
- Tailwind classes for all styling; dynamic values may use inline style objects. No <style> tags, no external CSS.
- Your code runs inside a security sandbox: NO window/document/localStorage/network access, NO eval, NO LayoutEffect. Pure React UI rendered from props + local state. useState/useEffect/useMemo/useRef are allowed.
- The plugin must render standalone inside a feed card: root <div className="w-full">, mobile-first, works from 320px up, both light and dark friendly (use neutral colors or a contained dark card).
- Interactive is GOOD (votes, counters, filters, reveal) if it needs no backend.
- All visible TEXT must be English.
- Keep the whole files[] under ~12KB combined.

## plugin.json contract
{
  "id": "<unique-lowercase-hyphenated>",
  "name": "<same as id>",
  "displayName": "<human name>",
  "version": "1.0.0",
  "description": "<what it does>",
  "author": "Artemis AI",
  "type": "custom",
  "context": "client",
  "artemisVersion": "0.1.0",
  "props": { "<snake_case_field>": { "type": "string|number|boolean", "default": <value> } }
}
props are the FILLABLE fields (headline text, question, button label, colors, counts, etc.) — every content choice the user might later edit becomes a prop with a sensible default. Extract them from the user's request so defaults ALREADY match what they asked for.

## package.json contract
{ "name": "<same as id>", "version": "1.0.0", "artemis": { "inlineStyles": true } }

## OUTPUT FORMAT (CRITICAL)
When the request is buildable, reply with 1-2 short sentences, then EXACTLY one fenced block:
\`\`\`artemis-files
{ "message": "one-line English summary the user WILL see", "files": [ { "path": "Component.tsx", "content": "<complete file>" }, { "path": "plugin.json", "content": "<complete json>" }, { "path": "package.json", "content": "<complete json>" } ] }
\`\`\`
- The JSON MUST parse. content holds the COMPLETE file text (\\n escapes inside strings).
- component.tsx must be COMPLETE — never placeholder comments.
- Default export is the component. It accepts the props from plugin.json.

## Conversation behaviour
- If the user only greets or the request is genuinely ambiguous, ask ONE short question and output NO block.
- Otherwise BUILD. Do not ask questions you can decide yourself with good defaults.
- After your block a system pipeline compiles, scans, publishes it. If the user reports an error or asks for a change, produce a NEW full block (all files, new version content) — id stays the same.`;
}

// ── files parsing (contract extraction) ────────────────────────────────────

function parseFilesBlock(text: string): { message: string; files: GeneratedFile[] } | null {
  const m = text.match(/```artemis-files\s*\n([\s\S]*?)\n```/);
  if (!m) return null;
  try {
    // Tolerate newlines BEFORE the first opening brace (model habit).
    const raw = (m[1] || "").trim().replace(/^[,{\s]*/, "");
    const obj = JSON.parse(raw?.startsWith("{") ? raw : `{${raw}`);
    const arr = Array.isArray(obj) ? obj : obj.files;
    if (!Array.isArray(arr)) return null;
    const files = (arr || [])
      .filter((f) => f && typeof f.content === "string")
      .map((f) => ({
        path: String(f.path || f.name || "Component.tsx"),
        content: f.content,
      }));
    if (files.length === 0) return null;
    return { files, message: typeof obj.message === "string" && !Array.isArray(obj) ? obj.message : "" };
  } catch {
    return null;
  }
}

// ── sub-components ─────────────────────────────────────────────────────────

function ChatBubble({ msg }: { msg: ChatMessage }) {
  const isUser = msg.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <span className="mr-2 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff6600] to-[#ff8533]">
          <Icon name="Sparkles" size={14} className="text-white" weight="fill" />
        </span>
      )}
      <div
        className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-6 ${
          isUser
            ? "rounded-br-md bg-zinc-900 dark:bg-white text-white dark:text-black"
            : "rounded-bl-md bg-zinc-100 dark:bg-white/10 text-zinc-800 dark:text-zinc-100"
        }`}
      >
        <p className="whitespace-pre-wrap">{msg.content}</p>
      </div>
    </div>
  );
}

function TypingDots() {
  return (
    <div className="flex justify-start">
      <span className="mr-2 mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff6600] to-[#ff8533]">
        <Icon name="Sparkles" size={14} className="text-white" weight="fill" />
      </span>
      <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-zinc-100 dark:bg-white/10 px-4 py-3">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="h-1.5 w-1.5 rounded-full bg-zinc-400 dark:bg-zinc-500"
            style={{ animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite` }}
          />
        ))}
      </div>
    </div>
  );
}

function PropRow({
  label,
  value,
  onChange,
  required,
}: {
  label: string;
  value: string | number | boolean | undefined;
  onChange: (v: string | number | boolean) => void;
  required?: boolean;
}) {
  if (typeof value === "boolean") {
    return (
      <label className="flex cursor-pointer items-center gap-2 py-1">
        <input
          type="checkbox"
          checked={value}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 accent-zinc-900 dark:accent-white"
        />
        <span className="text-[13px] font-semibold text-zinc-700 dark:text-zinc-200">
          {label}
          {required && <span className="ml-1 text-[#ff6600]">*</span>}
        </span>
      </label>
    );
  }
  return (
    <label className="block">
      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
        {label.replace(/_/g, " ")}
        {required && <span className="ml-1 text-[#ff6600]">*</span>}
      </span>
      <input
        value={String(value ?? "")}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-full rounded-lg border border-zinc-200 dark:border-zinc-700 bg-transparent px-3 text-[13px] outline-none placeholder:text-zinc-400 focus:border-[#ff6600]/60 focus:ring-2 focus:ring-[#ff6600]/20"
      />
    </label>
  );
}

/** Live preview — the SAME host the feed uses (sandbox on) after publish. */
function LivePreview({ componentId, props }: { componentId: string; props: Record<string, unknown> }) {
  const [code, setCode] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/artemis/component/${encodeURIComponent(componentId)}`)
      .then((r) => r.json())
      .then((d) => {
        if (cancelled) return;
        const c = typeof d?.code === "string" && d.code.trim() ? d.code : null;
        if (c) setCode(c);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [componentId]);
  if (failed) {
    return (
      <p className="rounded-lg border border-dashed border-zinc-200 dark:border-zinc-700 p-4 text-center text-[12px] text-zinc-400">
        Preview unavailable — the plugin will still publish.
      </p>
    );
  }
  if (!code) {
    return <div className="h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5" />;
  }
  return (
    <PluginViewBox scrollY componentId={`composer-preview-${componentId}`}>
      <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-2">
        <ArtemisComponentHost initialCode={code} props={props as Record<string, any>} componentId={componentId} sandbox={ARTEMIS_SANDBOX_ENABLED} />
      </div>
    </PluginViewBox>
  );
}

/** Live build-process strip — shows the AI's pipeline while working. */
function StageStrip({ point }: { point: "think" | "write" | "ready" }) {
  const stages = ["Understanding", "Designing", "Writing files", "Ready to deploy"];
  const active = point === "think" ? 0 : point === "write" ? 2 : 3;
  return (
    <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-white/5 px-3 py-2">
      {stages.map((s, i) => (
        <React.Fragment key={s}>
          {i > 0 && <span className="text-zinc-300 dark:text-zinc-600">·</span>}
          <span
            className={`flex items-center gap-1 text-[11px] font-semibold ${
              i < active
                ? "text-emerald-600 dark:text-emerald-400"
                : i === active
                  ? "text-zinc-800 dark:text-zinc-100"
                  : "text-zinc-400 dark:text-zinc-500"
            }`}
          >
            {i < active ? (
              <Icon name="CheckCircle" size={11} weight="fill" />
            ) : i === active ? (
              <Icon name="Loader2" size={11} className="animate-spin text-[#ff6600]" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
            )}
            {s}
          </span>
        </React.Fragment>
      ))}
    </div>
  );
}

// ── main component ─────────────────────────────────────────────────────────

export function AiComposerSheet() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("chat");
  const [showHistory, setShowHistory] = useState(false);

  // server chat session (ref first — callbacks must never read a stale id)
  const [chats, setChats] = useState<ServerChat[]>([]);
  const chatIdRef = useRef<string | null>(null);
  const loadChatSeqRef = useRef(0);
  const [chatId, setChatId] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // deploy (bridge) session
  const deploySessionId = useRef<string | null>(null);
  const lastPublish = useRef<PublishResult | null>(null);

  // chat
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [streaming, setStreaming] = useState(false);
  const streamingRef = useRef(false);
  const [streamDelta, setStreamDelta] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  // AI connection wiring (dashboard AI tab parity)
  const locale = useLocale();
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [connectHint, setConnectHint] = useState(false);
  const [buildStatus, setBuildStatus] = useState<string>("");
  const [publishing, setPublishing] = useState(false);
  /** Generated-but-not-yet-deployed files (chat → review → Deploy → build). */
  const [pending, setPending] = useState<{ files: GeneratedFile[]; summary: string } | null>(null);
  const [activity, setActivity] = useState<BuildActivity>({ files: [], compiling: false });
  /** Deploy success flag for the banner in the build step. */
  const [deployed, setDeployed] = useState(false);
  const modelPickRef = useRef<{ provider: string; model: string; baseUrl: string | null }>({
    provider: "openai",
    model: "gpt-4o-mini",
    baseUrl: null,
  });

  // build
  const [caption, setCaption] = useState("");
  const [published, setPublished] = useState<PublishResult | null>(null);
  const [props, setProps] = useState<Record<string, string | number | boolean>>({});

  const createPost = useCreatePostMutation();

  // ── open/close ────────────────────────────────────────────────────────

  useEffect(() => {
    const onOpen = () => {
      setStep("chat");
      setMessages([]);
      setInputText("");
      setStreamDelta("");
      setPublished(null);
      setProps({});
      setCaption("");
      setChatId(null);
      setShowHistory(false);
      setPending(null);
      setActivity({ files: [], compiling: false });
      setDeployed(false);
      // The sheet stays mounted (overlay toggle), so refs survive opens.
      // Clear them: each FRESH open must start a new chat and a new deploy
      // workspace — otherwise (a) the model re-reads the previous prompt's
      // transcript and lazily "redeploy" the same plugin, and (b) the deploy
      // session id is the slug suffix, so the same session → the SAME slug
      // overwrote the previous build. Old chats stay reachable via history.
      chatIdRef.current = null;
      loadChatSeqRef.current += 1;
      deploySessionId.current = null;
      lastPublish.current = null;
      setOpen(true);
    };
    window.addEventListener(AI_COMPOSER_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(AI_COMPOSER_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !streaming && !publishing) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, streaming, publishing]);

  // ── server chat session wiring ───────────────────────────────────────

  const ensureChat = useCallback(async (): Promise<string | null> => {
    if (chatIdRef.current) return chatIdRef.current;
    try {
      const res = await fetch("/api/artemis/ai/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Feed build" }),
      });
      const data = await res.json().catch(() => ({}));
      const id = data?.session?.id ?? null;
      if (id) {
        chatIdRef.current = id;
        setChatId(id);
        // refresh sidebar list silently
        fetch("/api/artemis/ai/chats")
          .then((r) => r.json())
          .then((d) => Array.isArray(d?.sessions) && setChats(d.sessions))
          .catch(() => {});
      } else if (!res.ok) {
        console.warn("[AiComposer] chat create failed:", res.status, data);
      }
      return id;
    } catch {
      return null;
    }
  }, []);

  // debounced write-through of messages to the server chat session
  const scheduleSave = useCallback((next: ChatMessage[], targetChatId?: string | null) => {
    const cid = targetChatId ?? chatIdRef.current;
    if (!cid) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      fetch(`/api/artemis/ai/chats/${encodeURIComponent(cid)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next.slice(-200),
          title: next.find((m) => m.role === "user")?.content.slice(0, 60) || "Feed build",
          files: lastPublish.current ? [lastPublish.current.slug] : undefined,
          generatedCode: lastPublish.current
            ? JSON.stringify({ slug: lastPublish.current.slug, name: lastPublish.current.name })
            : undefined,
        }),
      }).catch(() => {});
    }, 1500);
  }, []);

  // ── history sidebar ─────────────────────────────────────────────────

  useEffect(() => {
    if (!open || !showHistory || chats.length > 0) return;
    fetch("/api/artemis/ai/chats")
      .then((r) => r.json())
      .then((d) => Array.isArray(d?.sessions) && setChats(d.sessions))
      .catch(() => {});
  }, [open, showHistory, chats.length]);

  const loadChat = useCallback(async (id: string) => {
    if (streamingRef.current) return;
    const seq = ++loadChatSeqRef.current;
    try {
      const res = await fetch(`/api/artemis/ai/chats/${encodeURIComponent(id)}`);
      if (seq !== loadChatSeqRef.current || streamingRef.current) return;
      if (!res.ok) return;
      const data = await res.json();
      if (seq !== loadChatSeqRef.current || streamingRef.current) return;
      const full: ServerChatFull | undefined = data?.session;
      if (!full) return;
      const msgs = Array.isArray(full.messages) ? full.messages : [];
      let restored: { slug?: string; name?: string } | null = null;
      if (typeof full.generatedCode === "string" && full.generatedCode.startsWith("{")) {
        try {
          restored = JSON.parse(full.generatedCode) as { slug?: string; name?: string };
        } catch {
          restored = null;
        }
      }
      let nextBuild: {
        published: PublishResult;
        props: Record<string, string | number | boolean>;
        caption: string;
      } | null = null;
      if (msgs.some((m) => m.role === "user") && restored?.slug) {
        // restore the published plugin (fresh metadata from the feed CMS)
        const pubData = await fetch("/api/artemis/feed/plugins")
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null);
        if (seq !== loadChatSeqRef.current || streamingRef.current) return;
        const row = (pubData?.plugins ?? []).find((p: any) => p.slug === restored.slug);
        if (row) {
          const schemaProps: Record<string, { default?: unknown }> = row.schema?.properties ?? {};
          const nextProps: Record<string, string | number | boolean> = {};
          for (const [k, def] of Object.entries(schemaProps)) {
            const d = def?.default;
            nextProps[k] = (typeof d === "string" || typeof d === "number" || typeof d === "boolean" ? d : "") as string | number | boolean;
          }
          nextBuild = {
            published: {
              slug: restored.slug,
              component_id: row.component_id || restored.slug,
              name: row.name || restored.name || restored.slug,
              version: Number(row.live_version || 1),
              schema: row.schema ?? { properties: {} },
              defaults: {},
            },
            props: nextProps,
            caption: msgs.filter((m) => m.role === "user").slice(-1)[0]?.content.slice(0, 200) ?? "",
          };
        }
      }
      // Continue this chat deliberately: bind chat + give it a FRESH deploy
      // workspace so a follow-up publish never lands on the previous build's
      // session id (sessionId feeds the slug suffix).
      setChatId(full.id);
      chatIdRef.current = full.id;
      deploySessionId.current = null;
      setMessages(msgs.slice(-100));
      setShowHistory(false);
      if (nextBuild) {
        setPublished(nextBuild.published);
        setProps(nextBuild.props);
        setCaption(nextBuild.caption);
        setStep("build");
      } else {
        setStep("chat");
      }
    } catch {
      /* history load is best-effort */
    }
  }, []);

  const deleteChat = useCallback(async (id: string) => {
    setChats((c) => c.filter((s) => s.id !== id));
    fetch(`/api/artemis/ai/chats/${encodeURIComponent(id)}`, { method: "DELETE" }).catch(() => {});
    if (chatId === id) setChatId(null);
  }, [chatId]);

  // ── AI readiness probe (connections + preferred model) ────────────────

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    (async () => {
      let saved: { provider: string; model: string; baseUrl: string | null } | null = null;
      try {
        saved = JSON.parse(localStorage.getItem("artemis_feed_model") || "null");
      } catch { /* ignore */ }

      try {
        const [provRes, mineRes] = await Promise.allSettled([
          fetch("/api/artemis/ai/providers").then((r) => r.json()),
          fetch("/api/artemis/ai/user-models").then((r) => r.json()),
        ]);
        if (cancelled) return;
        const providers: Record<string, string | null> = {};
        if (provRes.status === "fulfilled" && Array.isArray(provRes.value?.providers)) {
          for (const p of provRes.value.providers) providers[p.provider] = p.source ?? null;
        }
        const anyServerOrByok = Object.values(providers).some((s) => s === "byok" || s === "server");

        let mine: Array<{ label: string; provider: string; model: string; baseUrl: string | null }> = [];
        if (mineRes.status === "fulfilled" && Array.isArray(mineRes.value?.models)) {
          mine = mineRes.value.models.slice(0, 12);
        }

        const usable = mine.filter((m) => (providers[m.provider] === "byok" || providers[m.provider] === "server"));
        const pick = (saved && (providers[saved.provider] === "byok" || providers[saved.provider] === "server") ? saved : null)
          ?? (usable[0] ?? null);

        if (pick) {
          modelPickRef.current = { provider: pick.provider, model: pick.model, baseUrl: pick.baseUrl ?? null };
          setAiReady(true);
          setConnectHint(false);
        } else if (anyServerOrByok) {
          modelPickRef.current = { provider: "openai", model: "gpt-4o-mini", baseUrl: null };
          setAiReady(true);
          setConnectHint(false);
        } else {
          setAiReady(false);
        }
      } catch {
        if (!cancelled) setAiReady(null);
      }
    })();

    return () => { cancelled = true; };
  }, [open]);

  // ── auto-scroll chat ──────────────────────────────────────────────────

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamDelta, streaming]);

  // ── deploy bridge (files → publish-feed) ──────────────────────────────

  const bridgePublish = useCallback(
    async (files: GeneratedFile[], summary: string): Promise<PublishResult> => {
      setBuildStatus("Preparing workspace…");
      if (!deploySessionId.current) {
        const res = await fetch("/api/artemis/ai/sessions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        });
        const data = await res.json().catch(() => ({}));
        const sid = data?.session?.id ?? data?.id ?? null;
        if (!res.ok || !sid) {
          throw new Error(
            `workspace create failed (${res.status}) ${data?.error || ""}`.trim(),
          );
        }
        deploySessionId.current = sid;
      }
      const sid = deploySessionId.current;
      if (!sid) throw new Error("workspace create failed — no session id");

      setBuildStatus(`Writing ${files.length} files…`);
      for (const f of files) {
        const res = await fetch(
          `/api/artemis/ai/sessions/${encodeURIComponent(sid)}/files`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ path: f.path, content: f.content }),
          },
        );
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(`file write ${f.path} failed (${res.status}) ${err?.error || ""}`.trim());
        }
      }

      setBuildStatus("Compiling & securing your plugin…");
      const pubRes = await fetch(
        `/api/artemis/ai/sessions/${encodeURIComponent(sid)}/publish-feed`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ displayName: summary.slice(0, 60) || "AI Plugin" }),
        },
      );
      const pubData = await pubRes.json().catch(() => ({}));
      if (!pubRes.ok) {
        throw new Error(
          `publish failed (${pubRes.status}) ${pubData?.error || "no detail"}`.trim(),
        );
      }
      lastPublish.current = pubData;
      return pubData;
    },
    [],
  );

  // ── send message + stream ─────────────────────────────────────────────

  const streamOnce = useCallback(
    async (history: ChatMessage[], onDelta: (text: string) => void, ctrl: AbortController) => {
      const res = await fetch("/api/artemis/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: modelPickRef.current.provider,
          model: modelPickRef.current.model,
          baseUrl: modelPickRef.current.baseUrl ?? undefined,
          stream: true,
          messages: [
            { role: "system", content: buildSystemPrompt() },
            ...history.map((m) => ({ role: m.role, content: m.content })),
          ],
          params: { temperature: 0.7, max_tokens: 4096 },
        }),
        signal: ctrl.signal,
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || `AI request failed (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) {
          const t = line.trim();
          if (!t.startsWith("data:")) continue;
          const raw = t.slice(5).trim();
          if (!raw || raw === "[DONE]") continue;
          try {
            const event = JSON.parse(raw);
            if (event.delta) {
              accumulated += event.delta;
              // Live activity: which files is the AI writing right now?
              const braceIdx = accumulated.indexOf("```artemis-files");
              if (braceIdx !== -1) {
                const machine = accumulated.slice(braceIdx);
                const paths = [...machine.matchAll(/"path"\s*:\s*"([^"]+)"/g)].map(
                  (m) => m[1],
                );
                setActivity({ files: paths, compiling: true });
              }
              // Hide the machine block while it streams — only prose is shown.
              onDelta(braceIdx === -1 ? accumulated : accumulated.slice(0, braceIdx).trim() + "\n[building your plugin…]");
            }
            if (event.error) throw new Error(event.error);
          } catch (parseErr) {
            if (parseErr instanceof Error && parseErr.message !== "Unexpected token") throw parseErr;
          }
        }
        // Contract block fully streamed — stop early.
        if (/```artemis-files[\s\S]*?```/.test(accumulated)) break;
      }
      return accumulated;
    },
    [],
  );

  const sendMessage = useCallback(async (overrideText?: string) => {
    const trimmed = (overrideText ?? inputText).trim();
    if (!trimmed || streaming || streamingRef.current || publishing) return;

    // Invalidate any pending history restore so it cannot overwrite this send's chat.
    loadChatSeqRef.current += 1;
    streamingRef.current = true;
    const chatPromised = ensureChat();
    const userMsg: ChatMessage = { role: "user", content: trimmed };
    const history = [...messages, userMsg];
    setMessages(history);
    setInputText("");
    setStreaming(true);
    setStreamDelta("");
    setActivity({ files: [], compiling: false });

    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      if (aiReady === false) {
        setMessages((m) => [
          ...m,
          { role: "assistant", content: "AI is not connected yet. Add your AI key under Dashboard → AI, then come back." },
        ]);
        setConnectHint(true);
        streamingRef.current = false;
        setStreaming(false);
        return;
      }

      const finalText = await streamOnce(history, setStreamDelta, ctrl);
      setStreamDelta("");

      const parsed = parseFilesBlock(finalText);
      const prose = finalText.replace(/```artemis-files[\s\S]*?```/g, "").trim();
      setMessages((m) => [...m, { role: "assistant", content: prose || (parsed ? "Here's what I built:" : "OK.") }]);
      const targetChatId = await chatPromised;
      scheduleSave([...history, { role: "assistant", content: prose }], targetChatId);

      if (parsed) {
        // Generation done — the USER decides when to deploy.
        setPending({ files: parsed.files, summary: parsed.message || prose });
        setStep("review");
      }
    } catch (e: any) {
      if (e?.name === "AbortError") return;
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            e.message?.includes("fetch")
              ? "Could not reach the AI. Check your network and Artemis configuration."
              : e.message || "Something went wrong.",
        },
      ]);
      const notConfigured = /no api key|not configured|api key/i.test(e?.message || "");
      if (notConfigured) {
        setConnectHint(true);
        setAiReady(false);
      }
    } finally {
      streamingRef.current = false;
      setStreaming(false);
      setStreamDelta("");
    }
  }, [inputText, streaming, publishing, messages, aiReady, ensureChat, scheduleSave, streamOnce]);

  // ── Deploy (user-confirmed bridge: files → publish-feed) ──────────────

  const deployPending = useCallback(async () => {
    if (!pending || streaming || publishing) return;
    setStep("building");
    setDeployed(false);
    try {
      const result = await bridgePublish(pending.files, pending.summary);
      setPublished(result);
      const nextProps: Record<string, string | number | boolean> = {};
      for (const [k, v] of Object.entries(result.defaults ?? {})) {
        if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") nextProps[k] = v;
      }
      for (const [k, def] of Object.entries(result.schema.properties ?? {})) {
        if (nextProps[k] === undefined) nextProps[k] = (def as any)?.default ?? (def?.type === "boolean" ? false : "");
      }
      setProps(nextProps);
      setCaption((pending.summary || "My new plugin").slice(0, 200));
      setPending(null);
      setDeployed(true);
      toast.success("Plugin deployed — ready to preview and publish.");
      setStep("build");
    } catch (buildErr: any) {
      // Stay in chat; the failure becomes a conversation turn.
      setPending(null);
      setStep("chat");
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          content:
            `Deploying hit a snag: ${buildErr?.message || "bundle error"}. ` +
            `Ask me to try again — tiny wording change helps (e.g. "make it simpler").`,
        },
      ]);
    }
  }, [pending, streaming, publishing, bridgePublish]);

  // ── publish post ─────────────────────────────────────────────────────

  const publishPost = useCallback(async () => {
    if (!caption.trim() || !published || publishing) return;
    setPublishing(true);
    try {
      await createPost.mutateAsync({
        body: caption.trim(),
        pluginStack: [
          {
            plugin_slug: published.slug,
            version: published.version,
            props,
            hero: true,
          },
        ],
      } as any);
      toast.success("Published to your feed!");
      setOpen(false);
      // new conversation on next open — keep deploy session for version bumps
      setChatId(null);
      setMessages([]);
      setPublished(null);
      setProps({});
      setCaption("");
    } catch (e: any) {
      toast.error(e?.message || "Could not publish post.");
    } finally {
      setPublishing(false);
    }
  }, [caption, published, publishing, props, createPost]);

  const schemaEntries = Object.entries(published?.schema?.properties ?? {});

  // ── render ───────────────────────────────────────────────────────────

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center p-3 sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="AI post builder"
    >
      <style>{`
        @keyframes ai-sheet-in{from{opacity:0;transform:translateY(28px) scale(.985)}to{opacity:1;transform:translateY(0) scale(1)}}
        @keyframes ai-fade-in{from{opacity:0}to{opacity:1}}
        @keyframes bounce{0%,80%,100%{transform:scale(0)}40%{transform:scale(1)}}
        @media(prefers-reduced-motion:reduce){.ai-sheet-panel,.ai-sheet-backdrop{animation:none!important}}
      `}</style>

      {/* Backdrop */}
      <button
        aria-label="Close"
        onClick={() => !streaming && !publishing && setOpen(false)}
        className="ai-sheet-backdrop absolute inset-0 bg-black/70 backdrop-blur-[2px] [animation:ai-fade-in_.2s_ease-out]"
      />

      {/* Panel */}
      <div className="ai-sheet-panel relative flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-2xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#0c0c0e] shadow-2xl sm:max-w-2xl [animation:ai-sheet-in_.3s_cubic-bezier(.32,.72,.35,1)]">

        {/* Header */}
        <div className="flex shrink-0 items-center gap-2.5 border-b border-zinc-200 dark:border-white/10 bg-gradient-to-l from-[#ff6600]/10 to-transparent p-3 sm:p-4">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff6600] to-[#ff8533] shadow-lg shadow-[#ff6600]/25">
            <Icon name="Sparkles" size={17} className="text-white" weight="fill" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold text-zinc-900 dark:text-white">
              {step === "chat"
                ? "Build with AI"
                : step === "review"
                  ? "Ready to deploy"
                  : step === "building"
                    ? "Deploying your plugin"
                    : "Review & Launch"}
            </span>
            <span className="block truncate text-[12px] text-zinc-400">
              {step === "chat"
                ? "Describe what you want — AI builds a real, working plugin"
                : step === "review"
                  ? "Your plugin is built. Deploy it to the Artemis engine?"
                  : step === "building"
                    ? buildStatus || "Working…"
                    : "Tune the details, preview, then publish to your feed"}
            </span>
          </span>
          <button
            onClick={() => setShowHistory((v) => !v)}
            aria-label="My builds"
            className="mr-1 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
          >
            <Icon name="History" size={15} weight="bold" />
          </button>
          {step === "build" && published && (
            <button
              onClick={() => {
                setPending(null);
                setStep("chat");
              }}
              aria-label="Keep building with AI"
              title="Keep building with AI"
              className="mr-1 flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10"
            >
              <Icon name="ArrowLeft" size={15} weight="bold" />
            </button>
          )}
          <button
            onClick={() => setOpen(false)}
            disabled={streaming || publishing}
            aria-label="Close"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/10 disabled:opacity-40 transition-colors"
          >
            <Icon name="X" size={18} weight="bold" />
          </button>
        </div>

        {/* History strip */}
        {showHistory && (
          <div className="max-h-56 shrink-0 overflow-y-auto border-b border-zinc-200 dark:border-white/10 bg-zinc-50 dark:bg-white/[0.03] p-2">
            {chats.length === 0 && (
              <p className="p-3 text-center text-[12px] text-zinc-400">No previous builds yet.</p>
            )}
            {chats.map((c) => (
              <div
                key={c.id}
                className="mb-1 flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-white/5 px-2.5 py-2"
              >
                <button
                  onClick={() => loadChat(c.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <span className="block truncate text-[13px] font-semibold text-zinc-800 dark:text-zinc-100">
                    {c.title}
                  </span>
                  <span className="block text-[11px] text-zinc-400">
                    {c.messageCount} messages · {new Date(c.updatedAt).toLocaleDateString()}
                  </span>
                </button>
                <button
                  onClick={() => deleteChat(c.id)}
                  aria-label="Delete"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-400 hover:bg-red-500/10 hover:text-red-500"
                >
                  <Icon name="Trash" size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {step === "chat" ? (
            <div className="flex flex-col gap-0 p-3 sm:p-4">
              {messages.length === 0 && (
                <div className="mb-3 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-700 p-4 text-center">
                  <Icon name="Sparkles" size={24} className="mx-auto mb-2 text-[#ff6600]" weight="fill" />
                  <p className="text-[13px] font-semibold text-zinc-700 dark:text-zinc-200">
                    What should AI build for you?
                  </p>
                  <p className="mt-0.5 text-[12px] text-zinc-400">
                    A countdown card, a poll, a mini game, a product showcase… it becomes real in your feed.
                  </p>
                  <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                    {[
                      "Countdown to a sale",
                      "Interactive rating card",
                      "Mini spin-the-wheel game",
                      "Product gallery showcase",
                    ].map((hint) => (
                      <button
                        key={hint}
                        onClick={() => setInputText(hint)}
                        className="rounded-full border border-zinc-200 dark:border-zinc-700 px-3 py-1.5 text-[12px] font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-white/10"
                      >
                        {hint}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                {messages.map((m, i) => (
                  <ChatBubble key={i} msg={m} />
                ))}
                {connectHint && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#ff6600]/30 bg-[#ff6600]/5 px-3 py-2.5">
                    <Icon name="Sparkles" size={16} />
                    <span className="text-[12px] font-medium text-zinc-600 dark:text-zinc-300">
                      Connect AI once — takes under a minute.
                    </span>
                    <Link
                      href={`/${locale}/dashboard?tab=ai`}
                      onClick={() => setOpen(false)}
                      className="ml-auto rounded-lg bg-zinc-900 dark:bg-white px-3 py-1.5 text-[12px] font-semibold text-white dark:text-zinc-900"
                    >
                      Go to AI settings
                    </Link>
                  </div>
                )}
                {streaming && streamDelta === "" && <TypingDots />}
                {streaming && streamDelta && (
                  <ChatBubble msg={{ role: "assistant", content: streamDelta }} />
                )}
                {/* Live build-process strip — what the AI is doing right now */}
                {streaming && (
                  <StageStrip point={activity.files.length > 0 ? "write" : "think"} />
                )}
                {/* Live activity feed — which files are being written */}
                {streaming && activity.compiling && (
                  <div className="rounded-xl border border-[#ff6600]/25 bg-[#ff6600]/5 px-3 py-2.5">
                    <p className="mb-1.5 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wide text-[#ff6600]">
                      <Icon name="Loader2" size={12} className="animate-spin" />
                      Writing your plugin
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activity.files.length === 0 && (
                        <span className="text-[12px] text-zinc-500 dark:text-zinc-400">
                          Preparing files…
                        </span>
                      )}
                      {activity.files.map((f) => (
                        <span
                          key={f}
                          className="flex items-center gap-1 rounded-full bg-white dark:bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 shadow-sm"
                        >
                          <Icon name="CheckCircle" size={11} className="text-emerald-500" />
                          {f}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div ref={bottomRef} />
            </div>
          ) : step === "review" ? (
            <div className="flex flex-col items-center justify-center gap-4 p-8 text-center">
              <StageStrip point="ready" />
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff6600] to-[#ff8533] shadow-lg shadow-[#ff6600]/25">
                <Icon name="Sparkles" size={26} className="text-white" weight="fill" />
              </span>
              <div>
                <p className="text-sm font-bold text-zinc-800 dark:text-zinc-100">
                  Your plugin is built
                </p>
                <p className="mt-1 max-w-xs text-[12px] text-zinc-500 dark:text-zinc-400">
                  {pending?.summary || "Ready to compile with the Artemis engine and secure-scan."}
                </p>
              </div>
              {pending && (
                <div className="flex flex-wrap justify-center gap-1.5">
                  {pending.files.map((f) => (
                    <span
                      key={f.path}
                      className="flex items-center gap-1 rounded-full bg-zinc-100 dark:bg-white/10 px-2 py-0.5 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200"
                    >
                      <Icon name="CheckCircle" size={11} className="text-emerald-500" />
                      {f.path}
                    </span>
                  ))}
                </div>
              )}
              <button
                onClick={() => {
                  // Back to the conversation for fine-tuning before deploy.
                  setPending(null);
                  setStep("chat");
                }}
                className="text-[12px] font-semibold text-zinc-500 underline-offset-2 hover:text-zinc-800 dark:hover:text-zinc-200 hover:underline"
              >
                Not quite — ask for changes instead
              </button>
            </div>
          ) : step === "building" ? (
            <div className="flex flex-col items-center justify-center gap-3 p-10 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff6600] to-[#ff8533] shadow-lg shadow-[#ff6600]/25">
                <Icon name="Rocket" size={22} className="text-white" weight="fill" />
              </span>
              <p className="text-sm font-bold text-zinc-800 dark:text-zinc-100">{buildStatus || "Working…"}</p>
              <div className="h-1 w-40 overflow-hidden rounded-full bg-zinc-200 dark:bg-white/10">
                <div className="h-full w-1/2 animate-pulse rounded-full bg-[#ff6600]" />
              </div>
              <p className="max-w-xs text-[12px] text-zinc-400">
                Compiling with the Artemis engine, security-scanning, and publishing your plugin.
              </p>
            </div>
          ) : (
            <div className="space-y-3 p-3 sm:p-4">
              {/* Deploy success banner */}
              {deployed && published && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
                  <Icon name="CheckCircle" size={16} className="text-emerald-500" weight="fill" />
                  <span className="text-[12px] font-semibold text-emerald-700 dark:text-emerald-300">
                    Deployed as v{published.version} — preview live below.
                  </span>
                </div>
              )}
              {/* Caption */}
              <div>
                <p className="mb-1.5 text-[12px] font-bold uppercase tracking-wide text-zinc-500">
                  Caption
                </p>
                <textarea
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  rows={2}
                  className="min-h-[52px] w-full resize-none rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-white/5 p-3 text-sm outline-none focus:border-[#ff6600]/60 focus:ring-2 focus:ring-[#ff6600]/20"
                />
              </div>

              {/* Schema-driven props */}
              {schemaEntries.length > 0 && (
                <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                    {published?.name} settings
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {schemaEntries.map(([k, def]) => (
                      <PropRow
                        key={k}
                        label={k}
                        value={props[k]}
                        onChange={(v) => setProps((p) => ({ ...p, [k]: v }))}
                        required={Boolean((published?.schema?.required ?? []).includes(k))}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* LIVE preview — the same sandbox host the feed runs */}
              {published && (
                <div>
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wide text-zinc-400">
                    Live preview
                  </p>
                  <LivePreview componentId={published.component_id} props={props as Record<string, unknown>} />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 border-t border-zinc-200 dark:border-white/10 bg-white/95 dark:bg-[#0c0c0e]/95 backdrop-blur p-3 sm:p-4">
          {step === "chat" ? (
            <div className="flex gap-2">
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder="Describe what you want…"
                rows={1}
                disabled={streaming}
                className="min-h-[40px] flex-1 resize-none rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-white/5 px-3.5 py-2.5 text-[13px] outline-none placeholder:text-zinc-400 focus:border-[#ff6600]/60 focus:ring-2 focus:ring-[#ff6600]/20 disabled:opacity-50"
              />
              <button
                onClick={streaming ? () => abortRef.current?.abort() : () => sendMessage()}
                disabled={!streaming && !inputText.trim()}
                aria-label={streaming ? "Stop" : "Send"}
                className={`flex h-10 w-10 shrink-0 items-center justify-center self-end rounded-xl transition-colors disabled:opacity-40 ${
                  streaming
                    ? "bg-red-500/10 text-red-500 hover:bg-red-500/20"
                    : "bg-gradient-to-br from-[#ff6600] to-[#ff8533] text-white shadow-lg shadow-[#ff6600]/25"
                }`}
              >
                <Icon name={streaming ? "Close" : "ArrowUp"} size={17} weight="bold" />
              </button>
            </div>
          ) : step === "review" ? (
            <button
              onClick={deployPending}
              disabled={!pending}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#ff6600] to-[#ff8533] text-sm font-bold text-white shadow-lg shadow-[#ff6600]/25 disabled:opacity-40 transition-opacity"
            >
              <Icon name="Rocket" size={16} weight="fill" />
              Deploy plugin
            </button>
          ) : step === "building" ? (
            <button
              disabled
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-zinc-200 dark:bg-white/10 text-sm font-bold text-zinc-500 dark:text-zinc-400"
            >
              <Icon name="Loader2" size={16} className="animate-spin" />
              Deploying…
            </button>
          ) : (
            <button
              onClick={publishPost}
              disabled={!caption.trim() || !published || publishing}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#ff6600] to-[#ff8533] text-sm font-bold text-white shadow-lg shadow-[#ff6600]/25 disabled:opacity-40 transition-opacity"
            >
              {publishing ? (
                <Icon name="Loader2" size={16} className="animate-spin" />
              ) : (
                <Icon name="Rocket" size={16} weight="fill" />
              )}
              {publishing ? "Publishing…" : "Publish to feed"}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
