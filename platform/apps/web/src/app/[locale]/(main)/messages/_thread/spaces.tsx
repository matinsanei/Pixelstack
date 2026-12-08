/* Chat creation sheets: user search, contacts, group/channel creation. */
"use client";
import { useEffect, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useSearchProfilesQuery, useFollowingQuery, useFollowersQuery, useCreateGroupMutation, useCreateChannelMutation } from "@/features/social/queries";
import { Avatar } from "./icons";
import { slugifyName } from "./format";

// ── new-chat user search sheet (replaces the native prompt()) ──
// Search people by name/handle → tap a result to jump straight into the
// thread (existing convo or a fresh one). Bottom sheet on mobile, centered
// card on desktop.

export function NewChatSheet({ onClose, onPick }: {
  onClose: () => void;
  onPick: (username: string, displayName: string) => void;
}) {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);
  const { data, isLoading } = useSearchProfilesQuery(debounced);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="New message">
      <button aria-label="Close new message" onClick={onClose} className="absolute inset-0 cursor-default bg-black/60 animate-[tg-fade-in_0.15s_ease-out]" />
      <div className="tg relative max-h-[85dvh] w-full max-w-lg overflow-hidden rounded-t-2xl border border-tg-border bg-tg-bg sm:rounded-2xl animate-[tg-sheet-up_0.2s_cubic-bezier(.2,.8,.25,1)] sm:animate-[tg-pop-in_0.18s_cubic-bezier(.2,.8,.25,1)]">
        <div className="flex items-center gap-2 border-b border-tg-border px-4 py-3">
          <Icon name="Search" size={16} className="shrink-0 text-tg-sub" />
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search by name or @username…"
            aria-label="Search people"
            className="h-9 min-w-0 flex-1 bg-transparent text-sm text-tg-text outline-none placeholder:text-tg-sub"
          />
          {q && (
            <button onClick={() => setQ("")} aria-label="Clear search" className="shrink-0 text-tg-sub hover:text-tg-text">
              <Icon name="Close" size={16} />
            </button>
          )}
        </div>
        <div className="max-h-[60dvh] overflow-y-auto p-2">
          {isLoading && debounced && (
            <div className="space-y-2 p-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-tg-hover" />
              ))}
            </div>
          )}
          {!debounced && (
            <p className="p-6 text-center text-sm text-tg-sub">
              Type a name or username to find people and start chatting.
            </p>
          )}
          {debounced && !isLoading && (!data || data.length === 0) && (
            <p className="p-6 text-center text-sm text-tg-sub">
              No people match “{debounced}”.
            </p>
          )}
          <ul className="space-y-1">
            {data?.map((u) => (
              <li key={u.username}>
                <button
                  onClick={() => onPick(u.username, u.displayName || u.username)}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-tg-hover"
                >
                  <Avatar username={u.username} displayName={u.displayName} avatarUrl={u.avatarUrl} size="small" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-tg-text">
                      {u.displayName || u.username}
                    </span>
                    <span className="block truncate text-[12px] text-tg-sub">@{u.username}</span>
                  </span>
                  <Icon name="ChevronRight" size={16} className="shrink-0 text-tg-sub" />
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </div>
    </div>
  );
}

// ── contacts sheet (people you follow / following you → tap to chat) ──

export function ContactsSheet({ onClose, onPick }: {
  onClose: () => void;
  onPick: (username: string, displayName: string) => void;
}) {
  const [tab, setTab] = useState<"following" | "followers">("following");
  const following = useFollowingQuery(tab === "following");
  const followers = useFollowersQuery(tab === "followers");
  const active = tab === "following" ? following : followers;
  const rows = active.data ?? [];
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Contacts">
      <button aria-label="Close contacts" onClick={onClose} className="absolute inset-0 cursor-default bg-black/60 animate-[tg-fade-in_0.15s_ease-out]" />
      <div className="tg relative max-h-[85dvh] w-full max-w-lg overflow-hidden rounded-t-2xl border border-tg-border bg-tg-bg sm:rounded-2xl animate-[tg-sheet-up_0.2s_cubic-bezier(.2,.8,.25,1)] sm:animate-[tg-pop-in_0.18s_cubic-bezier(.2,.8,.25,1)]">
        <div className="flex items-center gap-2 border-b border-tg-border px-4 py-3">
          <span className="text-sm font-bold text-tg-text">Contacts</span>
          <button onClick={onClose} aria-label="Close" className="ml-auto text-tg-sub hover:text-tg-text">
            <Icon name="Close" size={18} />
          </button>
        </div>
        <div className="flex gap-1 px-4 pt-3">
          {(["following", "followers"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`h-8 flex-1 rounded-lg text-[13px] font-bold capitalize ${
                tab === t ? "bg-[#18181b] text-[#fafafa] dark:bg-white dark:text-black" : "text-tg-sub hover:text-tg-text"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="max-h-[60dvh] overflow-y-auto p-2">
          {active.isLoading && (
            <div className="space-y-2 p-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-tg-hover" />
              ))}
            </div>
          )}
          {!active.isLoading && rows.length === 0 && (
            <p className="p-6 text-center text-sm text-tg-sub">
              {tab === "following" ? "You don't follow anyone yet. Find people from Explore." : "Nobody follows you yet."}
            </p>
          )}
          <ul className="space-y-1">
            {rows.map((u) => (
              <li key={u.username}>
                <button
                  onClick={() => onPick(u.username, u.displayName || u.username)}
                  className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-tg-hover"
                >
                  <Avatar username={u.username} displayName={u.displayName} avatarUrl={u.avatarUrl} size="small" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-tg-text">
                      {u.displayName || u.username}
                    </span>
                    <span className="block truncate text-[12px] text-tg-sub">@{u.username}</span>
                  </span>
                  <Icon name="ChevronRight" size={16} className="shrink-0 text-tg-sub" />
                </button>
              </li>
            ))}
          </ul>
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </div>
    </div>
  );
}

// ── group/channel creation sheet (POST /groups, POST /channels exist) ──

export function CreateSpaceSheet({ kind, onClose, onCreated }: {
  kind: "group" | "channel";
  onClose: () => void;
  onCreated: (slug: string) => void;
}) {
  const [name, setName] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const createGroup = useCreateGroupMutation();
  const createChannel = useCreateChannelMutation();
  const pending = createGroup.isPending || createChannel.isPending;

  const effectiveSlug = slugTouched ? slug : slugifyName(name);
  const canSubmit = name.trim().length > 0 && effectiveSlug.length > 0 && !pending;

  const submit = () => {
    if (!canSubmit) return;
    const input = {
      name: name.trim(),
      slug: effectiveSlug,
      description: description.trim() || undefined,
    };
    const opts = {
      onSuccess: (data: { slug: string }) => {
        onCreated(data.slug);
      },
    };
    if (kind === "group") createGroup.mutate(input, opts);
    else createChannel.mutate(input, opts);
  };

  const title = kind === "group" ? "New Group" : "New Channel";
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label={`Close ${title}`} onClick={onClose} className="absolute inset-0 cursor-default bg-black/60 animate-[tg-fade-in_0.15s_ease-out]" />
      <div className="tg relative w-full max-w-lg overflow-hidden rounded-t-2xl border border-tg-border bg-tg-bg p-4 sm:rounded-2xl animate-[tg-sheet-up_0.2s_cubic-bezier(.2,.8,.25,1)] sm:animate-[tg-pop-in_0.18s_cubic-bezier(.2,.8,.25,1)]">
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-tg-text">{title}</span>
          <button onClick={onClose} aria-label="Close" className="ml-auto text-tg-sub hover:text-tg-text">
            <Icon name="Close" size={18} />
          </button>
        </div>
        <div className="mt-3 space-y-2">
          <input
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={kind === "group" ? "Group name" : "Channel name"}
            maxLength={120}
            aria-label={kind === "group" ? "Group name" : "Channel name"}
            className="h-10 w-full rounded-xl border border-tg-border bg-transparent px-3 text-sm text-tg-text outline-none placeholder:text-tg-sub focus:border-tg-accent"
          />
          <div className="flex items-center gap-2">
            <span className="shrink-0 text-[13px] text-tg-sub">artemify /</span>
            <input
              value={effectiveSlug}
              onChange={(e) => {
                setSlugTouched(true);
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""));
              }}
              placeholder="slug"
              maxLength={60}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-label="URL slug"
              className="h-10 min-w-0 flex-1 rounded-xl border border-tg-border bg-transparent px-3 text-sm text-tg-text outline-none placeholder:text-tg-sub focus:border-tg-accent lowercase"
            />
          </div>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description (optional)"
            maxLength={500}
            rows={3}
            aria-label="Description"
            className="w-full resize-none rounded-xl border border-tg-border bg-transparent px-3 py-2 text-sm text-tg-text outline-none placeholder:text-tg-sub focus:border-tg-accent"
          />
          <button
            onClick={submit}
            disabled={!canSubmit}
            className="h-10 w-full rounded-xl bg-[#18181b] text-sm font-bold text-[#fafafa] dark:bg-white dark:text-black disabled:opacity-40"
          >
            {pending ? "Creating…" : `Create ${kind === "group" ? "group" : "channel"}`}
          </button>
          <p className="text-center text-[11px] text-tg-sub">You become the owner. Slug must be unique.</p>
        </div>
        <div className="h-[env(safe-area-inset-bottom)]" />
      </div>
    </div>
  );
}
