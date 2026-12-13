"use client";

/**
 * React Query hooks for the social graph.
 * Optimistic updates on vote/follow — instant UI feedback, server is source
 * of truth, on error we roll back via onSettled + invalidate.
 */
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/core/providers/AuthContext";
import { rtClient, rtIsLive } from "./realtime-client";
import * as social from "./social.api.service";
import type {
  CommentsPage,
  FeedPage,
  FeedSort,
  OwnSocialProfile,
  RoomEntry,
  RoomThreadPage,
  SocialChannel,
  SocialComment,
  SocialConversation,
  SocialGroup,
  SocialMessage,
  SocialPost,
  SocialProfile,
  ThreadPage,
} from "./types";

import type { SpaceMember } from "./social.api.service";

// ── query keys ──────────────────────────────────────────────────────────

export const socialKeys = {
  feed: (sort: FeedSort, author?: string, group?: string) =>
    ["social", "feed", sort, author ?? "", group ?? ""] as const,
  post: (id: string) => ["social", "post", id] as const,
  comments: (postId: string) => ["social", "comments", postId] as const,
  profile: (username: string) => ["social", "profile", username] as const,
  whoToFollow: ["social", "who-to-follow"] as const,
  search: (q: string) => ["social", "search", q] as const,
  me: ["social", "me"] as const,
  savedIds: ["social", "saved-ids"] as const,
  groups: ["social", "groups"] as const,
  group: (slug: string) => ["social", "group", slug] as const,
  groupPosts: (slug: string) => ["social", "group-posts", slug] as const,
  channels: ["social", "channels"] as const,
  channel: (slug: string) => ["social", "channel", slug] as const,
  channelBroadcasts: (slug: string) => ["social", "channel-broadcasts", slug] as const,
  conversations: ["social", "conversations"] as const,
  rooms: ["social", "rooms"] as const,
  roomThread: (room: string) => ["social", "roomThread", room] as const,
  following: ["social", "following"] as const,
  followers: ["social", "followers"] as const,
  thread: (username: string) => ["social", "thread", username] as const,
  savedMessages: ["social", "saved-messages"] as const,
  mutedUsernames: ["social", "muted-usernames"] as const,
  blockedUsernames: ["social", "blocked-usernames"] as const,
};

// ── queries ─────────────────────────────────────────────────────────────

export function useFeedQuery(sort: FeedSort = "new", author?: string, group?: string) {
  return useInfiniteQuery<FeedPage>({
    queryKey: socialKeys.feed(sort, author, group),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      social.fetchFeed({ sort, cursor: pageParam as string | undefined, author, group }),
    getNextPageParam: (lastPage) =>
      lastPage.nextCursor ? lastPage.nextCursor : undefined,
  });
}

export function usePostQuery(id: string) {
  return useQuery<SocialPost>({
    queryKey: socialKeys.post(id),
    queryFn: () => social.fetchPost(id),
    enabled: !!id,
  });
}

export function useCommentsQuery(postId: string) {
  return useInfiniteQuery<CommentsPage>({
    queryKey: socialKeys.comments(postId),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      social.fetchComments(postId, pageParam as string | undefined),
    getNextPageParam: (lastPage) =>
      lastPage.nextCursor ? lastPage.nextCursor : undefined,
    enabled: !!postId,
  });
}

export function useProfileQuery(username: string) {
  return useQuery<SocialProfile>({
    queryKey: socialKeys.profile(username),
    queryFn: () => social.fetchProfile(username),
    enabled: !!username,
  });
}

export function useWhoToFollowQuery(enabled = true) {
  return useQuery<SocialProfile[]>({
    queryKey: socialKeys.whoToFollow,
    queryFn: () => social.fetchWhoToFollow(),
    enabled,
    staleTime: 60_000,
  });
}

export function useFollowListQuery(
  mode: "followers" | "following",
  username?: string,
  opts?: { enabled?: boolean },
) {
  // Session-gated: the share-sheet fires this for the signed-in user's
  // following list; guests hitting it = guaranteed 401 + red console noise.
  // Public profile follow-lists (username provided) stay open to guests.
  const { user } = useAuth();
  return useQuery<social.FollowCard[]>({
    queryKey: ["social", "follow-list", mode, username ?? ""],
    queryFn: () =>
      mode === "followers"
        ? social.fetchFollowers(username)
        : social.fetchFollowing(username),
    enabled: (opts?.enabled ?? true) && (!!username || !!user),
    staleTime: 30_000,
  });
}

export function useSearchProfilesQuery(q: string) {
  return useQuery<SocialProfile[]>({
    queryKey: socialKeys.search(q),
    queryFn: () => social.searchProfiles(q),
    enabled: q.trim().length > 0,
  });
}

