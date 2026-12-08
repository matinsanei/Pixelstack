/**
 * Mock backend for `npm run dev:mocked` (P0 dev loop).
 *
 * In-memory store + seeded demo data. Mutations (vote/save/send/follow)
 * mutate the store so the UI feels alive. NOTHING here touches the network.
 * Only reachable when NEXT_PUBLIC_MOCKED=1 (route handlers 503 otherwise).
 */

export const MOCK_TOKEN =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJleHAiOjQxMDI0NDQ4MDAsInN1YiI6Im1vY2stdXNlci0xIn0.mock-dev-signature";

import type { User } from "@/shared/types";

export const mockUser: User = {
  _id: "mock-user-1",
  firstName: "Demo",
  username: "demo",
  hasUsername: true,
  avatarUrl: "/error.svg",
  settings: { theme: "dark", language: "en" },
  authMethods: { email: { email: "demo@artemify.cloud", verified: true } },
  sessions: [],
  roles: ["user"],
  status: "active",
  external: { saleorId: "mock-saleor-1" },
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const now = Date.now();
const iso = (minsAgo: number) => new Date(now - minsAgo * 60_000).toISOString();

interface MockPost {
  id: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  body: string;
  groupSlug: string;
  channelSlug: string;
  pluginId: string;
  voteCount: number;
  commentCount: number;
  hasVoted: boolean;
  media: Array<{ id: string; url: string; thumbUrl: string; mime: string; spoiler?: boolean }>;
  createdAt: string;
}

interface MockComment {
  id: string;
  postId: string;
  authorUsername: string;
  authorDisplayName: string;
  authorAvatarUrl: string;
  body: string;
  voteCount: number;
  hasVoted: boolean;
  createdAt: string;
}

interface MockMessage {
  id: string;
  senderId: "me" | "them";
  body: string;
  url?: string;
  thumbUrl?: string;
  spoiler?: boolean;
  durationMs?: number;
  createdAt: string;
  readAt: string | null;
  views?: number;
  edited?: boolean;
  reactions?: { emoji: string; count: number; chosen?: boolean }[];
}

const AV = (_name: string) => `/error.svg`;
const PH = (_name: string) => `/error.svg`;

const posts: MockPost[] = [
  {
    id: "mock-post-1",
    authorUsername: "arman",
    authorDisplayName: "Arman",
    authorAvatarUrl: AV("arman"),
    body: "Hot take: Postgres + a job queue beats every microservice diagram. @demo, back me up here. #backend",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 215,
    commentCount: 3,
    hasVoted: false,
    media: [],
    createdAt: iso(12),
  },
  {
    id: "mock-post-2",
    authorUsername: "sarah",
    authorDisplayName: "Sarah K.",
    authorAvatarUrl: AV("sarah"),
    body: "Flat black/white + one orange accent. No gradients, no glass. **Constraints are a design system.**",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 187,
    commentCount: 1,
    hasVoted: true,
    media: [
      { id: "mock-media-1", url: PH("design-desk"), thumbUrl: PH("design-desk"), mime: "image/jpeg" },
    ],
    createdAt: iso(45),
  },
  {
    id: "mock-post-3",
    authorUsername: "nila",
    authorDisplayName: "Nila",
    authorAvatarUrl: AV("nila"),
    body: "Unpopular opinion: ||pineapple on pizza is elite|| don't @ me. Full recipe:\n```npm run dev:mocked```",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 42,
    commentCount: 0,
    hasVoted: false,
    media: [
      { id: "mock-media-2", url: PH("pizza-night"), thumbUrl: PH("pizza-night"), mime: "image/jpeg", spoiler: true },
    ],
    createdAt: iso(90),
  },
  {
    id: "mock-post-4",
    authorUsername: "demo",
    authorDisplayName: "Demo User",
    authorAvatarUrl: AV("demo"),
    body: "Testing the mock mode. Check https://artemify.cloud and `inline code` plus __italic__ and ~~old takes~~.",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 7,
    commentCount: 0,
    hasVoted: false,
    media: [],
    createdAt: iso(130),
  },
  {
    id: "mock-post-5",
    authorUsername: "mahdi",
    authorDisplayName: "Mahdi",
    authorAvatarUrl: AV("mahdi"),
    body: "Beach day + mountain hike in one weekend. Thread of photos below. ||Bring sunscreen||",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 342,
    commentCount: 2,
    hasVoted: true,
    media: [
      { id: "mock-media-3", url: PH("beach-day"), thumbUrl: PH("beach-day"), mime: "image/jpeg" },
      { id: "mock-media-4", url: PH("mountain-hike"), thumbUrl: PH("mountain-hike"), mime: "image/jpeg" },
    ],
    createdAt: iso(200),
  },
  {
    id: "mock-post-6",
    authorUsername: "uranium",
    authorDisplayName: "URANIUM",
    authorAvatarUrl: AV("uranium"),
    body: "Reading list #12 is out: queues, caches, and everything between. #backend",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 891,
    commentCount: 2,
    hasVoted: false,
    media: [
      { id: "mock-media-5", url: PH("city-night"), thumbUrl: PH("city-night"), mime: "image/jpeg" },
    ],
    createdAt: iso(300),
  },
  {
    id: "mock-post-7",
    authorUsername: "mehran",
    authorDisplayName: "Mehran",
    authorAvatarUrl: AV("mehran"),
    body: "Code review tip: if the retry loop has no max delay, it WILL page you at 3am.\n```backoff = min(2 ** attempt, 30)```",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 156,
    commentCount: 1,
    hasVoted: false,
    media: [],
    createdAt: iso(420),
  },
  {
    id: "mock-post-8",
    authorUsername: "sj",
    authorDisplayName: "SJ",
    authorAvatarUrl: AV("sj"),
    body: "Sticker war results: trapped heart vs evil eye. Vote with your reacts.",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 98,
    commentCount: 0,
    hasVoted: true,
    media: [],
    createdAt: iso(520),
  },
  {
    id: "mock-post-9",
    authorUsername: "hadi",
    authorDisplayName: "Hadi",
    authorAvatarUrl: AV("hadi"),
    body: "Standup notes: mock data up 10x, spoiler parity done, changelog Friday. __No blockers.__",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 23,
    commentCount: 1,
    hasVoted: false,
    media: [
      { id: "mock-media-6", url: PH("workspace"), thumbUrl: PH("workspace"), mime: "image/jpeg" },
    ],
    createdAt: iso(640),
  },
  {
    id: "mock-post-10",
    authorUsername: "roxana",
    authorDisplayName: "Roxana",
    authorAvatarUrl: AV("roxana"),
    body: "Dinner from last night. Recipe on request. ||Extra garlic, obviously.||",
    groupSlug: "",
    channelSlug: "",
    pluginId: "",
    voteCount: 67,
    commentCount: 0,
    hasVoted: false,
    media: [
      { id: "mock-media-7", url: PH("food-table"), thumbUrl: PH("food-table"), mime: "image/jpeg" },
    ],
    createdAt: iso(760),
  },
];

const comments: MockComment[] = [
  {
    id: "mock-comment-1",
    postId: "mock-post-1",
    authorUsername: "nila",
    authorDisplayName: "Nila",
    authorAvatarUrl: AV("nila"),
    body: "Counterpoint: the diagram people have never been paged at 3am. **Agreed.**",
    voteCount: 42,
    hasVoted: false,
    createdAt: iso(10),
  },
  {
    id: "mock-comment-2",
    postId: "mock-post-1",
    authorUsername: "sarah",
    authorDisplayName: "Sarah K.",
    authorAvatarUrl: AV("sarah"),
    body: "||The real hot take:|| it depends. www.example.com/databases",
    voteCount: 9,
    hasVoted: false,
    createdAt: iso(8),
  },
  {
    id: "mock-comment-3",
    postId: "mock-post-1",
    authorUsername: "demo",
    authorDisplayName: "Demo User",
    authorAvatarUrl: AV("demo"),
    body: "My 2 cents: start boring, earn the right to be fancy.",
    voteCount: 15,
    hasVoted: true,
    createdAt: iso(5),
  },
  {
    id: "mock-comment-4",
    postId: "mock-post-2",
    authorUsername: "arman",
    authorDisplayName: "Arman",
    authorAvatarUrl: AV("arman"),
    body: "Saving this. #design",
    voteCount: 3,
    hasVoted: false,
    createdAt: iso(30),
  },
  {
    id: "mock-comment-5",
    postId: "mock-post-5",
    authorUsername: "nila",
    authorDisplayName: "Nila",
    authorAvatarUrl: AV("nila"),
    body: "That water color is unreal. Which beach?",
    voteCount: 11,
    hasVoted: false,
    createdAt: iso(180),
  },
  {
    id: "mock-comment-6",
    postId: "mock-post-5",
    authorUsername: "mahdi",
    authorDisplayName: "Mahdi",
    authorAvatarUrl: AV("mahdi"),
    body: "North shore. Go early, thank me later.",
    voteCount: 8,
    hasVoted: true,
    createdAt: iso(170),
  },
  {
    id: "mock-comment-7",
    postId: "mock-post-6",
    authorUsername: "demo",
    authorDisplayName: "Demo User",
    authorAvatarUrl: AV("demo"),
    body: "Section 3 is the whole post tbh.",
    voteCount: 21,
    hasVoted: false,
    createdAt: iso(280),
  },
  {
    id: "mock-comment-8",
    postId: "mock-post-6",
    authorUsername: "mehran",
    authorDisplayName: "Mehran",
    authorAvatarUrl: AV("mehran"),
    body: "Adding the queue paper to my weekend list.",
    voteCount: 6,
    hasVoted: false,
    createdAt: iso(270),
  },
  {
    id: "mock-comment-9",
    postId: "mock-post-7",
    authorUsername: "kian",
    authorDisplayName: "Kian",
    authorAvatarUrl: AV("kian"),
    body: "Learned this the hard way at 2am. Can confirm.",
    voteCount: 13,
    hasVoted: false,
    createdAt: iso(400),
  },
  {
    id: "mock-comment-10",
    postId: "mock-post-9",
    authorUsername: "pedram",
    authorDisplayName: "Pedram",
    authorAvatarUrl: AV("pedram"),
    body: "Changelog is 80% done. The build is green again.",
    voteCount: 4,
    hasVoted: false,
    createdAt: iso(600),
  },
];

const profiles = [
  { id: "p-demo", username: "demo", displayName: "Demo User", avatarUrl: AV("demo"), bio: "Mock account. Ships fast.", followers: 12, following: 8, isFollowing: false, createdAt: iso(10000) },
  { id: "p-arman", username: "arman", displayName: "Arman", avatarUrl: AV("arman"), bio: "Backend enjoyer.", followers: 210, following: 40, isFollowing: true, createdAt: iso(20000) },
  { id: "p-sarah", username: "sarah", displayName: "Sarah K.", avatarUrl: AV("sarah"), bio: "Design systems.", followers: 180, following: 60, isFollowing: false, createdAt: iso(20000) },
  { id: "p-nila", username: "nila", displayName: "Nila", avatarUrl: AV("nila"), bio: "Pizza maximalist.", followers: 95, following: 30, isFollowing: false, createdAt: iso(20000) },
  { id: "p-hadi", username: "hadi", displayName: "Hadi", avatarUrl: AV("hadi"), bio: "Standups and checklists.", followers: 64, following: 22, isFollowing: false, createdAt: iso(20000) },
  { id: "p-mahdi", username: "mahdi", displayName: "Mahdi", avatarUrl: AV("mahdi"), bio: "Collects horizons.", followers: 143, following: 51, isFollowing: true, createdAt: iso(20000) },
  { id: "p-mehran", username: "mehran", displayName: "Mehran", avatarUrl: AV("mehran"), bio: "Reviews diffs for fun.", followers: 88, following: 19, isFollowing: false, createdAt: iso(20000) },
  { id: "p-sj", username: "sj", displayName: "SJ", avatarUrl: AV("sj"), bio: "Sticker goblin.", followers: 231, following: 77, isFollowing: false, createdAt: iso(20000) },
  { id: "p-uranium", username: "uranium", displayName: "URANIUM", avatarUrl: AV("uranium"), bio: "Long reads, longer threads.", followers: 512, following: 11, isFollowing: false, createdAt: iso(20000) },
  { id: "p-roxana", username: "roxana", displayName: "Roxana", avatarUrl: AV("roxana"), bio: "Asks the good questions.", followers: 77, following: 25, isFollowing: false, createdAt: iso(20000) },
  { id: "p-kian", username: "kian", displayName: "Kian", avatarUrl: AV("kian"), bio: "Night owl deployer.", followers: 45, following: 33, isFollowing: false, createdAt: iso(20000) },
  { id: "p-pedram", username: "pedram", displayName: "Pedram", avatarUrl: AV("pedram"), bio: "Breaking builds since 2019.", followers: 58, following: 41, isFollowing: false, createdAt: iso(20000) },
];

const savedIds = new Set<string>(["mock-post-2"]);

interface Thread { partner: string; messages: MockMessage[]; pinned?: { body: string; createdAt: string }; }

const threads: Record<string, Thread> = {
  arman: {
    partner: "arman",
    pinned: { body: "Ship it. Then ship it again. ||Demo rules|| — no backend required.", createdAt: iso(200) },
    messages: [
      { id: "mock-m-1", senderId: "them", body: "Yo, did you see the feed? **Voting is live.**", createdAt: iso(900), readAt: iso(899), views: 34 },
      { id: "mock-m-2", senderId: "me", body: "Just shipped the mock mode. ||Zero backend needed.||", createdAt: iso(890), readAt: iso(889) },
      { id: "mock-m-2b", senderId: "me", body: ":gift:light_sword:", createdAt: iso(885), readAt: iso(884) },
      { id: "mock-m-3", senderId: "them", body: "No way. Send me a pic of the chat bg — try the dots one.", createdAt: iso(880), readAt: iso(879), reactions: [{ emoji: "👍", count: 1, chosen: false }] },
      { id: "mock-m-3b", senderId: "them", body: "Morning from campus.", url: PH("campus-morning"), thumbUrl: PH("campus-morning"), createdAt: iso(860), readAt: iso(859), views: 107, edited: true, reactions: [{ emoji: "❤️", count: 2, chosen: true }] },
      { id: "mock-m-3c", senderId: "me", body: "> Arman\n> Morning from campus.\nThat light is unreal. What time was this?", createdAt: iso(855), readAt: iso(854) },
      { id: "mock-m-3d", senderId: "them", body: "Around 7. Also the deploy snippet:\n```pnpm dev:mocked```\nRun it and tell me.", createdAt: iso(850), readAt: iso(849) },
      { id: "mock-m-3e", senderId: "them", body: "Concert last night was unreal.", url: PH("concert"), thumbUrl: PH("concert"), createdAt: iso(400), readAt: iso(399), views: 88, reactions: [{ emoji: "🔥", count: 5, chosen: false }, { emoji: "❤️", count: 3, chosen: true }] },
      { id: "mock-m-3f", senderId: "me", body: "Saving a spot next time. __Count me in.__", createdAt: iso(390), readAt: iso(389) },
      { id: "mock-m-3g", senderId: "them", body: ":audio:Glass Hour|Nocturne Echo", url: "/mock/audio/glass-hour.wav", durationMs: 24000, createdAt: iso(380), readAt: iso(379), views: 12 },
      { id: "mock-m-4", senderId: "them", body: "Also: check #backend, my post is at 215. Blame the algorithm.", createdAt: iso(3), readAt: null },
    ],
  },
  nila: {
    partner: "nila",
    pinned: { body: "Friday is pizza night. No exceptions.", createdAt: iso(700) },
    messages: [
      { id: "mock-m-5", senderId: "them", body: "Pineapple pizza tonight? `say yes`", createdAt: iso(800), readAt: iso(799), views: 12 },
      { id: "mock-m-6", senderId: "me", body: "Saying yes. Bring the ||secret sauce||.", createdAt: iso(790), readAt: iso(789) },
      { id: "mock-m-6b", senderId: "them", body: "Deal. Look at this spread.", url: PH("pizza-night"), thumbUrl: PH("pizza-night"), createdAt: iso(780), readAt: iso(779), views: 45, reactions: [{ emoji: "😁", count: 2, chosen: false }] },
      { id: "mock-m-6c", senderId: "them", body: ":gift:homemade_cake:", createdAt: iso(775), readAt: iso(774) },
      { id: "mock-m-6d", senderId: "me", body: "Okay that looks elite. What time?", createdAt: iso(770), readAt: iso(769) },
      { id: "mock-m-6e", senderId: "them", body: "Eight. Don't be late this time.", createdAt: iso(20), readAt: null },
      { id: "mock-m-6f", senderId: "them", body: "And bring napkins. Last time was a crime scene.", createdAt: iso(18), readAt: null },
    ],
  },
  hadi: {
    partner: "hadi",
    messages: [
      { id: "mock-h-1", senderId: "them", body: "Morning standup in 10. Three bullets each.", createdAt: iso(1500), readAt: iso(1499) },
      { id: "mock-h-2", senderId: "me", body: "1. Mock data 2. Spoiler parity 3. **No more scope creep**", createdAt: iso(1490), readAt: iso(1489) },
      { id: "mock-h-3", senderId: "them", body: "Approved. Also: did the migration pass?", createdAt: iso(1480), readAt: iso(1479) },
      { id: "mock-h-4", senderId: "me", body: "`pnpm db:push` green. All 50 migrations.", createdAt: iso(1470), readAt: iso(1469), reactions: [{ emoji: "👍", count: 1, chosen: false }] },
      { id: "mock-h-5", senderId: "them", body: "Don't forget the changelog before Friday.", createdAt: iso(90), readAt: null },
    ],
  },
  mahdi: {
    partner: "mahdi",
    messages: [
      { id: "mock-ma-1", senderId: "them", body: "Beach day dump. Swipe through.", createdAt: iso(1200), readAt: iso(1199) },
      { id: "mock-ma-2", senderId: "them", body: "Golden hour hit different.", url: PH("beach-day"), thumbUrl: PH("beach-day"), createdAt: iso(1195), readAt: iso(1194), views: 210, reactions: [{ emoji: "❤️", count: 12, chosen: true }, { emoji: "🔥", count: 4, chosen: false }] },
      { id: "mock-ma-3", senderId: "them", body: "Then we hiked up for this.", url: PH("mountain-hike"), thumbUrl: PH("mountain-hike"), createdAt: iso(1190), readAt: iso(1189), views: 187, reactions: [{ emoji: "😮", count: 3, chosen: false }] },
      { id: "mock-ma-4", senderId: "me", body: "Okay, booking flights. When are we going back?", createdAt: iso(1180), readAt: iso(1179) },
      { id: "mock-ma-5", senderId: "them", body: ":gift:toy_bear:", createdAt: iso(1175), readAt: iso(1174) },
      { id: "mock-ma-6", senderId: "them", body: "Desert at dusk, last one.", url: PH("desert-dusk"), thumbUrl: PH("desert-dusk"), createdAt: iso(60), readAt: iso(59), views: 96 },
    ],
  },
  mehran: {
    partner: "mehran",
    pinned: { body: "Diff of the week: the rate limiter. Read it twice.", createdAt: iso(1600) },
    messages: [
      { id: "mock-me-1", senderId: "them", body: "Left comments on your PR. The Lua script part is clean.", createdAt: iso(1700), readAt: iso(1699) },
      { id: "mock-me-2", senderId: "them", body: "But this retry loop worries me:\n```retries = 3\nbackoff = 2 ** attempt```\nCap the max delay.", createdAt: iso(1695), readAt: iso(1694) },
      { id: "mock-me-3", senderId: "me", body: "Good catch. Capped at `30s` now. See https://artemify.cloud/docs/retries", createdAt: iso(1690), readAt: iso(1689), edited: true },
      { id: "mock-me-4", senderId: "them", body: "Merged. ||You owe me coffee.||", createdAt: iso(1680), readAt: iso(1679), reactions: [{ emoji: "🎉", count: 2, chosen: true }] },
      { id: "mock-me-5", senderId: "me", body: "Workspace glow-up btw.", url: PH("workspace"), thumbUrl: PH("workspace"), createdAt: iso(300), readAt: iso(299), views: 54 },
      { id: "mock-me-6", senderId: "them", body: "That monitor arm though. Link?", createdAt: iso(45), readAt: iso(44) },
    ],
  },
  sj: {
    partner: "sj",
    messages: [
      { id: "mock-sj-1", senderId: "them", body: ":gift:trapped_heart:", createdAt: iso(2000), readAt: iso(1999) },
      { id: "mock-sj-2", senderId: "me", body: ":gift:evil_eye:", createdAt: iso(1995), readAt: iso(1994) },
      { id: "mock-sj-3", senderId: "them", body: ":gift:precious_peach:", createdAt: iso(1990), readAt: iso(1989) },
      { id: "mock-sj-4", senderId: "them", body: "Sticker war: I win.", createdAt: iso(1985), readAt: iso(1984), reactions: [{ emoji: "😁", count: 1, chosen: true }] },
      { id: "mock-sj-5", senderId: "me", body: "Rematch Friday. Bring your rarest.", createdAt: iso(1980), readAt: iso(1979) },
      { id: "mock-sj-6", senderId: "them", body: ":gift:star_notepad:", createdAt: iso(500), readAt: iso(499) },
    ],
  },
  uranium: {
    partner: "uranium",
    pinned: { body: "Reading list #12: queues, caches, and everything between.", createdAt: iso(2500) },
    messages: [
      { id: "mock-u-1", senderId: "them", body: "Long read for you: why #backend teams keep rebuilding queues. @demo you'll love section 3.", createdAt: iso(2600), readAt: iso(2599), views: 1024 },
      { id: "mock-u-2", senderId: "me", body: "Section 3 ate. The at-least-once rant is **so real**.", createdAt: iso(2590), readAt: iso(2589) },
      { id: "mock-u-3", senderId: "them", body: "Right? Also #design folks should read the bit on empty states.", createdAt: iso(2580), readAt: iso(2579), views: 980, reactions: [{ emoji: "🔥", count: 8, chosen: false }] },
      { id: "mock-u-4", senderId: "them", body: "City from the rooftop last night.", url: PH("city-night"), thumbUrl: PH("city-night"), createdAt: iso(1400), readAt: iso(1399), views: 640, reactions: [{ emoji: "❤️", count: 21, chosen: false }] },
      { id: "mock-u-5", senderId: "me", body: "> URANIUM\n> City from the rooftop last night.\nFraming is perfect.", createdAt: iso(1390), readAt: iso(1389) },
      { id: "mock-u-6", senderId: "them", body: "New list drops Sunday. Get your tabs ready.", createdAt: iso(120), readAt: null, views: 12 },
    ],
  },
  roxana: {
    partner: "roxana",
    messages: [
      { id: "mock-r-1", senderId: "them", body: "Quick question: how does the unread divider decide where to land?", createdAt: iso(200), readAt: iso(199) },
      { id: "mock-r-2", senderId: "me", body: "First message with no `readAt` from them. Frozen from the first fetch.", createdAt: iso(195), readAt: iso(194) },
      { id: "mock-r-3", senderId: "them", body: "And if I open mid-scroll? Jump or stay?", createdAt: iso(190), readAt: iso(189) },
      { id: "mock-r-4", senderId: "me", body: "Jump to first unread on open, then free scroll. Scroll button appears with the count.", createdAt: iso(185), readAt: iso(184) },
      { id: "mock-r-5", senderId: "them", body: "Makes sense. Food pic as thanks.", url: PH("food-table"), thumbUrl: PH("food-table"), createdAt: iso(180), readAt: null, views: 3, spoiler: true },
      { id: "mock-r-6", senderId: "them", body: "Wait, one more: does search wrap around matches?", createdAt: iso(15), readAt: null },
      { id: "mock-r-7", senderId: "them", body: "And is it case sensitive?", createdAt: iso(14), readAt: null },
      { id: "mock-r-8", senderId: "them", body: "Hello? ||Don't leave me on read.||", createdAt: iso(12), readAt: null },
    ],
  },
  kian: {
    partner: "kian",
    messages: [
      { id: "mock-k-1", senderId: "them", body: "Deploying at 2am. Pray for me.", createdAt: iso(2800), readAt: iso(2799) },
      { id: "mock-k-2", senderId: "me", body: "Godspeed. Ping if it bleeds.", createdAt: iso(2795), readAt: iso(2794) },
      { id: "mock-k-3", senderId: "them", body: "It bled. Rolling back.", createdAt: iso(2700), readAt: iso(2699), reactions: [{ emoji: "😢", count: 1, chosen: true }] },
      { id: "mock-k-4", senderId: "them", body: "Forest walk to recover.", url: PH("forest-mist"), thumbUrl: PH("forest-mist"), createdAt: iso(2600), readAt: iso(2599), views: 31 },
      { id: "mock-k-5", senderId: "me", body: ":gift:bow_tie:", createdAt: iso(2595), readAt: iso(2594) },
    ],
  },
  pedram: {
    partner: "pedram",
    messages: [
      { id: "mock-p-1", senderId: "them", body: "Broke the build again. In my defense, the test was flaky.", createdAt: iso(2200), readAt: iso(2199) },
      { id: "mock-p-2", senderId: "me", body: "Famous last words. Which test?", createdAt: iso(2195), readAt: iso(2194) },
      { id: "mock-p-3", senderId: "them", body: "`shop-registry` — the single-shop guard. I swear it passed locally.", createdAt: iso(2190), readAt: iso(2189) },
      { id: "mock-p-4", senderId: "me", body: "Push the log, let's look together.", createdAt: iso(2185), readAt: iso(2184) },
      { id: "mock-p-5", senderId: "them", body: ":gift:spiced_wine:", createdAt: iso(2180), readAt: iso(2179) },
    ],
  },
};

let mediaSeq = 100;

export const mockStore = {
  posts,
  comments,
  profiles,
  savedIds,
  threads,
  pingTyping() {
    // Mock presence: nobody is typing. Kept as a hook for demo scripts.
  },
};

export function mockThreadList() {
  return Object.values(threads).map((t) => {
    const last = t.messages[t.messages.length - 1];
    const prof = profiles.find((p) => p.username === t.partner)!;
    const unread = t.messages.filter((m) => m.senderId === "them" && !m.readAt).length;
    return {
      partnerUsername: prof.username,
      partnerDisplayName: prof.displayName,
      partnerAvatarUrl: prof.avatarUrl,
      lastBody: last?.url ? (last.body || "Photo") : (last?.body ?? ""),
      lastAt: last?.createdAt ?? new Date().toISOString(),
      lastMine: last?.senderId === "me",
      lastReadAt: last?.readAt ?? null,
      unreadCount: unread,
    };
  });
}

const MOCK_PHOTOS = ["campus-morning", "gig-night", "design-desk", "pizza-night", "city-night", "beach-day", "mountain-hike", "food-table", "concert", "workspace", "desert-dusk", "forest-mist"];

export function mockNextMedia(seed: string) {
  mediaSeq += 1;
  const name = MOCK_PHOTOS[mediaSeq % MOCK_PHOTOS.length];
  const url = PH(name);
  return { id: `mock-media-${mediaSeq}`, url, thumbUrl: url, mime: "image/jpeg" };
}

// mock-state-reset
