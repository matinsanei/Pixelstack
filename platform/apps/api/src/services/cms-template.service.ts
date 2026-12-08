// CMS default template — the starter homepage every new shop is born with.
//
// Operator-managed from the platform admin panel (list → edit JSON →
// activate). Provisioning seeds it into the shop's Payload tenant; a
// per-shop "reset to default" re-applies it on demand.
//
// Safety: blocks are VALIDATED (known blockType, size caps, no tenant
// override) before touching the DB. Activation is transactional with a
// partial-unique backstop — exactly one active template, even under
// concurrent saves.

import { desc, eq } from "drizzle-orm";
import { db } from "../config/drizzle.js";
import { cmsDefaultTemplates, cmsThemePresets } from "../db/schema.js";
import { BadRequestError, NotFoundError } from "../utils/ApiError.js";
import { logger } from "../utils/logger.js";

// Single source of truth for block slugs (mirrors payload-cms blocks +
// payload-block-mapper). Unknown blockTypes are rejected at save time so a
// typo can never ship a broken homepage to every new shop.
export const KNOWN_BLOCK_TYPES = new Set([
  "heroCarousel",
  "heroGrid",
  "promotionalBanner",
  "iconGrid",
  "marquee",
  "brandSlider",
  "featuredProducts",
  "newProducts",
  "dailyDeal",
  "hotDeals",
  "cardShowcase",
  "card",
  "categoryShowcase",
  "categoriesBlock",
  "artemisBlock",
  "imageFeatures",
  "searchbar",
]);

const MAX_BLOCKS = 50;
const MAX_JSON_BYTES = 200 * 1024;

/** Pure — unit-tested. Throws BadRequestError on any violation. */
export function validateTemplateBlocks(blocks: unknown): Array<Record<string, unknown>> {
  if (!Array.isArray(blocks)) throw new BadRequestError("Template blocks must be a JSON array.");
  if (blocks.length === 0) throw new BadRequestError("Template must contain at least one block.");
  if (blocks.length > MAX_BLOCKS) {
    throw new BadRequestError(`Template exceeds ${MAX_BLOCKS} blocks.`);
  }
  const out: Array<Record<string, unknown>> = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (!b || typeof b !== "object" || Array.isArray(b)) {
      throw new BadRequestError(`Block #${i + 1}: must be an object with blockType.`);
    }
    const blockType = (b as Record<string, unknown>).blockType;
    if (typeof blockType !== "string" || !KNOWN_BLOCK_TYPES.has(blockType)) {
      throw new BadRequestError(
        `Block #${i + 1}: unknown blockType '${String(blockType)}'. Known: ${[...KNOWN_BLOCK_TYPES].join(", ")}`,
      );
    }
    // The tenant is ALWAYS the target shop's — a template must never pin one.
    if ("tenant" in (b as Record<string, unknown>)) {
      throw new BadRequestError(`Block #${i + 1}: 'tenant' is forbidden in templates.`);
    }
    out.push(b as Record<string, unknown>);
  }
  const bytes = Buffer.byteLength(JSON.stringify(out), "utf8");
  if (bytes > MAX_JSON_BYTES) {
    throw new BadRequestError("Template JSON exceeds 200KB.");
  }
  return out;
}

export async function getActiveTemplate() {
  const [row] = await db
    .select()
    .from(cmsDefaultTemplates)
    .where(eq(cmsDefaultTemplates.isActive, true))
    .limit(1);
  return row || null;
}

export async function listTemplates(limit = 20) {
  return db
    .select()
    .from(cmsDefaultTemplates)
    .orderBy(desc(cmsDefaultTemplates.createdAt))
    .limit(Math.min(Math.max(limit, 1), 50));
}

export async function saveTemplate(
  name: string,
  blocks: unknown,
  userId?: string | null,
) {
  const cleanName = String(name || "").trim().slice(0, 120);
  if (!cleanName) throw new BadRequestError("Template name is required.");
  const valid = validateTemplateBlocks(blocks);
  const [row] = await db.transaction(async (tx) => {
    await tx
      .update(cmsDefaultTemplates)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(cmsDefaultTemplates.isActive, true));
    return tx
      .insert(cmsDefaultTemplates)
      .values({
        name: cleanName,
        blocks: valid,
        isActive: true,
        createdBy: userId || null,
      })
      .returning();
  });
  logger.info(`[CMS] Default template saved: '${cleanName}' (${valid.length} blocks)`);
  return row;
}