export function useOwnProfileQuery() {
  // Session-gated: firing /me with no session is a guaranteed 401, and the
  // browser prints every 401 as a console error. Logged-out surfaces render
  // their signed-out state from AuthContext (user == null), not from here.
  // (Logout is a full navigation, so no stale profile survives it.)
  const { user } = useAuth();
  return useQuery<OwnSocialProfile | null>({
    queryKey: socialKeys.me,
    queryFn: () => social.fetchOwnProfile(),
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
  });
}

// ── mutations (optimistic where it matters) ─────────────────────────────

export function useCreatePostMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: social.createPost,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["social", "feed"] });
      toast.success("Posted.");
    },
    onError: (e: Error) => toast.error(e.message || "Could not post."),
  });
}

export function useVotePostMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ postId }: { postId: string }) => social.togglePostVote(postId),
    // Optimistic: flip hasVoted and bump/decrement voteCount immediately.
    onMutate: async ({ postId }) => {
      await qc.cancelQueries({ queryKey: socialKeys.post(postId) });
      await qc.cancelQueries({ queryKey: ["social", "feed"] });

      const snapshots: Array<() => void> = [];

      // Patch the single post if cached.
      const prevPost = qc.getQueryData<SocialPost>(socialKeys.post(postId));
      if (prevPost) {
        const next: SocialPost = {
          ...prevPost,
          hasVoted: !prevPost.hasVoted,
          voteCount: prevPost.voteCount + (prevPost.hasVoted ? -1 : 1),
        };
        qc.setQueryData(socialKeys.post(postId), next);
        snapshots.push(() => qc.setQueryData(socialKeys.post(postId), prevPost));
      }

      // Patch every cached feed query (main, author, or group) exactly once.
      for (const [key, data] of qc.getQueriesData<{ pages: FeedPage[] }>({
        queryKey: ["social", "feed"],
      })) {
        if (!data?.pages) continue;
        const prev = JSON.parse(JSON.stringify(data));
        const pages = data.pages.map((page) => ({
          ...page,
          posts: page.posts.map((p) =>
            p.id === postId
              ? {
                  ...p,
                  hasVoted: !p.hasVoted,
                  voteCount: p.voteCount + (p.hasVoted ? -1 : 1),
                }
              : p,
          ),
        }));
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (qc.setQueryData as any)(key, { ...data, pages });
        snapshots.push(() => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          (qc.setQueryData as any)(key, prev);
        });
      }

      return { snapshots };
    },
    onError: (_e, { postId }, ctx) => {
      ctx?.snapshots?.forEach((undo) => undo());
      toast.error("Vote failed.");
    },
    onSettled: (_d, _e, { postId }) => {
      qc.invalidateQueries({ queryKey: socialKeys.post(postId) });
      qc.invalidateQueries({ queryKey: ["social", "feed"] });
    },
  });
}

export function useSavedIdsQuery() {
  // Session-gated like useOwnProfileQuery: no session → no fetch, no 401
  // noise. Viewer-private state merges client-side into feed cards.
  const { user } = useAuth();
  return useQuery<string[]>({
    queryKey: socialKeys.savedIds,
    queryFn: social.fetchSavedIds,
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
  });
}

export function useToggleSaveMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ postId }: { postId: string }) => social.togglePostSave(postId),
    // Optimistic: flip membership in the cached id list immediately.
    onMutate: async ({ postId }) => {
      await qc.cancelQueries({ queryKey: socialKeys.savedIds });
      const prev = qc.getQueryData<string[]>(socialKeys.savedIds);
      const next = prev?.includes(postId)
        ? prev.filter((id) => id !== postId)
        : [...(prev ?? []), postId];
      qc.setQueryData<string[]>(socialKeys.savedIds, next);
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(socialKeys.savedIds, ctx.prev);
      toast.error("Save failed.");
    },
    onSettled: () => {
      qc.invalidateQueries({ queryKey: socialKeys.savedIds });
    },
  });
}

export function useDeletePostMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: social.deletePost,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["social", "feed"] });
      toast.success("Post deleted.");
    },
    onError: () => toast.error("Could not delete post."),
  });
}

export function useCreateCommentMutation(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: string) => social.createComment(postId, body),
    onSuccess: (comment: SocialComment) => {
      // Optimistic append: the reply lands inline WITHOUT a refetch cycle
      // (the old invalidate threw the open card into a visible refetch).
      const prev = qc.getQueryData<{ pages: CommentsPage[]; pageParams: unknown[] }>(
        socialKeys.comments(postId),
      );
      if (prev?.pages?.length) {
        const pages = prev.pages.map((p, i) =>
          i === prev.pages.length - 1 ? { ...p, comments: [...p.comments, comment] } : p,
        );
        qc.setQueryData(socialKeys.comments(postId), { ...prev, pages });
      } else {
        qc.invalidateQueries({ queryKey: socialKeys.comments(postId) });
      }
      qc.invalidateQueries({ queryKey: socialKeys.post(postId), exact: true });
    },
    onError: () => toast.error("Could not post comment."),
  });
}

