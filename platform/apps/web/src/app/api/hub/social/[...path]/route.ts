import { NextResponse } from "next/server";
import { mockStore, mockThreadList, mockNextMedia } from "@/mocks/social-mock";

/**
 * Mock social backend for `npm run dev:mocked`.
 * Serves the same shapes as custom-api /api/hub/social from an in-memory
 * store. Active ONLY when NEXT_PUBLIC_MOCKED=1 — otherwise 503, so this
 * can never leak into a real environment.
 */

const MOCKED = process.env.NEXT_PUBLIC_MOCKED === "1";

function guard() {
  if (!MOCKED) {
    return NextResponse.json(
      { success: false, error: "Mock backend is not enabled." },
      { status: 503 },
    );
  }
  return null;
}

const ok = (data: Record<string, unknown>, status = 200) =>
  NextResponse.json({ success: true, ...data }, { status });

function seg(path: string[]): string {
  return path.map(decodeURIComponent).join("/");
}

async function handle(method: string, path: string[], req: Request) {
  const denied = guard();
  if (denied) return denied;
  const s = seg(path);
  const url = new URL(req.url);
  const q = (k: string) => url.searchParams.get(k) ?? "";
  let body: Record<string, unknown> = {};
  try {
    body = method === "GET" || method === "DELETE" ? {} : await req.json();
  } catch {
    body = {};
  }
  // Multipart (media upload) has no JSON body — count files instead.
  let fileCount = 0;
  const ctype = req.headers.get("content-type") ?? "";
  if (method === "POST" && s === "media" && ctype.includes("multipart/form-data")) {
    try {
      const form = await req.formData();
      fileCount = form.getAll("files").length;
    } catch {
      fileCount = 0;
    }
  }

  const { posts, comments, profiles, savedIds, threads } = mockStore;

  // ── reads ──
  if (method === "GET" && s === "feed") {
    const sort = q("sort") === "hot" ? "hot" : "new";
    const list = [...posts].sort((a, b) =>
      sort === "hot" ? b.voteCount - a.voteCount : b.createdAt.localeCompare(a.createdAt),
    );
    return ok({ posts: list, nextCursor: "" });
  }
  if (method === "GET" && s === "me") {
    return ok({
      profile: {
        username: "demo",
        displayName: "Demo User",
        avatarUrl: "/error.svg",
        bio: "Mock account. Ships fast.",
        followers: 12,
        following: 8,
        postCount: posts.filter((p) => p.authorUsername === "demo").length,
        createdAt: new Date().toISOString(),
      },
    });
  }
  if (method === "GET" && s === "saved/ids") return ok({ ids: [...savedIds] });
  if (method === "GET" && s === "who-to-follow") {
    return ok({ profiles: profiles.filter((p) => p.username !== "demo").slice(0, 5) });
  }
  if (method === "GET" && s === "search") {
    const needle = q("q").toLowerCase();
    return ok({ profiles: profiles.filter((p) => p.username.includes(needle) || p.displayName.toLowerCase().includes(needle)) });
  }
  if (method === "GET" && s === "messages/conversations") {
    return ok({ conversations: mockThreadList() });
  }
  if (method === "GET" && s === "push/vapid-key") {
    return NextResponse.json({ success: false, error: "Push not configured." }, { status: 503 });
  }
  if (method === "GET" && s === "groups") {
    return ok({
      groups: [
        { id: "g1", slug: "backend", name: "Backend", description: "Postgres enjoyers.", avatarUrl: "", memberCount: 128, createdAt: new Date().toISOString(), isMember: true },
        { id: "g2", slug: "design", name: "Design", description: "Zinc only.", avatarUrl: "", memberCount: 86, createdAt: new Date().toISOString(), isMember: false },
      ],
    });
  }
  if (method === "GET" && s === "channels") {
    return ok({
      channels: [
        { id: "c1", slug: "announcements", name: "Announcements", description: "Campus news.", avatarUrl: "", subscriberCount: 300, createdAt: new Date().toISOString(), isSubscribed: true },
      ],
    });
  }

  let m: RegExpMatchArray | null;
  if (method === "GET" && (m = s.match(/^posts\/([^/]+)$/))) {
    const post = posts.find((p) => p.id === m![1]);
    if (!post) return NextResponse.json({ success: false, error: "Post not found." }, { status: 404 });
    return ok({ post });
  }
  if (method === "GET" && (m = s.match(/^posts\/([^/]+)\/comments$/))) {
    const list = comments.filter((c) => c.postId === m![1]);
    return ok({ comments: list, nextCursor: "" });
  }
  if (method === "GET" && (m = s.match(/^profiles\/([^/]+)$/))) {
    const prof = profiles.find((p) => p.username === m![1]);
    if (!prof) return NextResponse.json({ success: false, error: "No such user." }, { status: 404 });
    return ok({ profile: prof });
  }
  if (method === "GET" && (m = s.match(/^groups\/([^/]+)$/))) {
    return ok({ group: { id: "g1", slug: m![1], name: m![1], description: "Mock group.", avatarUrl: "", memberCount: 128, createdAt: new Date().toISOString(), isMember: true } });
  }
  if (method === "GET" && (m = s.match(/^groups\/([^/]+)\/posts$/))) {
    return ok({ posts: posts.filter((p) => p.groupSlug === m![1]), nextCursor: "" });
  }
  if (method === "GET" && (m = s.match(/^channels\/([^/]+)$/))) {
    return ok({ channel: { id: "c1", slug: m![1], name: m![1], description: "Mock channel.", avatarUrl: "", subscriberCount: 300, createdAt: new Date().toISOString(), isSubscribed: true } });
  }
  if (method === "GET" && s.match(/^channels\/[^/]+\/broadcasts$/)) {
    return ok({ posts: [], nextCursor: "" });
  }
  if (method === "GET" && (m = s.match(/^messages\/([^/]+)$/))) {
    const thread = threads[m![1]];
    if (!thread) return NextResponse.json({ success: false, error: "No such user." }, { status: 404 });
    const limit = Math.max(1, Math.min(100, Number(q("limit")) || 50));
    const before = q("before");
    let list = [...thread.messages].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    if (before) list = list.filter((x) => x.createdAt < before);
    const window = list.slice(-(limit + 1));
    const hasMore = window.length > limit;
    const page = hasMore ? window.slice(1) : window;
    // Mark inbound as read (mock mirrors the real route).
    const unreadIds = thread.messages.filter((x) => x.senderId === "them" && !x.readAt).map((x) => x.id);
    for (const x of thread.messages) if (x.senderId === "them" && !x.readAt) x.readAt = new Date().toISOString();
    return ok({ messages: page, hasMore, typing: false, pinned: thread.pinned ?? null, unreadIds });
  }

  // ── writes ──
  if (method === "POST" && s === "posts") {
    const text = String((body as Record<string, unknown>).body ?? "").trim().slice(0, 2000);
    if (!text) return NextResponse.json({ success: false, error: "Body is required." }, { status: 400 });
    const post = {
      id: `mock-post-${Date.now()}`,
      authorUsername: "demo",
      authorDisplayName: "Demo User",
      authorAvatarUrl: "/mock/avatars/demo.png",
      body: text,
      groupSlug: "",
      channelSlug: "",
      pluginId: "",
      voteCount: 0,
      commentCount: 0,
      hasVoted: false,
      media: [],
      createdAt: new Date().toISOString(),
    };
    posts.unshift(post);
    return ok({ post }, 201);
  }
  if (method === "POST" && s === "media") {
    if (!fileCount) return NextResponse.json({ success: false, error: "No files uploaded." }, { status: 400 });
    const items = Array.from({ length: Math.min(fileCount, 4) }, (_, i) => mockNextMedia(`n${i}`));
    return ok({ items }, 201);
  }
  if (method === "POST" && s === "events") return ok({ accepted: 0 });
  if (method === "POST" && s === "push/subscribe") return ok({ subscribed: true });
  if (method === "POST" && s === "follows") return ok({ following: true });
  if (method === "POST" && s === "groups") {
    const name = String((body as Record<string, unknown>).name ?? "Mock group");
    return ok({ group: { id: "g-mock", slug: "mock", name, description: "", avatarUrl: "", memberCount: 1, createdAt: new Date().toISOString(), isMember: true } }, 201);
  }
  if (method === "POST" && s === "channels") {
    const name = String((body as Record<string, unknown>).name ?? "Mock channel");
    return ok({ channel: { id: "c-mock", slug: "mock", name, description: "", avatarUrl: "", subscriberCount: 1, createdAt: new Date().toISOString(), isSubscribed: true } }, 201);
  }
  if (method === "POST" && (m = s.match(/^posts\/([^/]+)\/vote$/))) {
    const post = posts.find((p) => p.id === m![1]);
    if (!post) return NextResponse.json({ success: false, error: "Post not found." }, { status: 404 });
    post.hasVoted = !post.hasVoted;
    post.voteCount = Math.max(0, post.voteCount + (post.hasVoted ? 1 : -1));
    return ok({ voted: post.hasVoted, voteCount: post.voteCount });
  }
  if (method === "POST" && (m = s.match(/^posts\/([^/]+)\/save$/))) {
    const saved = savedIds.has(m![1]) ? false : true;
    if (saved) savedIds.add(m![1]);
    else savedIds.delete(m![1]);
    return ok({ saved });
  }
  if (method === "POST" && (m = s.match(/^posts\/([^/]+)\/comments$/))) {
    const text = String((body as Record<string, unknown>).body ?? "").trim().slice(0, 1000);
    if (!text) return NextResponse.json({ success: false, error: "Body is required." }, { status: 400 });
    const comment = {
      id: `mock-comment-${Date.now()}`,
      postId: m![1],
      authorUsername: "demo",
      authorDisplayName: "Demo User",
      authorAvatarUrl: "/mock/avatars/demo.png",
      body: text,
      voteCount: 0,
      hasVoted: false,
      createdAt: new Date().toISOString(),
    };
    comments.push(comment);
    const post = posts.find((p) => p.id === m![1]);
    if (post) post.commentCount += 1;
    return ok({ comment }, 201);
  }
  if (method === "POST" && (m = s.match(/^comments\/([^/]+)\/vote$/))) {
    const comment = comments.find((c) => c.id === m![1]);
    if (!comment) return NextResponse.json({ success: false, error: "Comment not found." }, { status: 404 });
    comment.hasVoted = !comment.hasVoted;
    comment.voteCount = Math.max(0, comment.voteCount + (comment.hasVoted ? 1 : -1));
    return ok({ voted: comment.hasVoted, voteCount: comment.voteCount });
  }
  if (method === "POST" && s.match(/^groups\/[^/]+\/(join|leave)$/)) return ok({});
  if (method === "POST" && s.match(/^channels\/[^/]+\/(subscribe|unsubscribe)$/)) return ok({});
  if (method === "POST" && (m = s.match(/^messages\/([^/]+)$/))) {
    const thread = threads[m![1]];
    if (!thread) return NextResponse.json({ success: false, error: "No such user." }, { status: 404 });
    const text = String((body as Record<string, unknown>).body ?? "").trim().slice(0, 2000);
    if (!text) return NextResponse.json({ success: false, error: "Body is required." }, { status: 400 });
    const msg = { id: `mock-m-${Date.now()}`, senderId: "me" as const, body: text, url: "", thumbUrl: "", spoiler: false, createdAt: new Date().toISOString(), readAt: null as string | null };
    thread.messages.push(msg);
    return ok({ message: msg }, 201);
  }
  if (method === "POST" && (m = s.match(/^messages\/([^/]+)\/photo$/))) {
    const thread = threads[m![1]];
    if (!thread) return NextResponse.json({ success: false, error: "No such user." }, { status: 404 });
    const msg = {
      id: `mock-m-${Date.now()}`,
      senderId: "me" as const,
      body: "",
      url: "/error.svg",
      thumbUrl: "/error.svg",
      spoiler: false,
      createdAt: new Date().toISOString(),
      readAt: null as string | null,
    };
    thread.messages.push(msg);
    return ok({ message: msg }, 201);
  }
  if (method === "POST" && s.match(/^messages\/[^/]+\/typing$/)) return ok({});
  if ((method === "PATCH") && (m = s.match(/^messages\/([^/]+)\/([^/]+)$/))) {
    const thread = threads[m![1]];
    if (!thread) return NextResponse.json({ success: false, error: "No such user." }, { status: 404 });
    const msg = thread.messages.find((x) => x.id === m![2] && x.senderId === "me");
    if (!msg || msg.url) return NextResponse.json({ success: false, error: "Message not found or not editable." }, { status: 404 });
    const text = String((body as Record<string, unknown>).body ?? "").trim().slice(0, 2000);
    if (!text) return NextResponse.json({ success: false, error: "Body is required." }, { status: 400 });
    msg.body = text;
    (msg as { edited?: boolean }).edited = true;
    return ok({ message: { ...msg, edited: true } });
  }
  if ((method === "DELETE") && (m = s.match(/^messages\/([^/]+)\/([^/]+)$/))) {
    const thread = threads[m![1]];
    if (!thread) return NextResponse.json({ success: false, error: "No such user." }, { status: 404 });
    const i = thread.messages.findIndex((x) => x.id === m![2] && x.senderId === "me");
    if (i < 0) return NextResponse.json({ success: false, error: "Message not found." }, { status: 404 });
    thread.messages.splice(i, 1);
    return ok({ deleted: m![2] });
  }

  if (method === "DELETE" && (m = s.match(/^follows\/(.+)$/))) return ok({ following: false });
  if (method === "DELETE" && s === "push/subscribe") return ok({ subscribed: false });
  if (method === "DELETE" && (m = s.match(/^posts\/([^/]+)$/))) {
    const i = posts.findIndex((p) => p.id === m![1]);
    if (i >= 0) posts.splice(i, 1);
    return ok({});
  }

  return NextResponse.json({ success: false, error: `Mock: ${method} ${s} not implemented.` }, { status: 501 });
}

export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return handle("GET", (await ctx.params).path ?? [], req);
}
export async function POST(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return handle("POST", (await ctx.params).path ?? [], req);
}
export async function DELETE(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  return handle("DELETE", (await ctx.params).path ?? [], req);
}
