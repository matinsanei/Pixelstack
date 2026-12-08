"use client";

/**
 * ShareSheet — Telegram-style "send this post to…" picker.
 *
 * Recipients merge two sources: people I chat with (conversations, freshest
 * first) followed by people I follow. Multi-select + search, then one POST
 * per recipient via the existing DM send endpoint. The shared message is the
 * post's absolute URL, which MessageBody renders as a tappable link — the
 * /post/[id] page is the landing surface.
 */
import React, { useMemo, useState } from "react";
import clsx from "clsx";
import { toast } from "sonner";
import Icon from "@/shared/ui/AppIcon";
import { SocialAvatar } from "@/features/social/Feed";
import { useConversationsQuery, useFollowListQuery, useOwnProfileQuery } from "@/features/social/queries";
import { sendMessage } from "@/features/social/social.api.service";
import { getPathname } from "@/i18n/navigation";
import type { SocialConversation, SocialPost } from "@/features/social/types";

interface ContactRow {
  username: string;
  displayName: string;
  avatarUrl: string;
  fromChat: boolean;
}

function mergeContacts(
  chats: SocialConversation[] | undefined,
  following: { username: string; displayName: string; avatarUrl: string | null; bio: string | null }[] | undefined,
): ContactRow[] {
  const out: ContactRow[] = [];
  const seen = new Set<string>();
  for (const c of chats ?? []) {
    if (!c.partnerUsername || seen.has(c.partnerUsername)) continue;
    seen.add(c.partnerUsername);
    out.push({
      username: c.partnerUsername,
      displayName: c.partnerDisplayName || c.partnerUsername,
      avatarUrl: c.partnerAvatarUrl,
      fromChat: true,
    });
  }
  for (const p of following ?? []) {
    if (!p.username || seen.has(p.username)) continue;
    seen.add(p.username);
    out.push({
      username: p.username,
      displayName: p.displayName || p.username,
      avatarUrl: p.avatarUrl ?? "",
      fromChat: false,
    });
  }
  return out;
}

const ROW = "flex items-center gap-3 px-4 py-2.5 text-left transition-colors";

export function ShareSheet({
  post,
  open,
  onClose,
}: {
  post: SocialPost | null;
  open: boolean;
  onClose: () => void;
}) {
  const me = useOwnProfileQuery();
  const chats = useConversationsQuery(open);
  const following = useFollowListQuery("following");
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sending, setSending] = useState(false);

  const contacts = useMemo(
    () => mergeContacts(chats.data, following.data),
    [chats.data, following.data],
  );

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return contacts;
    return contacts.filter(
      (c) =>
        c.username.toLowerCase().includes(needle) ||
        (c.displayName || "").toLowerCase().includes(needle),
    );
  }, [contacts, q]);

  const toggle = (username: string) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(username)) next.delete(username);
      else next.add(username);
      return next;
    });
  };

  const send = async () => {
    if (!post || !picked.size || sending) return;
    // Post URL = current origin + /post/<id> so MessageBody's url token
    // renders it tappable inside the chat bubble; /post/[id] is the landing.
    const url = `${window.location.origin}/post/${post.id}`;
    setSending(true);
    let sent = 0;
    for (const username of picked) {
      try {
        await sendMessage(username, url, crypto.randomUUID());
        sent += 1;
      } catch {
        toast.error(`Could not send to @${username}.`);
      }
    }
    setSending(false);
    if (sent > 0) toast.success(`Sent to ${sent} chat${sent === 1 ? "" : "s"}.`);
    setPicked(new Set());
    setQ("");
    onClose();
  };

  if (!open || !post) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Send post"
      className="fixed inset-0 z-[95] flex items-end justify-center bg-black/50 backdrop-blur-sm animate-[tg-fade-in-global_0.15s_ease-out] sm:items-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950 sm:max-w-md animate-[tg-sheet-up-global_0.2s_cubic-bezier(.2,.8,.25,1)] sm:animate-[tg-pop-in-global_0.18s_cubic-bezier(.2,.8,.25,1)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-900">
          <p className="text-[15px] font-bold text-zinc-900 dark:text-white">Send to</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 dark:hover:bg-white/5"
          >
            <Icon name="X" size={18} />
          </button>
        </div>

        {/* Search */}
        <div className="border-b border-zinc-100 px-4 py-2 dark:border-zinc-900">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search people…"
            aria-label="Search people"
            className="h-9 w-full rounded-xl border border-zinc-200 bg-transparent px-3 text-[14px] outline-none placeholder:text-zinc-400 focus:border-zinc-400 dark:border-zinc-800"
          />
        </div>

        {/* Contacts */}
        <div className="min-h-0 flex-1 divide-y divide-zinc-100 overflow-y-auto dark:divide-zinc-900">
          {chats.isLoading || following.isLoading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={ROW}>
                <div className="h-10 w-10 animate-pulse rounded-full bg-zinc-100 dark:bg-white/5" />
                <div className="space-y-2">
                  <div className="h-3 w-24 animate-pulse rounded bg-zinc-100 dark:bg-white/5" />
                </div>
              </div>
            ))
          ) : filtered.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-bold text-zinc-900 dark:text-white">No one to send to yet.</p>
              <p className="mt-1 text-[12px] text-zinc-400">Chat with someone or follow a profile first.</p>
              {me.data ? null : (
                <p className="mt-1 text-[12px] text-zinc-400">Sign in to share posts.</p>
              )}
            </div>
          ) : (
            filtered.map((c) => {
              const chosen = picked.has(c.username);
              return (
                <button
                  key={c.username}
                  type="button"
                  onClick={() => toggle(c.username)}
                  className={clsx(ROW, "w-full hover:bg-zinc-50 active:bg-zinc-100 dark:hover:bg-white/[0.03] dark:active:bg-white/[0.06]")}
                  aria-pressed={chosen}
                >
                  <SocialAvatar
                    username={c.username}
                    displayName={c.displayName}
                    avatarUrl={c.avatarUrl}
                    size={40}
                  />
                  <span className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[14px] font-semibold text-zinc-900 dark:text-white">
                      {c.displayName}
                    </span>
                    <span className="block truncate text-[12px] text-zinc-400">
                      {c.fromChat ? "Chat" : "Following"} · @{c.username}
                    </span>
                  </span>
                  <span
                    aria-hidden="true"
                    className={clsx(
                      "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-white",
                      chosen ? "border-[#ff6600] bg-[#ff6600]" : "border-zinc-300 dark:border-zinc-700",
                    )}
                  >
                    {chosen && <Icon name="Check" size={12} />}
                  </span>
                </button>
              );
            })
          )}
        </div>

        {/* Send bar */}
        <div className="border-t border-zinc-100 px-4 py-3 dark:border-zinc-900">
          <button
            type="button"
            onClick={send}
            disabled={picked.size === 0 || sending}
            className="h-10 w-full rounded-xl bg-zinc-900 text-[14px] font-bold text-white disabled:opacity-40 dark:bg-white dark:text-black"
          >
            {sending ? "Sending…" : `Send${picked.size ? ` (${picked.size})` : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}