export function useVoteCommentMutation(postId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ commentId }: { commentId: string }) =>
      social.toggleCommentVote(commentId),
    onMutate: async ({ commentId }) => {
      await qc.cancelQueries({ queryKey: socialKeys.comments(postId) });
      const prev = qc.getQueryData<{ pages: CommentsPage[] }>(
        socialKeys.comments(postId),
      );
      if (prev) {
        const pages = prev.pages.map((page) => ({
          ...page,
          comments: page.comments.map((c) =>
            c.id === commentId
              ? {
                  ...c,
                  hasVoted: !c.hasVoted,
                  voteCount: c.voteCount + (c.hasVoted ? -1 : 1),
                }
              : c,
          ),
        }));
        qc.setQueryData(socialKeys.comments(postId), { ...prev, pages });
      }
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(socialKeys.comments(postId), ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: socialKeys.comments(postId) }),
  });
}

export function useFollowMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ username, following }: { username: string; following: boolean }) =>
      following ? social.unfollowUser(username) : social.followUser(username),
    onMutate: async ({ username, following }) => {
      // Optimistically flip isFollowing + counts on the profile query.
      await qc.cancelQueries({ queryKey: socialKeys.profile(username) });
      const prev = qc.getQueryData<SocialProfile>(socialKeys.profile(username));
      if (prev) {
        qc.setQueryData<SocialProfile>(socialKeys.profile(username), {
          ...prev,
          isFollowing: !following,
          followers: prev.followers + (following ? -1 : 1),
        });
      }
      return { prev };
    },
    onError: (_e, { username }, ctx) => {
      if (ctx?.prev) qc.setQueryData(socialKeys.profile(username), ctx.prev);
      toast.error("Follow failed.");
    },
    onSettled: (_d, _e, { username }) => {
      qc.invalidateQueries({ queryKey: socialKeys.profile(username) });
      qc.invalidateQueries({ queryKey: socialKeys.whoToFollow });
      qc.invalidateQueries({ queryKey: socialKeys.me });
    },
  });
}

// ── groups ──────────────────────────────────────────────────────────────

export function useCreateGroupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; slug?: string; description?: string }) =>
      social.createGroup(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: socialKeys.groups });
      toast.success("Group created.");
    },
    onError: (error: unknown) => {
      const msg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Could not create group.");
    },
  });
}

export function useCreateChannelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: { name: string; slug?: string; description?: string }) =>
      social.createChannel(input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: socialKeys.channels });
      toast.success("Channel created.");
    },
    onError: (error: unknown) => {
      const msg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Could not create channel.");
    },
  });
}

export function useFollowingQuery(enabled = true) {
  return useQuery({
    queryKey: socialKeys.following,
    queryFn: () => social.fetchFollowing(),
    enabled,
    staleTime: 60_000,
  });
}

export function useFollowersQuery(enabled = true) {
  return useQuery({
    queryKey: socialKeys.followers,
    queryFn: () => social.fetchFollowers(),
    enabled,
    staleTime: 60_000,
  });
}

export function useGroupsQuery() {
  return useQuery<SocialGroup[]>({
    queryKey: socialKeys.groups,
    queryFn: () => social.fetchGroups(),
    staleTime: 60_000,
  });
}

export function useGroupQuery(slug: string) {
  return useQuery<SocialGroup>({
    queryKey: socialKeys.group(slug),
    queryFn: () => social.fetchGroup(slug),
    enabled: !!slug,
  });
}

export function useGroupPostsQuery(slug: string) {
  return useInfiniteQuery<FeedPage>({
    queryKey: socialKeys.groupPosts(slug),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      social.fetchGroupPosts(slug, pageParam as string | undefined),
    getNextPageParam: (lastPage) =>
      lastPage.nextCursor ? lastPage.nextCursor : undefined,
    enabled: !!slug,
  });
}

export function useJoinLeaveGroupMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, joining }: { slug: string; joining: boolean }) =>
      joining ? social.joinGroup(slug) : social.leaveGroup(slug),
    onSuccess: (_d, { slug }) => {
      qc.invalidateQueries({ queryKey: socialKeys.group(slug) });
      qc.invalidateQueries({ queryKey: socialKeys.groups });
    },
  });
}

// ── channels ────────────────────────────────────────────────────────────

export function useChannelsQuery() {
  return useQuery<SocialChannel[]>({
    queryKey: socialKeys.channels,
    queryFn: () => social.fetchChannels(),
    staleTime: 60_000,
  });
}

export function useChannelQuery(slug: string) {
  return useQuery<SocialChannel>({
    queryKey: socialKeys.channel(slug),
    queryFn: () => social.fetchChannel(slug),
    enabled: !!slug,
  });
}

