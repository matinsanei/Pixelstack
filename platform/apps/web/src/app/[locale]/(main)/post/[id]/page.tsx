"use client";

/**
 * Post thread page — real post + real comment thread via React Query.
 * Comment composer posts to /api/hub/social/posts/:id/comments.
 */
import React, { useState } from "react";
import { Link } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import { PostCard, SocialAvatar, ACCENT } from "@/features/social/Feed";
import { MessageBody } from "@/features/social/message-body";
import {
  useCommentsQuery,
  useCreateCommentMutation,
  useOwnProfileQuery,
  usePostQuery,
  useVoteCommentMutation,
} from "@/features/social/queries";
import type { SocialComment } from "@/features/social/types";

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 60) return `${s}s`;
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

function CommentRow({ comment, postId }: { comment: SocialComment; postId: string }) {
  const vote = useVoteCommentMutation(postId);
  return (
    <div className="flex gap-2.5 pt-3">
      <SocialAvatar
        username={comment.authorUsername}
        displayName={comment.authorDisplayName}
        avatarUrl={comment.authorAvatarUrl}
        size={30}
      />
      <div className="min-w-0 flex-1 rounded-lg bg-zinc-100 dark:bg-white/5 px-3 py-2">
        <div className="flex items-baseline gap-1.5">
          <Link href={`/u/${comment.authorUsername}`} className="truncate text-[13px] font-bold text-zinc-900 dark:text-white hover:underline">
            {comment.authorDisplayName || comment.authorUsername}
          </Link>
          <span className="shrink-0 text-[11px] text-zinc-400">
            @{comment.authorUsername} · {timeAgo(comment.createdAt)}
          </span>
        </div>
        <p dir="auto" className="mt-0.5 whitespace-pre-wrap text-[13px] leading-6 text-zinc-700 dark:text-zinc-300">
          <MessageBody text={comment.body} />
        </p>
        <button
          onClick={() => vote.mutate({ commentId: comment.id })}
          className={`mt-1 flex items-center gap-1 text-[12px] font-semibold ${comment.hasVoted ? ACCENT : "text-zinc-400"}`}
        >
          <Icon name="ArrowUp" size={14} weight={comment.hasVoted ? "fill" : "regular"} />
          {comment.voteCount}
        </button>
      </div>
    </div>
  );
}

function CommentComposer({ postId }: { postId: string }) {
  const [body, setBody] = useState("");
  const create = useCreateCommentMutation(postId);
  const me = useOwnProfileQuery();

  const submit = () => {
    const trimmed = body.trim();
    if (!trimmed || create.isPending) return;
    create.mutate(trimmed, { onSuccess: () => setBody("") });
  };

  return (
    <div className="flex gap-2 pt-3">
      <SocialAvatar
        username={me.data?.username || "?"}
        displayName={me.data?.displayName}
        avatarUrl={me.data?.avatarUrl}
        size={30}
      />
      <input
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && submit()}
        placeholder={me.data ? "Join the debate..." : "Sign in to reply..."}
        disabled={!me.data || create.isPending}
        className="h-9 min-w-0 flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-transparent px-3 text-[13px] outline-none placeholder:text-zinc-400 focus:border-zinc-400 disabled:opacity-50"
      />
      <button
        onClick={submit}
        disabled={!body.trim() || create.isPending || !me.data}
        className="h-9 shrink-0 rounded-lg bg-zinc-900 dark:bg-white px-4 text-[13px] font-bold text-white dark:text-black disabled:opacity-40"
      >
        {create.isPending ? "…" : "Reply"}
      </button>
    </div>
  );
}

export default function PostPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const { data: post, isLoading, isError } = usePostQuery(id);
  const { data: thread, isLoading: threadLoading } = useCommentsQuery(id);

  if (isLoading) {
    return (
      <main dir="ltr" className="mx-auto w-full max-w-2xl px-3 sm:px-4 pb-28 lg:pb-8 pt-[68px] lg:pt-[80px]">
        <div className="h-48 animate-pulse rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black" />
      </main>
    );
  }

  if (isError || !post) {
    return (
      <main dir="ltr" className="mx-auto max-w-2xl px-3 pb-28 lg:pb-8 pt-[68px] lg:pt-[80px] text-center">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black p-10">
          <p className="font-bold text-zinc-900 dark:text-white">Post not found.</p>
          <Link href="/feed" className="mt-4 inline-block text-sm font-bold underline">
            Back to feed
          </Link>
        </div>
      </main>
    );
  }

  const comments = thread?.pages.flatMap((p) => p.comments) ?? [];

  return (
    <main dir="ltr" className="mx-auto w-full max-w-2xl px-3 sm:px-4 pb-28 sm:pb-6 pt-[68px] lg:pt-[80px] space-y-3">
      <Link href="/feed" className="inline-block text-[13px] font-bold text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200">
        ← Feed
      </Link>
      <PostCard post={post} />

      {/* Thread */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-black p-3 sm:p-4">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-white">
          {post.commentCount} {post.commentCount === 1 ? "reply" : "replies"}
        </h2>
        {threadLoading && (
          <div className="mt-3 h-20 animate-pulse rounded-lg bg-zinc-100 dark:bg-white/5" />
        )}
        {!threadLoading && comments.map((c) => (
          <CommentRow key={c.id} comment={c} postId={id} />
        ))}
        <CommentComposer postId={id} />
      </div>
    </main>
  );
}
