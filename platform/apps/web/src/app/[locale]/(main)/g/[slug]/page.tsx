"use client";

/**
 * Group page — real data: group card + join/leave + posts in the group.
 * Posts come from the group-posts endpoint (gRPC feed scoped by groupSlug).
 */
import React from "react";
import { Link } from "@/i18n/navigation";
import { PostCard, SocialAvatar } from "@/features/social/Feed";
import {
  useGroupQuery,
  useGroupPostsQuery,
  useJoinLeaveGroupMutation,
  useOwnProfileQuery,
} from "@/features/social/queries";
import {
  SpaceAvatarEditor,
  SpaceOpenChatButton,
  SpaceSettingsButton,
} from "../../messages/_thread/space-editor";

export default function GroupPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = React.use(params);
  const { data: group, isLoading, isError } = useGroupQuery(slug);
  const { data, isLoading: postsLoading, hasNextPage, fetchNextPage } =
    useGroupPostsQuery(slug);
  const joinLeave = useJoinLeaveGroupMutation();
  const me = useOwnProfileQuery();

  if (isLoading) {
    return (
      <main dir="ltr" className="mx-auto max-w-2xl px-3 pt-[68px] lg:pt-[80px] pb-28 lg:pb-8">
        <div className="h-32 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5" />
      </main>
    );
  }

  if (isError || !group) {
    return (
      <main dir="ltr" className="mx-auto max-w-2xl px-3 pt-[68px] lg:pt-[80px] pb-28 lg:pb-8 text-center">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-10">
          <p className="font-bold text-zinc-900 dark:text-white">No such group.</p>
          <Link href="/explore" className="mt-4 inline-block text-sm font-bold underline">
            Explore groups
          </Link>
        </div>
      </main>
    );
  }

  const posts = data?.pages.flatMap((p) => p.posts) ?? [];
  const canAct = !!me.data;
  const canManageGroup = group.myRole === "owner" || group.myRole === "admin";
  const space = {
    slug: group.slug,
    name: group.name,
    description: group.description,
    avatarUrl: group.avatarUrl,
    myRole: group.myRole,
  };

  return (
    <main dir="ltr" className="mx-auto max-w-2xl px-3 sm:px-4 pt-[68px] lg:pt-[80px] pb-28 lg:pb-8 space-y-3">
      {/* Group card */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4">
        <div className="flex items-start gap-4">
          {canManageGroup ? <SpaceAvatarEditor kind="group" space={space} /> : (
            <SocialAvatar username={group.slug} displayName={group.name} avatarUrl={group.avatarUrl} size={64} />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-zinc-900 dark:text-white">{group.name}</h1>
            <p className="text-[13px] text-zinc-400">@{group.slug} · {group.memberCount.toLocaleString()} members</p>
            {group.description && (
              <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">{group.description}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <button
              onClick={() => joinLeave.mutate({ slug, joining: !group.isMember })}
              className={`h-9 rounded-lg px-4 text-[13px] font-bold ${
                group.isMember
                  ? "border border-zinc-200 dark:border-zinc-700 text-zinc-500"
                  : "bg-zinc-900 dark:bg-white text-white dark:text-black"
              }`}
            >
              {group.isMember ? "Joined" : "Join"}
            </button>
            <div className="flex items-center gap-2">
              {group.isMember && <SpaceOpenChatButton kind="group" slug={group.slug} />}
              {canManageGroup && <SpaceSettingsButton kind="group" space={space} />}
            </div>
          </div>
        </div>
      </div>

      {/* Posts */}
      {postsLoading && (
        <div className="h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5" />
      )}
      {!postsLoading && posts.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center text-sm text-zinc-400">
          No posts in this group yet.
        </div>
      )}
      {posts.map((p) => (
        <PostCard key={p.id} post={p} />
      ))}
      {hasNextPage && (
        <button
          onClick={() => fetchNextPage()}
          className="w-full h-10 rounded-lg border border-zinc-200 dark:border-zinc-800 text-sm font-bold text-zinc-500 hover:bg-zinc-50 dark:hover:bg-white/5"
        >
          Load more
        </button>
      )}
    </main>
  );
}