export function useChannelBroadcastsQuery(slug: string) {
  return useInfiniteQuery<FeedPage>({
    queryKey: socialKeys.channelBroadcasts(slug),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      social.fetchChannelBroadcasts(slug, pageParam as string | undefined),
    getNextPageParam: (lastPage) =>
      lastPage.nextCursor ? lastPage.nextCursor : undefined,
    enabled: !!slug,
  });
}

export function useSubscribeUnsubscribeMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ slug, subscribing }: { slug: string; subscribing: boolean }) =>
      subscribing ? social.subscribeChannel(slug) : social.unsubscribeChannel(slug),
    onSuccess: (_d, { slug }) => {
      qc.invalidateQueries({ queryKey: socialKeys.channel(slug) });
      qc.invalidateQueries({ queryKey: socialKeys.channels });
    },
  });
}

// ── space settings (channel/group cards: avatar, name, description) ─────

/** One edit hook per space kind. Avatar swaps arrive as a PATCH with the
 * media URL from uploadSpaceAvatar; the server enforces owner/admin. */
export function useUpdateSpaceMutation(
  kind: "channel" | "group",
  slug: string,
) {
  const qc = useQueryClient();
  return useMutation<
    SocialChannel | SocialGroup,
    Error,
    { name?: string; description?: string; avatarUrl?: string }
  >({
    mutationFn: (patch) =>
      kind === "channel" ? social.updateChannel(slug, patch) : social.updateGroup(slug, patch),
    onSuccess: (space) => {
      if (kind === "channel") {
        qc.setQueryData(socialKeys.channel(slug), space);
        qc.invalidateQueries({ queryKey: socialKeys.channels });
        qc.invalidateQueries({ queryKey: socialKeys.rooms });
      } else {
        qc.setQueryData(socialKeys.group(slug), space);
        qc.invalidateQueries({ queryKey: socialKeys.groups });
        qc.invalidateQueries({ queryKey: socialKeys.rooms });
      }
      toast.success("Space updated.");
    },
    onError: (error: unknown) => {
      const msg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Could not update the space.");
    },
  });
}

/** Upload + patch in one motion: crop pipeline lives server-side. */
/** Members roster (members-only server-side; managers act on it). */
export function useSpaceMembersQuery(kind: "channel" | "group", slug: string, enabled = true) {
  return useQuery<SpaceMember[]>({
    queryKey: ["social", "space-members", kind, slug],
    queryFn: () => social.fetchSpaceMembers(kind, slug),
    enabled: enabled && !!slug,
    staleTime: 20_000,
  });
}

export function useSpaceMemberKickMutation(kind: "channel" | "group", slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => social.removeSpaceMember(kind, slug, username),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["social", "space-members", kind, slug] });
      if (kind === "channel") {
        qc.invalidateQueries({ queryKey: socialKeys.channel(slug) });
        qc.invalidateQueries({ queryKey: socialKeys.channels });
      } else {
        qc.invalidateQueries({ queryKey: socialKeys.group(slug) });
        qc.invalidateQueries({ queryKey: socialKeys.groups });
      }
      toast.success("Member removed.");
    },
    onError: (error: unknown) => {
      const msg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Could not remove member.");
    },
  });
}

export function useSpaceMemberRoleMutation(kind: "channel" | "group", slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ username, role }: { username: string; role: string }) =>
      social.setSpaceMemberRole(kind, slug, username, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["social", "space-members", kind, slug] });
      toast.success("Role updated.");
    },
    onError: (error: unknown) => {
      const msg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Could not update role.");
    },
  });
}

