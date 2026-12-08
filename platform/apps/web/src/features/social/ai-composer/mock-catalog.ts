/**
 * MOCK catalog — mirrors the feed CMS seed (poll, quiz, mini-shop).
 *
 * TODO wiring (do NOT ship mocks to prod):
 *   catalog   <- GET /api/feed/plugins   (custom-api proxies artemis /api/feed/plugins)
 *   manifest  <- GET /api/feed/ai-manifest (what the real AI reads)
 *   generate  <- POST builder chat (artemis) instead of mockGenerateDraft
 *   publish   <- POST post create with { caption, pluginStack } + draft ref
 */
"use client";

export type AiFieldType =
  | "text"
  | "longtext"
  | "number"
  | "boolean"
  | "enum"
  | "image"
  | "product";

export interface AiFieldDef {
  name: string;
  type: AiFieldType;
  label: string;
  required: boolean;
  options?: string[];
  maxLength?: number;
  min?: number;
  max?: number;
  default?: string | number | boolean;
  hint?: string;
}

export interface AiPluginEntry {
  slug: string;
  name: string;
  description: string;
  liveVersion: number;
  fields: AiFieldDef[];
  peekFields: string[];
  collapsedPx: number;
  expandedCapPx: number;
}

export interface DraftStackItem {
  /** local-only uid (uid:slug), never sent to the server */
  uid: string;
  pluginSlug: string;
  version: number;
  props: Record<string, string | number | boolean>;
  hero?: boolean;
}

export type IntentAudience = "everyone" | "b2b" | "b2c";

export const MOCK_CATALOG: AiPluginEntry[] = [
  {
    slug: "poll",
    name: "Poll",
    description: "Single-question vote card with live results",
    liveVersion: 1,
    collapsedPx: 380,
    expandedCapPx: 560,
    peekFields: ["question"],
    fields: [
      { name: "question", type: "text", label: "Question", required: true, maxLength: 140 },
      { name: "options", type: "text", label: "Options (comma separated)", required: false, maxLength: 200 },
      { name: "multi", type: "boolean", label: "Allow multiple votes", required: false, default: false },
      { name: "days", type: "number", label: "Open for (days)", required: false, min: 1, max: 30, default: 7 },
      { name: "cover", type: "image", label: "Cover image", required: false },
    ],
  },
  {
    slug: "quiz",
    name: "Quiz",
    description: "Gamified quiz with a reward hook",
    liveVersion: 1,
    collapsedPx: 400,
    expandedCapPx: 640,
    peekFields: ["title", "reward"],
    fields: [
      { name: "title", type: "text", label: "Title", required: true, maxLength: 80 },
      { name: "intro", type: "longtext", label: "Intro", required: false, maxLength: 500 },
      { name: "pass_score", type: "number", label: "Pass score (%)", required: false, min: 1, max: 100, default: 60 },
      { name: "reward", type: "text", label: "Reward label", required: false, maxLength: 60 },
      { name: "theme", type: "enum", label: "Theme", required: false, options: ["dark", "brand"], default: "dark" },
      { name: "cover", type: "image", label: "Cover image", required: false },
    ],
  },
  {
    slug: "mini-shop",
    name: "Mini shop",
    description: "Tap-to-buy product card, no feed exit",
    liveVersion: 1,
    collapsedPx: 420,
    expandedCapPx: 600,
    peekFields: ["headline", "product"],
    fields: [
      { name: "product", type: "product", label: "Product", required: true, hint: "Product ID or URL" },
      { name: "headline", type: "text", label: "Headline", required: false, maxLength: 80 },
      { name: "cta", type: "text", label: "Button label", required: false, maxLength: 24, default: "Add to cart" },
    ],
  },
];

export interface MockTemplate {
  slug: string;
  name: string;
  caption: string;
  stack: Array<{ pluginSlug: string; props: DraftStackItem["props"]; hero?: boolean }>;
}

