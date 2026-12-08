"use client";

/**
 * Channel page — real data: channel card + subscribe/unsubscribe + broadcasts.
 * Broadcasts come from the channel-broadcasts endpoint (gRPC feed scoped by
 * channelSlug).
 */
import React from "react";
import { Link } from "@/i18n/navigation";
import { PostCard, SocialAvatar } from "@/features/social/Feed";
import {
  useChannelQuery,
  useChannelBroadcastsQuery,
  useSubscribeUnsubscribeMutation,
  useOwnProfileQuery,
} from "@/features/social/queries";
import {
  SpaceAvatarEditor,
  SpaceOpenChatButton,
  SpaceSettingsButton,
} from "../../messages/_thread/space-editor";

export default function ChannelPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = React.use(params);
  const { data: channel, isLoading, isError } = useChannelQuery(slug);
  const { data, isLoading: postsLoading, hasNextPage, fetchNextPage } =
    useChannelBroadcastsQuery(slug);
  const subscribe = useSubscribeUnsubscribeMutation();
  const me = useOwnProfileQuery();

  if (isLoading) {
    return (
      <main dir="ltr" className="mx-auto max-w-2xl px-3 pt-[68px] lg:pt-[80px] pb-28 lg:pb-8">
        <div className="h-32 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5" />
      </main>
    );
  }

  if (isError || !channel) {
    return (
      <main dir="ltr" className="mx-auto max-w-2xl px-3 pt-[68px] lg:pt-[80px] pb-28 lg:pb-8 text-center">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-10">
          <p className="font-bold text-zinc-900 dark:text-white">No such channel.</p>
          <Link href="/explore" className="mt-4 inline-block text-sm font-bold underline">
            Explore channels
          </Link>
        </div>
      </main>
    );
  }

  const posts = data?.pages.flatMap((p) => p.posts) ?? [];
  const canAct = !!me.data;
  const canManage = channel.myRole === "owner" || channel.myRole === "admin";
  const space = {
    slug: channel.slug,
    name: channel.name,
    description: channel.description,
    avatarUrl: channel.avatarUrl,
    myRole: channel.myRole,
  };

  return (
    <main dir="ltr" className="mx-auto max-w-2xl px-3 sm:px-4 pt-[68px] lg:pt-[80px] pb-28 lg:pb-8 space-y-3">
      {/* Channel card */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-[var(--color-surface-muted)] p-4">
        <div className="flex items-start gap-4">
          {canManage ? <SpaceAvatarEditor kind="channel" space={space} /> : (
            <SocialAvatar username={channel.slug} displayName={channel.name} avatarUrl={channel.avatarUrl} size={64} />
          )}
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-bold text-zinc-900 dark:text-white">{channel.name}</h1>
            <p className="text-[13px] text-zinc-400">
              @{channel.slug} · {channel.subscriberCount.toLocaleString()} subscribers
            </p>
            {channel.description && (
              <p className="mt-2 text-sm leading-6 text-zinc-700 dark:text-zinc-300">{channel.description}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <button
              onClick={() => subscribe.mutate({ slug, subscribing: !channel.isSubscribed })}
              className={`h-9 rounded-lg px-4 text-[13px] font-bold ${
                channel.isSubscribed
                  ? "border border-zinc-200 dark:border-zinc-700 text-zinc-500"
                  : "bg-zinc-900 dark:bg-white text-white dark:text-black"
              }`}
            >
              {channel.isSubscribed ? "Subscribed" : "Subscribe"}
            </button>
            <div className="flex items-center gap-2">
              {channel.isSubscribed && <SpaceOpenChatButton kind="channel" slug={channel.slug} />}
              {canManage && <SpaceSettingsButton kind="channel" space={space} />}
            </div>
          </div>
        </div>
      </div>

      {/* Broadcasts */}
      {postsLoading && (
        <div className="h-40 animate-pulse rounded-xl bg-zinc-100 dark:bg-white/5" />
      )}
      {!postsLoading && posts.length === 0 && (
        <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-8 text-center text-sm text-zinc-400">
          No broadcasts yet.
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