export async function activateTemplate(id: string) {
  const [existing] = await db
    .select({ id: cmsDefaultTemplates.id })
    .from(cmsDefaultTemplates)
    .where(eq(cmsDefaultTemplates.id, id))
    .limit(1);
  if (!existing) throw new NotFoundError("Template not found.");
  await db.transaction(async (tx) => {
    await tx
      .update(cmsDefaultTemplates)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(cmsDefaultTemplates.isActive, true));
    await tx
      .update(cmsDefaultTemplates)
      .set({ isActive: true, updatedAt: new Date() })
      .where(eq(cmsDefaultTemplates.id, id));
  });
  logger.info(`[CMS] Default template activated: ${id}`);
  return getActiveTemplate();
}

export interface SeedResult {
  shop: string;
  pageId: unknown;
  created: boolean;
  overwritten?: boolean;
  blocks: number;
  preset?: string;
}

// ---------------------------------------------------------------------------
// Theme presets (looks: tokens + optional starter blocks)
// ---------------------------------------------------------------------------

export async function getPreset(slug: string) {
  const [row] = await db
    .select()
    .from(cmsThemePresets)
    .where(eq(cmsThemePresets.slug, String(slug || "").trim().toLowerCase()))
    .limit(1);
  return row || null;
}

export async function getDefaultPreset() {
  const [row] = await db
    .select()
    .from(cmsThemePresets)
    .where(eq(cmsThemePresets.isDefault, true))
    .limit(1);
  if (row) return row;
  const [first] = await db.select().from(cmsThemePresets).limit(1);
  return first || null;
}

export async function listPresets() {
  return db.select().from(cmsThemePresets).orderBy(desc(cmsThemePresets.createdAt)).limit(50);
}

const PRESET_TOKEN_KEYS = ["primaryColor", "secondaryColor", "fontHeading", "fontBody", "radius", "spacing"] as const;

/** Pure-ish validation for preset payloads (blocks reuse template rules). */
function validatePresetTokens(tokens: unknown): Record<string, string> {
  if (!tokens || typeof tokens !== "object" || Array.isArray(tokens)) {
    throw new BadRequestError("Preset tokens must be an object.");
  }
  const out: Record<string, string> = {};
  for (const k of PRESET_TOKEN_KEYS) {
    const v = (tokens as Record<string, unknown>)[k];
    if (typeof v === "string" && v.trim()) out[k] = v.trim().slice(0, 64);
  }
  return out;
}

/**
 * Create or replace a look by slug. Blocks are validated like templates;
 * empty blocks = inherit the active default template at seed time.
 */
export async function savePreset(
  input: { slug?: unknown; name?: unknown; tokens?: unknown; blocks?: unknown; isDefault?: unknown },
  userId?: string | null,
) {
  const slug = String(input.slug || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) throw new BadRequestError("Preset slug must be 3-40 [a-z0-9-].");
  const name = String(input.name || "").trim().slice(0, 120) || slug;
  const tokens = validatePresetTokens(input.tokens);
  const blocks = Array.isArray(input.blocks) && input.blocks.length > 0
    ? validateTemplateBlocks(input.blocks)
    : [];
  const [existing] = await db.select({ id: cmsThemePresets.id }).from(cmsThemePresets).where(eq(cmsThemePresets.slug, slug)).limit(1);
  if (existing) {
    const [row] = await db.update(cmsThemePresets)
      .set({ name, tokens, blocks, updatedAt: new Date() })
      .where(eq(cmsThemePresets.id, existing.id))
      .returning();
    logger.info(`[CMS] Theme preset updated: '${slug}'`);
    return row;
  }
  const [row] = await db.insert(cmsThemePresets)
    .values({ slug, name, tokens, blocks, isDefault: false, isActive: true, createdBy: userId || null })
    .returning();
  logger.info(`[CMS] Theme preset created: '${slug}'`);
  return row;
}