/** Upload + patch in one motion: crop pipeline lives server-side. */
export function useSpaceAvatarMutation(kind: "channel" | "group", slug: string) {
  const qc = useQueryClient();
  return useMutation<SocialChannel | SocialGroup, Error, File>({
    mutationFn: async (file: File) => {
      const url = await social.uploadSpaceAvatar(file);
      return kind === "channel"
        ? social.updateChannel(slug, { avatarUrl: url })
        : social.updateGroup(slug, { avatarUrl: url });
    },
    onSuccess: (space) => {
      if (kind === "channel") {
        qc.setQueryData(socialKeys.channel(slug), space);
        qc.invalidateQueries({ queryKey: socialKeys.channels });
        qc.invalidateQueries({ queryKey: socialKeys.rooms });
      } else {
        qc.setQueryData(socialKeys.group(slug), space);
        qc.invalidateQueries({ queryKey: socialKeys.groups });
        qc.invalidateQueries({ queryKey: socialKeys.rooms });
      }
      toast.success("Photo updated.");
    },
    onError: (error: unknown) => {
      const msg = (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Could not upload photo.");
    },
  });
}

// ── direct messages ─────────────────────────────────────────────────────

export function useConversationsQuery(enabled = true) {
  return useQuery<SocialConversation[]>({
    queryKey: socialKeys.conversations,
    queryFn: () => social.fetchConversations(),
    enabled,
    staleTime: 15_000,
    // Badges/unread on the chat list go stale otherwise (no WS push yet —
    // the open thread polls faster below). Paused automatically in
    // background tabs (refetchIntervalInBackground defaults false).
    // When the realtime socket is live, push patches this cache directly
    // (messages-page onFrame: msg/typing/read/reaction) — no polling.
    refetchInterval: () => (rtIsLive() ? false : 5_000),
  });
}

export function useThreadQuery(username: string) {
  return useInfiniteQuery<ThreadPage>({
    queryKey: socialKeys.thread(username),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      social.fetchThread(username, pageParam as string | undefined, 50),
    // Older chunk starts before the oldest message we hold.
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.messages.length > 0
        ? lastPage.messages[0].createdAt
        : undefined,
    enabled: !!username,
    // Transient blips (deploy green zones, 15s cache-invalidate races) must
    // not flip the whole thread into the "Couldn't load" screen: quick
    // in-band retries smooth them out; the error state only surfaces after
    // restries are exhausted AND there is no data to keep showing.
    retry: 2,
    retryDelay: 500,
    // Delivery cadence without a socket: the receiver learns about new
    // messages on this poll. 2.5s while the tab is visible (background
    // tabs auto-pause), instant refetch on window focus. When the
    // realtime WS is live, push patches the cache directly (onFrame) and
    // polling stops entirely — the poll exists only to substitute for a
    // dead socket.
    refetchInterval: () => (rtIsLive() ? false : 2_500),
    refetchOnWindowFocus: true,
  });
}

export interface SendMessageInput {
  body: string;
  clientId?: string;
  /** Temp id of a failed bubble being retried (reuse, don't append). */
  replaceId?: string;
}

export function useSendMessageMutation(username: string) {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: string | SendMessageInput) => {
      const { body, clientId } =
        typeof input === "string" ? { body: input, clientId: undefined } : input;
      const id = clientId || crypto.randomUUID();
      const reqId = `q-${id}`;
      // Layer 1 — socket send (no HTTP round-trip, no REST rate budget):
      // SendAck resolves with the canonical Msg ~instantly when live.
      const socketSend = rtIsLive() ? rtClient.sendText(username, body, id, reqId) : null;
      if (socketSend) {
        return socketSend.then(
          (rt) => ({
            // Explicit SocialMessage mapping: RtMsg ≠ SocialMessage. The
            // senderId field is LOCAL-only ("me") — a bare cast left it
            // undefined and the swapped bubble would render as the
            // partner's message.
            id: rt.id,
            senderId: "me" as const,
            body: rt.body,
            url: rt.url || undefined,
            thumbUrl: rt.thumbUrl || undefined,
            spoiler: rt.spoiler,
            edited: rt.edited,
            durationMs: rt.durationMs || undefined,
            createdAt: new Date(rt.createdAtMs).toISOString(),
            clientId: rt.clientId || undefined,
            // reactions: field 12 of Msg is skipped in readMsg — the
            // immediate fuller refetch (case "msg" invalidation)
            // brings them in.
          }),
          // Layer 2 — on ANY socket-send failure (ack timeout, 429 bucket,
          // 404 target, reconnect-cut) defer to the REST ladder below.
          () => social.withSendRetries(() => social.sendMessage(username, body, id)),
        );
      }
      // Layer 2 — weak-network ladder: transient failures (dropped radio,
      // 5xx, 429) retry 3× inside the request so the user rarely sees a
      // failure at all.
      return social.withSendRetries(() => social.sendMessage(username, body, id));
    },
    // Telegram-style optimistic send: temp id (never collides with server
    // uuids) → pending bubble instantly → swap on ack → failed row with
    // retry on error. No rollback-delete flicker.
    // Enterprise identity rule: pages[0] is the NEWEST chunk (initial fetch
    // is latest-50, older chunks append after), so the temp belongs at the
    // end of pages[0] — appending to the last page buried it mid-history
    // on multi-page threads.
    onMutate: async (input) => {
      const { body, clientId, replaceId } =
        typeof input === "string"
          ? { body: input, clientId: undefined, replaceId: undefined }
          : input;
      await qc.cancelQueries({ queryKey: socialKeys.thread(username) });
      const key = socialKeys.thread(username);
      const prev = qc.getQueryData<{ pages: ThreadPage[] }>(key);

      const tempId =
        replaceId ??
        `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const temp: SocialMessage = {
        id: tempId,
        senderId: "me",
        body,
        createdAt: new Date().toISOString(),
        status: "sending",
        clientId,
      };

      if (prev?.pages?.length) {
        const pages = prev.pages.map((p, i) =>
          i === 0
            ? replaceId
              ? {
                  ...p,
                  messages: p.messages.map((m) =>
                    m.id === replaceId ? { ...m, status: "sending" as const } : m,
                  ),
                }
              : { ...p, messages: [...p.messages, temp] }
            : p,
        );
        qc.setQueryData(key, { ...prev, pages });
      }
      return { prev, tempId, clientId, t0: Date.now() };
    },
    onSuccess: (serverMsg, _input, ctx) => {
      // Send-ack telemetry: tap-to-ack latency on the SENDER side.
      if (ctx?.t0) console.info(`[rt] send-ack ${Date.now() - ctx.t0}ms`);
      // Swap temp → server row. Match by tempId OR clientId: if a poll
      // slipped in between mutate and ack, the temp may already be gone
      // (then the server row is already there — replace it with the
      // canonical ack all the same) or a lagging snapshot may still carry
      // it (then this collapses the pair). Either order converges to one.
      const key = socialKeys.thread(username);
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((m) =>
            m.id === ctx?.tempId ||
            (ctx?.clientId != null && m.clientId != null && m.clientId === ctx.clientId)
              ? { ...serverMsg }
              : m,
          ),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      qc.invalidateQueries({ queryKey: socialKeys.conversations });
    },
    onError: (_e, _input, ctx) => {
      // Keep the bubble, mark failed — retry reuses the SAME clientId so
      // the server dedupes instead of duplicating (weak-network safe).
      // Text sends ALSO land in the rt-outbox: when the browser reports
      // `online` again they auto-flush (same clientId → dedupe) and the
      // failed bubble converges in place via the thread cache refresh.
      if (!ctx?.tempId) return;
      const key = socialKeys.thread(username);
      const data = qc.getQueryData<{ pages: ThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((m) =>
            m.id === ctx.tempId ? { ...m, status: "failed" as const } : m,
          ),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      const payload =
        typeof _input === "string"
          ? { username, body: _input, clientId: ctx.clientId ?? "" }
          : { username, body: _input.body, clientId: ctx.clientId ?? "" };
      if (payload.body) social.enqueueFailedSend(payload);
    },
  });
  const normalize = (input: string | SendMessageInput): SendMessageInput =>
    typeof input === "string"
      ? { body: input, clientId: crypto.randomUUID() }
      : { ...input, clientId: input.clientId || crypto.randomUUID() };
  return {
    ...mutation,
    mutate: (
      input: string | SendMessageInput,
      options?: Parameters<typeof mutation.mutate>[1],
    ) => mutation.mutate(normalize(input), options),
    mutateAsync: (
      input: string | SendMessageInput,
      options?: Parameters<typeof mutation.mutateAsync>[1],
    ) => mutation.mutateAsync(normalize(input), options),
  };
}

// ── saved messages / thread settings / profile ────────────────────────

export function useSavedMessagesQuery(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: socialKeys.savedMessages,
    queryFn: () => social.fetchSavedMessages(),
    enabled: enabled && !!user,
    staleTime: 30_000,
    retry: false,
  });
}

export function useToggleMessageSaveMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (messageId: string) => social.toggleMessageSave(messageId),
    onSuccess: (saved) => {
      qc.invalidateQueries({ queryKey: socialKeys.savedMessages });
      toast.success(saved ? "Saved to Saved Messages." : "Removed from Saved Messages.");
    },
    onError: () => toast.error("Could not save message."),
  });
}

export function useMutedUsernamesQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: socialKeys.mutedUsernames,
    queryFn: () => social.fetchMutedUsernames(),
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
  });
}

export function useBlockedUsernamesQuery() {
  const { user } = useAuth();
  return useQuery({
    queryKey: socialKeys.blockedUsernames,
    queryFn: () => social.fetchBlockedUsernames(),
    enabled: !!user,
    staleTime: 60_000,
    retry: false,
  });
}

function refreshThreadFlags(qc: ReturnType<typeof useQueryClient>, username: string) {
  qc.invalidateQueries({ queryKey: socialKeys.thread(username) });
  qc.invalidateQueries({ queryKey: socialKeys.conversations });
  qc.invalidateQueries({ queryKey: socialKeys.mutedUsernames });
  qc.invalidateQueries({ queryKey: socialKeys.blockedUsernames });
}

export function useMuteMutation(username: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (muted: boolean) => social.setThreadMuted(username, muted),
    onSuccess: (_d, muted) => {
      refreshThreadFlags(qc, username);
      toast.success(muted ? "Notifications muted." : "Notifications enabled.");
    },
    onError: () => toast.error("Could not change mute setting."),
  });
}

export function useBlockMutation(username: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (blocked: boolean) => social.setThreadBlocked(username, blocked),
    onSuccess: (_d, blocked) => {
      refreshThreadFlags(qc, username);
      toast.success(blocked ? "User blocked." : "User unblocked.");
    },
    onError: () => toast.error("Could not change block setting."),
  });
}

export function useClearHistoryMutation(username: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => social.clearThreadHistory(username),
    onSuccess: (deleted) => {
      refreshThreadFlags(qc, username);
      toast.success(deleted ? `Cleared ${deleted} messages.` : "History already empty.");
    },
    onError: () => toast.error("Could not clear history."),
  });
}

export function useUpdateProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: { bio?: string; displayName?: string; birthDate?: string }) =>
      social.updateMyProfile(patch),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: socialKeys.me });
      toast.success("Profile updated.");
    },
    onError: () => toast.error("Could not update profile."),
  });
}

export function useUploadAvatarMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => social.uploadAvatar(file),
    onSuccess: (profile) => {
      qc.invalidateQueries({ queryKey: socialKeys.me });
      qc.invalidateQueries({ queryKey: socialKeys.profile(profile.username) });
      toast.success("Profile photo updated.");
    },
    onError: () => toast.error("Could not upload photo."),
  });
}

export function useUploadCoverMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => social.uploadCover(file),
    onSuccess: (profile) => {
      qc.invalidateQueries({ queryKey: socialKeys.me });
      qc.invalidateQueries({ queryKey: socialKeys.profile(profile.username) });
      toast.success("Profile cover updated.");
    },
    onError: (error: unknown) => {
      const msg =
        (error as { response?: { data?: { error?: string } } })?.response?.data?.error;
      toast.error(msg || "Could not upload cover.");
    },
  });
}

export function useClearCoverMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => social.clearCover(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: socialKeys.me });
      qc.invalidateQueries({ queryKey: ["social", "profile"] });
      toast.success("Cover removed.");
    },
    onError: () => toast.error("Could not remove cover."),
  });
}

export function useChangeUsernameMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (username: string) => social.changeUsername(username),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: socialKeys.me });
      qc.invalidateQueries({ queryKey: ["social", "profile"] });
      toast.success(`Username changed to @${data.profile.username}.`);
    },
    onError: (error: unknown) => {
      const data = (error as { response?: { data?: { error?: string; code?: string; retryAfterDays?: number } } })?.response?.data;
      toast.error(data?.error || "Could not change username.");
    },
  });
}

// ── Room chats (group / channel threads) ───────────────────────────────

/** Chat-list rooms: my groups + channels with newest-message preview. */
export function useRoomsQuery(enabled = true) {
  const { user } = useAuth();
  return useQuery({
    queryKey: socialKeys.rooms,
    queryFn: () => social.fetchRooms(),
    enabled: enabled && !!user,
    staleTime: 15_000,
  });
}

export function useRoomThreadQuery(room: string) {
  return useInfiniteQuery<RoomThreadPage>({
    queryKey: socialKeys.roomThread(room),
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      social.fetchRoomThread(room, pageParam as string | undefined, 50),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore && lastPage.messages.length > 0
        ? lastPage.messages[0].createdAt
        : undefined,
    enabled: !!room,
    // Same blip policy as DM threads: 2 fast retries before the error state
    // (and the room view keeps stale pages on screen meanwhile).
    retry: 2,
    retryDelay: 500,
    // Socket push keeps the open room fresh (no polling while live);
    // 5s poll is the fallback while the WS is down (rooms have no REST
    // typing flag — TypingEv only).
    refetchInterval: () => (rtIsLive() ? false : 5_000),
    refetchOnWindowFocus: true,
  });
}

export interface SendRoomMessageInput {
  body: string;
  clientId?: string;
  /** Temp id of a failed bubble being retried (reuse, don't append). */
  replaceId?: string;
}

/** Room send: identical 3-layer ladder to DMs, keyed on room. Outbox on
 * socket failure — text-only (photos enter via REST when room photos
 * ship). Fails loud with "broadcast only" state surfaced to the UI. */
export function useSendRoomMessageMutation(room: string) {
  const qc = useQueryClient();
  const mutation = useMutation({
    mutationFn: (input: string | SendRoomMessageInput) => {
      const { body, clientId } =
        typeof input === "string" ? { body: input, clientId: undefined } : input;
      const id = clientId || crypto.randomUUID();
      const reqId = `q-${id}`;
      const socketSend = rtIsLive() ? rtClient.sendText(room, body, id, reqId) : null;
      if (socketSend) {
        return socketSend.then(
          (rt) => ({
            id: rt.id,
            senderId: "me" as const,
            senderUsername: rt.from,
            body: rt.body,
            url: rt.url || undefined,
            thumbUrl: rt.thumbUrl || undefined,
            spoiler: rt.spoiler,
            edited: rt.edited,
            durationMs: rt.durationMs || undefined,
            createdAt: new Date(rt.createdAtMs).toISOString(),
            clientId: rt.clientId || undefined,
          }) as SocialMessage,
          () => social.withSendRetries(() => social.sendRoomMessage(room, body, id)),
        );
      }
      return social.withSendRetries(() => social.sendRoomMessage(room, body, id));
    },
    // Telegram-style optimistic send — pages[0] is the NEWEST chunk.
    onMutate: async (input) => {
      const { body, clientId, replaceId } =
        typeof input === "string"
          ? { body: input, clientId: undefined, replaceId: undefined }
          : input;
      await qc.cancelQueries({ queryKey: socialKeys.roomThread(room) });
      const key = socialKeys.roomThread(room);
      const prev = qc.getQueryData<{ pages: RoomThreadPage[] }>(key);

      const tempId =
        replaceId ??
        `temp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const temp: SocialMessage = {
        id: tempId,
        senderId: "me",
        senderUsername: meUsernameFromCache(qc),
        body,
        createdAt: new Date().toISOString(),
        status: "sending",
        clientId,
      };

      if (prev?.pages?.length) {
        const pages = prev.pages.map((p, i) =>
          i === 0
            ? replaceId
              ? {
                  ...p,
                  messages: p.messages.map((m) =>
                    m.id === replaceId ? { ...m, status: "sending" as const } : m,
                  ),
                }
              : { ...p, messages: [...p.messages, temp] }
            : p,
        );
        qc.setQueryData(key, { ...prev, pages });
      }
      return { prev, tempId, clientId, t0: Date.now() };
    },
    onSuccess: (serverMsg, _input, ctx) => {
      if (ctx?.t0) console.info(`[rt] room send-ack ${Date.now() - ctx.t0}ms`);
      const key = socialKeys.roomThread(room);
      const data = qc.getQueryData<{ pages: RoomThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((m) =>
            m.id === ctx?.tempId ||
            (ctx?.clientId != null && m.clientId != null && m.clientId === ctx.clientId)
              ? { ...serverMsg }
              : m,
          ),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      qc.invalidateQueries({ queryKey: socialKeys.rooms });
    },
    onError: (_e, _input, ctx) => {
      if (!ctx?.tempId) return;
      const key = socialKeys.roomThread(room);
      const data = qc.getQueryData<{ pages: RoomThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((m) =>
            m.id === ctx.tempId ? { ...m, status: "failed" as const } : m,
          ),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
      const payload =
        typeof _input === "string"
          ? { room, body: _input, clientId: ctx.clientId ?? "" }
          : { room, body: _input.body, clientId: ctx.clientId ?? "" };
      if (payload.body && payload.clientId) social.enqueueFailedRoomSend(payload);
    },
  });
  const normalize = (input: string | SendRoomMessageInput): SendRoomMessageInput =>
    typeof input === "string"
      ? { body: input, clientId: crypto.randomUUID() }
      : { ...input, clientId: input.clientId || crypto.randomUUID() };
  return {
    ...mutation,
    mutate: (
      input: string | SendRoomMessageInput,
      options?: Parameters<typeof mutation.mutate>[1],
    ) => mutation.mutate(normalize(input), options),
    mutateAsync: (
      input: string | SendRoomMessageInput,
      options?: Parameters<typeof mutation.mutateAsync>[1],
    ) => mutation.mutateAsync(normalize(input), options),
  };
}

