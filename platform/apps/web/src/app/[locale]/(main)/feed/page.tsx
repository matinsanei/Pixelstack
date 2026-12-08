"use client";

/**
 * Feed page — real data via React Query → /api/hub/social.
 * Right rail (me card, who-to-follow, groups) uses real session + API.
 */
import React from "react";
import { Link } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import { Composer, FeedList, WhoToFollowCard, SocialAvatar } from "@/features/social/Feed";
import { FeedPluginSlot } from "@/modules/social/FeedPluginSlot";
import { useGroupsQuery, useOwnProfileQuery } from "@/features/social/queries";

export default function FeedPage() {
  const me = useOwnProfileQuery();
  const groups = useGroupsQuery();

  return (
    <main dir="ltr" className="mx-auto max-w-6xl px-3 sm:px-4 pt-[68px] lg:pt-[80px] pb-28 lg:pb-8">
      {/* minmax(0,1fr): a plain `1fr` (and a template-less single-column
          grid) sizes tracks from the CONTENT min-content — one wide child
          (wide plugin, 508px screenshot) blows the track past the viewport
          and the whole page lays out at 510px on a 399px phone. Hard-capping
          the track at the container makes the column shrink-to-fit, and
          children (min-w-0 articles/sealed plugins) clamp inside it. */}
      <div className="grid min-w-0 gap-4 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="mx-auto w-full max-w-2xl space-y-3">
          <Composer />
          <FeedPluginSlot />
          <FeedList />
        </div>

        {/* Right rail (desktop): me + networking + groups */}
        <aside className="hidden lg:block space-y-3">
          {me.data ? (
            <div className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4 pr-2 hover:border-zinc-400 dark:hover:border-zinc-600">
              <Link href={`/u/${me.data.username}`} className="flex min-w-0 flex-1 items-center gap-3">
                <SocialAvatar
                  username={me.data.username}
                  displayName={me.data.displayName}
                  avatarUrl={me.data.avatarUrl}
                  size={44}
                />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">
                    {me.data.displayName || me.data.username}
                  </span>
                  <span className="block truncate text-[12px] text-zinc-400">
                    @{me.data.username} · View profile
                  </span>
                </span>
              </Link>
              {/* Dashboard entry — only discoverable place besides the mobile tab. */}
              <Link
                href="/dashboard"
                aria-label="Dashboard, orders and account settings"
                title="Dashboard"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-500 dark:hover:bg-white/5 dark:hover:text-white"
              >
                <Icon name="GearSix" size={18} />
              </Link>
            </div>
          ) : (
            <Link
              href="/auth/login"
              className="flex items-center gap-3 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4 hover:border-zinc-400 dark:hover:border-zinc-600"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-zinc-900 dark:bg-white text-lg font-bold text-white dark:text-black">
                <Icon name="User" size={20} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-bold text-zinc-900 dark:text-white">Sign in</span>
                <span className="block truncate text-[12px] text-zinc-400">Join the debate</span>
              </span>
            </Link>
          )}

          <WhoToFollowCard />

          {/* Groups — real from API */}
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-white">Groups</h2>
            {groups.isLoading && (
              <div className="mt-2 h-16 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />
            )}
            {!groups.isLoading && (!groups.data || groups.data.length === 0) && (
              <p className="mt-1 text-[12px] text-zinc-400">No groups yet.</p>
            )}
            <ul className="mt-2 space-y-2">
              {groups.data?.map((g) => (
                <li key={g.slug}>
                  <Link href={`/g/${g.slug}`} className="flex items-center justify-between gap-2 text-[13px] text-zinc-500 hover:text-zinc-900 dark:hover:text-white">
                    <span className="truncate font-semibold">{g.name}</span>
                    <span className="shrink-0 text-[12px] text-zinc-400">{g.memberCount.toLocaleString()}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