export async function setDefaultPreset(slug: string) {
  const clean = String(slug || "").trim().toLowerCase();
  const [existing] = await db.select({ id: cmsThemePresets.id, isActive: cmsThemePresets.isActive })
    .from(cmsThemePresets).where(eq(cmsThemePresets.slug, clean)).limit(1);
  if (!existing) throw new NotFoundError("Preset not found.");
  if (!existing.isActive) throw new BadRequestError("Preset is inactive.");
  await db.transaction(async (tx) => {
    await tx.update(cmsThemePresets).set({ isDefault: false, updatedAt: new Date() }).where(eq(cmsThemePresets.isDefault, true));
    await tx.update(cmsThemePresets).set({ isDefault: true, updatedAt: new Date() }).where(eq(cmsThemePresets.id, existing.id));
  });
  logger.info(`[CMS] Default preset: '${clean}'`);
  return getPreset(clean);
}

/**
 * Seed (or reset) a shop's homepage from the ACTIVE template.
 * overwrite=false (provisioning): never clobbers an existing homepage.
 * overwrite=true (admin "reset to default"): replaces layout, keeps the doc.
 *
 * presetSlug: when given, the preset's BLOCKS win over the default template
 * (empty preset blocks = default template) AND the preset's TOKENS are
 * written to the tenant's branding group (per-shop look, no rebuild).
 */
export async function seedShopHomepage(
  shopSlug: string,
  opts: { overwrite?: boolean; presetSlug?: string | null } = {},
): Promise<SeedResult> {
  const shop = String(shopSlug || "").trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(shop)) throw new BadRequestError(`Invalid shop slug '${shopSlug}'.`);
  const { resolveTenantId, ensurePayloadPage, patchPayloadTenant } = await import("./payload-cms.service.js");
  const tenantId = await resolveTenantId(shop);

  let blocks: unknown[] | null = null;
  let presetName: string | undefined;
  if (opts.presetSlug) {
    const preset = await getPreset(opts.presetSlug);
    if (!preset) throw new BadRequestError(`Unknown theme preset '${opts.presetSlug}'.`);
    if (!preset.isActive) throw new BadRequestError(`Theme preset '${opts.presetSlug}' is inactive.`);
    presetName = preset.slug;
    if (Array.isArray(preset.blocks) && preset.blocks.length > 0) {
      blocks = validateTemplateBlocks(preset.blocks);
    }
    // Tokens → tenant branding (the per-shop token store the storefront reads).
    const tokens = (preset.tokens || {}) as Record<string, unknown>;
    const branding: Record<string, unknown> = {};
    for (const k of ["primaryColor", "secondaryColor", "fontHeading", "fontBody", "radius", "spacing"]) {
      if (typeof tokens[k] === "string" && tokens[k]) branding[k] = tokens[k];
    }
    if (Object.keys(branding).length > 0) {
      await patchPayloadTenant(tenantId, { branding }).catch((e: unknown) => {
        logger.warn(`[CMS] Preset branding skipped for '${shop}': ${(e as Error)?.message || e}`);
      });
      // Mirror into SHOP_BRAND_<SHOP> (merged, never clobbered): the
      // storefront reads brand tokens from the shop profile (secret store
      // → x-shop-profile header → CSS vars), NOT from Payload. Without this
      // mirror the preset would change CMS but never the rendered look.
      try {
        const { shopSetting } = await import("../config/shop-settings.js");
        const { setSecret } = await import("./shop-secrets.service.js");
        let current: Record<string, unknown> = {};
        try {
          const raw = shopSetting("SHOP_BRAND", "", shop);
          if (raw) current = JSON.parse(raw);
        } catch { /* keep empty */ }
        await setSecret(shop, "SHOP_BRAND", JSON.stringify({ ...current, ...branding }), null);
      } catch (e: unknown) {
        logger.warn(`[CMS] SHOP_BRAND mirror skipped for '${shop}': ${(e as Error)?.message || e}`);
      }
    }
  }
  if (!blocks) {
    const template = await getActiveTemplate();
    if (!template) throw new BadRequestError("No active CMS template — create one first.");
    blocks = template.blocks as unknown[];
  }
  const out = await ensurePayloadPage(
    tenantId,
    { slug: "home", title: "Home", layout: blocks },
    { overwrite: opts.overwrite === true },
  );
  logger.info(
    `[CMS] Homepage seeded for '${shop}'${presetName ? ` from preset '${presetName}'` : " from default template"} (created=${out.created})`,
  );
  return {
    shop,
    pageId: out.id,
    created: out.created,
    overwritten: out.overwritten,
    blocks: Array.isArray(blocks) ? blocks.length : 0,
    preset: presetName,
  };
}