export const MOCK_TEMPLATES: MockTemplate[] = [
  {
    slug: "product-launch",
    name: "Product launch",
    caption: "New drop is live — grab it before it sells out.",
    stack: [
      { pluginSlug: "mini-shop", props: { cta: "Add to cart" }, hero: true },
      { pluginSlug: "poll", props: { question: "Which color should we restock next?" } },
    ],
  },
  {
    slug: "discount-quiz",
    name: "Discount quiz",
    caption: "Play the quiz, unlock your discount.",
    stack: [
      { pluginSlug: "quiz", props: { title: "How well do you know us?", reward: "10% off" }, hero: true },
      { pluginSlug: "mini-shop", props: {} },
    ],
  },
];

let uidCounter = 0;
export function newUid(slug: string): string {
  uidCounter += 1;
  return `u${uidCounter}:${slug}`;
}

export function defaultPropsFor(entry: AiPluginEntry): DraftStackItem["props"] {
  const props: DraftStackItem["props"] = {};
  for (const f of entry.fields) {
    if (f.default !== undefined) props[f.name] = f.default;
  }
  return props;
}

export interface MockDraft {
  caption: string;
  stack: DraftStackItem[];
  rationale: Array<{ slug: string; why: string }>;
}

/**
 * Stand-in for the builder AI. Keyword routing only — the real generator
 * lives in Artemis and reads /api/feed/ai-manifest.
 */
export function mockGenerateDraft(prompt: string, audience: IntentAudience): MockDraft {
  const p = prompt.toLowerCase();
  const wantsPoll = /poll|vote|opinion|color|which/.test(p);
  const wantsQuiz = /quiz|game|win|discount|play|reward/.test(p);
  const wantsShop = /buy|shop|product|launch|drop|price|sell/.test(p);

  const take = (slug: string, props: DraftStackItem["props"], hero?: boolean): DraftStackItem => ({
    uid: newUid(slug),
    pluginSlug: slug,
    version: MOCK_CATALOG.find((c) => c.slug === slug)?.liveVersion ?? 1,
    props,
    hero,
  });

  const stack: DraftStackItem[] = [];
  const rationale: MockDraft["rationale"] = [];
  if (wantsShop || (!wantsPoll && !wantsQuiz)) {
    stack.push(take("mini-shop", { cta: "Add to cart" }, true));
    rationale.push({ slug: "mini-shop", why: "Hero: collapses discovery to purchase in one tap." });
  }
  if (wantsPoll) {
    stack.push(
      take("poll", { question: prompt.slice(0, 140) || "What do you think?", days: 7 }, !wantsShop && stack.length === 0),
    );
    rationale.push({ slug: "poll", why: "Attachment: cheap interaction, lifts dwell time." });
  }
  if (wantsQuiz) {
    stack.push(
      take("quiz", { title: prompt.slice(0, 80) || "Test yourself", reward: "10% off" }, stack.length === 0),
    );
    rationale.push({ slug: "quiz", why: "Gamification with a real reward hooks return visits." });
  }
  if (stack.length > 1 && !stack.some((s) => s.hero)) stack[0].hero = true;

  const aud = audience === "everyone" ? "" : audience === "b2b" ? "For wholesale partners: " : "For retail customers: ";
  return { caption: `${aud}${prompt.slice(0, 200)}`, stack, rationale };
}

// ── height budget ─────────────────────────────────────────────────────────

export const COLLAPSED_BUDGET_PX = 560;
export const CAPTION_COLLAPSED_PX = 72;
export const PEEK_STRIP_PX = 84;
export const EXPAND_KEY_PX = 44;

export function estimateCollapsedPx(stack: DraftStackItem[]): number {
  const hero = stack.find((s) => s.hero) ?? stack[0];
  const heroPx = MOCK_CATALOG.find((c) => c.slug === hero?.pluginSlug)?.collapsedPx ?? 400;
  const attachments = Math.max(0, stack.length - 1);
  return CAPTION_COLLAPSED_PX + heroPx + (attachments > 0 ? PEEK_STRIP_PX : 0) + EXPAND_KEY_PX;
}