/** Room reactions: optimistic toggle + replace with the server summary. */
export function useRoomReactionMutation(room: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ messageId, emoji }: { messageId: string; emoji: string }) =>
      social.toggleRoomReaction(room, messageId, emoji),
    // Optimistic +1 chosen on our emoji; server row lands on success.
    onMutate: async ({ messageId, emoji }) => {
      const key = socialKeys.roomThread(room);
      const prev = qc.getQueryData<{ pages: RoomThreadPage[] }>(key);
      if (prev?.pages) {
        const pages = prev.pages.map((p) => ({
          ...p,
          messages: p.messages.map((m) => {
            if (m.id !== messageId) return m;
            const list = [...(m.reactions ?? [])];
            const at = list.findIndex((r) => r.emoji === emoji);
            if (at >= 0) {
              const r = list[at]!;
              list[at] = r.chosen
                ? { ...r, count: r.count - 1, chosen: false }
                : { ...r, count: r.count + 1, chosen: true };
              if (list[at]!.count <= 0) list.splice(at, 1);
            } else {
              list.push({ emoji, count: 1, chosen: true });
            }
            return { ...m, reactions: list };
          }),
        }));
        qc.setQueryData(key, { ...prev, pages });
      }
      return { prev };
    },
    onSuccess: (res, { messageId }) => {
      if (!res) return;
      const key = socialKeys.roomThread(room);
      const data = qc.getQueryData<{ pages: RoomThreadPage[] }>(key);
      if (data?.pages) {
        const pages = data.pages.map((p) => ({
          ...p,
          messages: p.messages.map((m) =>
            m.id === messageId ? { ...m, reactions: res.reactions } : m,
          ),
        }));
        qc.setQueryData(key, { ...data, pages });
      }
    },
    onError: () => {
      // Converge on the next refetch (optimistic row may be off by one).
      qc.invalidateQueries({ queryKey: socialKeys.roomThread(room) });
    },
  });
}

export function meUsernameFromCache(qc: ReturnType<typeof useQueryClient>): string {
  const me = qc.getQueryData<{ profile?: { username?: string } }>(socialKeys.me);
  return me?.profile?.username ?? "";
}
