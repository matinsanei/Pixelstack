"use client";

/**
 * Explore page — People tab uses real profile search, Groups and Channels
 * tabs list real spaces from /api/hub/social.
 */
import React, { useEffect, useState } from "react";
import { Link } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import { SocialAvatar } from "@/features/social/Feed";
import { TabPill } from "@/shared/ui/TabPill";
import { useChannelsQuery, useGroupsQuery, useSearchProfilesQuery } from "@/features/social/queries";

function PeopleTab() {
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");

  // Header search lands here as /explore?q=... — pick it up on mount.
  // Effect (not initializer): identical SSR/client first render, no hydration mismatch.
  useEffect(() => {
    try {
      const initial = new URLSearchParams(window.location.search).get("q") || "";
      if (initial) setQ(initial);
    } catch {
      /* non-browser render */
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading } = useSearchProfilesQuery(debounced);

  return (
    <div className="space-y-3">
      <div className="relative">
        <Icon name="Search" size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search people..."
          className="h-10 w-full rounded-full border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] pl-9 pr-3 text-sm outline-none placeholder:text-zinc-400 focus:border-zinc-400"
        />
      </div>

      {isLoading && debounced && (
        <div className="h-20 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
      )}

      {!debounced && (
        <p className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-sm text-zinc-400">
          Search by name or username to find people.
        </p>
      )}

      {debounced && !isLoading && (!data || data.length === 0) && (
        <p className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-sm text-zinc-400">
          No people match “{debounced}”.
        </p>
      )}

      <ul className="space-y-2">
        {data?.map((u) => (
          <li key={u.username}>
            <Link
              href={`/u/${u.username}`}
              className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-3"
            >
              <SocialAvatar username={u.username} displayName={u.displayName} avatarUrl={u.avatarUrl} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">
                  {u.displayName || u.username}
                </span>
                <span className="block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                  @{u.username} · {u.followers.toLocaleString()} followers
                </span>
              </span>
              <Icon name="ChevronRight" size={16} className="shrink-0 text-zinc-300" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function ExplorePage() {
  const [tab, setTab] = useState<"people" | "groups" | "channels">("people");

  return (
    <main dir="ltr" className="mx-auto w-full max-w-2xl px-3 sm:px-4 pt-[68px] lg:pt-[80px] space-y-3 pb-28 lg:pb-8">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-lg font-bold text-zinc-900 dark:text-white">Explore</h1>
      </div>

      <TabPill
        className="w-full"
        active={tab}
        onChange={(t) => setTab(t)}
        tabs={[
          { id: "people", label: "People" },
          { id: "groups", label: "Groups" },
          { id: "channels", label: "Channels" },
        ]}
      />

      {/* Keyed wrapper: replays the entry animation when the tab changes. */}
      <div key={tab} className="tab-swap">
        {tab === "people" && <PeopleTab />}
        {tab === "groups" && <GroupsTab />}
        {tab === "channels" && <ChannelsTab />}
      </div>
    </main>
  );
}

function GroupsTab() {
  const { data, isLoading } = useGroupsQuery();
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
        ))}
      </div>
    );
  }
  if (!data?.length) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-sm text-zinc-400">
        No groups yet. Create the first one from a group page.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {data.map((g) => (
        <li key={g.slug}>
          <Link
            href={`/g/${g.slug}`}
            className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-3"
          >
            <SocialAvatar username={g.slug} displayName={g.name} avatarUrl={g.avatarUrl} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">{g.name}</span>
              <span className="block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                {g.memberCount.toLocaleString()} members
              </span>
            </span>
            <Icon name="ChevronRight" size={16} className="shrink-0 text-zinc-300" />
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ChannelsTab() {
  const { data, isLoading } = useChannelsQuery();
  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-16 animate-pulse rounded-xl bg-zinc-100 dark:bg-zinc-800" />
        ))}
      </div>
    );
  }
  if (!data?.length) {
    return (
      <p className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-6 text-center text-sm text-zinc-400">
        No channels yet. Create the first one from a channel page.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {data.map((c) => (
        <li key={c.slug}>
          <Link
            href={`/c/${c.slug}`}
            className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-3"
          >
            <SocialAvatar username={c.slug} displayName={c.name} avatarUrl={c.avatarUrl} size={44} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">{c.name}</span>
              <span className="block truncate text-[12px] text-zinc-500 dark:text-zinc-400">
                {c.subscriberCount.toLocaleString()} subscribers
              </span>
            </span>
            <Icon name="ChevronRight" size={16} className="shrink-0 text-zinc-300" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
