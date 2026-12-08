// src/api/hub.routes.js
//
// PUBLIC Hub API — fully isolated from shop tenant paths by design:
//   - reads only platform data (registry + saleor_nodes statuses),
//   - never touches shop tables, never depends on request shop context,
//   - strict per-IP rate limits (abuse-oriented → intentionally global),
//   - validated inputs, no secrets in responses.
//
// Mounted WITHOUT authMiddleware: res.json({ success, shops }) shapes only.

import express from 'express';
import { listShops, getShop, staticShopIds, dynamicShopIds } from '../config/shops.js';
import { checkSlugAvailability } from '../services/slug-availability.service.js';
import { shopProfile } from '../config/shop-settings.js';
import { db } from '../config/drizzle.js';
import { hubApplications, saleorNodes, shopPlans } from '../db/schema.js';
import { and, asc, eq, inArray, ne, or } from 'drizzle-orm';
import { runProvision } from '../services/provision-engine.service.js';
import { RateLimiter } from '../middleware/rate-limiter.middleware.js';
import { BadRequestError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

const router = express.Router();

// Public listing: generous but bounded (hub homepage hits this constantly).
const listLimiter = new RateLimiter({
  windowMs: 60 * 1000,
  max: 120,
  message: 'Too many requests, please slow down.',
  keyGenerator: (req) => {
    const fwd = req.headers['x-forwarded-for'];
    const first = Array.isArray(fwd) ? fwd[0] : String(fwd || '').split(',')[0].trim();
    const ip = req.ip && req.ip !== '::1' && req.ip !== '127.0.0.1'
      ? req.ip
      : first || req.socket?.remoteAddress || 'unknown';
    return `ratelimit:hub:list:${ip}`;
  },
});

// Applications: very strict (spam/abuse target).
const applyLimiter = new RateLimiter({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: 'Too many applications from this address. Try again later.',
  keyGenerator: (req) => {
    const fwd = req.headers['x-forwarded-for'];
    const first = Array.isArray(fwd) ? fwd[0] : String(fwd || '').split(',')[0].trim();
    const ip = req.ip && req.ip !== '::1' && req.ip !== '127.0.0.1'
      ? req.ip
      : first || req.socket?.remoteAddress || 'unknown';
    return `ratelimit:hub:apply:${ip}`;
  },
});

const RESERVED_SLUGS = new Set([
  'admin', 'api', 'www', 'mail', 'ftp', 'shops', 'hub', 'support',
  'help', 'status', 'blog', 'docs', 'cdn', 'static', 'media', 'auth',
  'login', 'signup', 'dashboard', 'default', 'test', 'staging', 'dev',
]);

export function validateSlug(raw) {
  const slug = String(raw || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) {
    throw new BadRequestError('Slug must be 3-40 chars: a-z, 0-9, hyphen.');
  }
  if (slug.startsWith('-') || slug.endsWith('-') || slug.includes('--')) {
    throw new BadRequestError('Slug cannot start/end with hyphen or contain double hyphens.');
  }
  if (RESERVED_SLUGS.has(slug)) {
    throw new BadRequestError(`Slug '${slug}' is reserved.`);
  }
  return slug;
}

export function validateDomain(raw) {
  if (raw === undefined || raw === null || String(raw).trim() === '') return null;
  const domain = String(raw).trim().toLowerCase().replace(/\.$/, '');
  if (domain.length > 253 || !/^(?!-)[a-z0-9-]{1,63}(?<!-)(\.(?!-)[a-z0-9-]{1,63}(?<!-))*\.[a-z]{2,}$/.test(domain)) {
    throw new BadRequestError('Domain is not a valid FQDN.');
  }
  const base = (process.env.HUB_BASE_DOMAIN || 'artemify.cloud').toLowerCase();
  if (domain === base || domain.endsWith(`.${base}`)) {
    throw new BadRequestError(
      `Domains under ${base} are auto-assigned — leave the domain empty to receive <slug>.${base}.`,
    );
  }
  return domain;
}

export function validateEmail(raw) {
  const email = String(raw || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 255) {
    throw new BadRequestError('Contact email is invalid.');
  }
  return email;
}

// GET /api/hub/shops — cards for the hub storefront (active shops only).
router.get('/shops', listLimiter.middleware(), async (req, res, next) => {
  try {
    const shops = listShops();
    let active = new Set();
    try {
      const rows = await db
        .select({ shopId: saleorNodes.shopId })
        .from(saleorNodes)
        .where(inArray(saleorNodes.status, ['active']));
      active = new Set(rows.map((r) => r.shopId));
    } catch {
      // Registry unreadable (pre-migration) → fall back to static list.
    }
    const cards = shops
      .filter((s) => s.id === 'default' || active.has(s.id))
      .map((s) => {
        const profile = shopProfile(s.id);
        const domain = (s.domains && s.domains[0]) || null;
        return {
          slug: s.id,
          name: (profile.brand && profile.brand.name) || s.id,
          tagline: (profile.brand && profile.brand.tagline) || null,
          logoUrl: (profile.brand && profile.brand.logoUrl) || null,
          locales: profile.locales,
          // No custom domain yet → served on auto-subdomain → NOINDEX.
          domain,
          address: domain || `<slug>.${(process.env.HUB_BASE_DOMAIN || 'artemify.cloud').toLowerCase()}`,
          indexable: !!domain,
        };
      });
    return res.json({ success: true, shops: cards });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/slug-check/:slug — is this subdomain free? (public)
// Checks format + reserved + static registry + runtime registry + live
// applications. DNS is intentionally NOT consulted (wildcard covers all).
router.get('/slug-check/:slug', listLimiter.middleware(), async (req, res, next) => {
  try {
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const appSlugs = await db
      .select({ slug: hubApplications.slug })
      .from(hubApplications)
      .where(ne(hubApplications.status, 'rejected'))
      .limit(500);
    const result = checkSlugAvailability(slug, {
      staticIds: staticShopIds(),
      dynamicIds: dynamicShopIds(),
      applicationSlugs: appSlugs.map((a) => a.slug),
    });
    return res.json({ success: true, slug, ...result });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/plans — pricing plans for the apply form (public).
router.get('/plans', listLimiter.middleware(), async (req, res, next) => {
  try {
    const plans = await db
      .select({
        slug: shopPlans.slug,
        name: shopPlans.name,
        priceMonthly: shopPlans.priceMonthly,
        currency: shopPlans.currency,
        maxProducts: shopPlans.maxProducts,
        maxOrdersMonthly: shopPlans.maxOrdersMonthly,
        features: shopPlans.features,
      })
      .from(shopPlans)
      .where(eq(shopPlans.isActive, true))
      .orderBy(asc(shopPlans.sortOrder));
    return res.json({ success: true, plans });
  } catch (error) {
    return next(error);
  }
});

// GET /api/hub/presets — theme presets for the apply form (public).
router.get('/presets', listLimiter.middleware(), async (req, res, next) => {
  try {
    const { listPresets } = await import('../services/cms-template.service.js');
    const rows = await listPresets();
    return res.json({
      success: true,
      presets: rows
        .filter((p) => p.isActive)
        .map((p) => ({ slug: p.slug, name: p.name, tokens: p.tokens, isDefault: p.isDefault })),
    });
  } catch (error) {
    return next(error);
  }
});
//
// The application starts provisioning IMMEDIATELY in the background and the
// hub terminal streams it. There is deliberately no pending/human gate:
//   - abuse is contained by the strict IP rate limit (5/hour) + a per-email
//     cap (3 live applications) + the engine's capacity gate (refuses when
//     the box is full, before touching anything);
//   - the applicant MUST accept the platform terms (termsAccepted) — the
//     checkbox is a legal shield, enforced here, not just in the UI.
// The admin approve endpoint remains as a manual retry/resume trigger.
// POST /api/hub/apply — submit + AUTO-PROVISION (Lovable-style, no approval).
router.post('/apply', applyLimiter.middleware(), async (req, res, next) => {
  try {
    if (req.body?.termsAccepted !== true) {
      throw new BadRequestError('You must accept the platform terms to open a shop.');
    }
    const slug = validateSlug(req.body?.slug);
    const name = String(req.body?.name || '').trim().slice(0, 200);
    if (!name) throw new BadRequestError('Shop name is required.');
    const domain = validateDomain(req.body?.domain);
    const contactEmail = validateEmail(req.body?.contactEmail);
    const contactPhone = String(req.body?.contactPhone || '').trim().slice(0, 20) || null;

    // Product kind: 'shop' (full commerce) or 'pages' (page-builder only).
    // Drives the provisioning step list (no Saleor worker for pages).
    const rawKind = String(req.body?.kind || 'shop').trim().toLowerCase();
    if (!['shop', 'pages'].includes(rawKind)) {
      throw new BadRequestError(`Unknown kind '${rawKind}'. Use 'shop' or 'pages'.`);
    }

    // Optional plan choice — validated against the live plans table.    // One FREE shop per email: a second free application is rejected and
    // pointed at paid plans (paid shops are unlimited).
    let planSlug = null;
    const rawPlan = String(req.body?.planSlug || req.body?.plan || '').trim().toLowerCase();
    if (rawPlan) {
      const [plan] = await db
        .select({ slug: shopPlans.slug, priceMonthly: shopPlans.priceMonthly })
        .from(shopPlans)
        .where(eq(shopPlans.slug, rawPlan))
        .limit(1);
      if (!plan) throw new BadRequestError(`Unknown plan '${rawPlan}'. Fetch GET /api/hub/plans first.`);
      planSlug = plan.slug;
      if (Number(plan.priceMonthly) === 0) {
        const freeSlugs = await db
          .select({ slug: shopPlans.slug })
          .from(shopPlans)
          .where(eq(shopPlans.priceMonthly, 0));
        const freeSet = new Set(freeSlugs.map((p) => p.slug));
        if (freeSet.size > 0) {
          const existingFree = await db
            .select({ id: hubApplications.id })
            .from(hubApplications)
            .where(
              and(
                eq(hubApplications.contactEmail, contactEmail),
                ne(hubApplications.status, 'rejected'),
                inArray(hubApplications.planSlug, [...freeSet]),
              ),
            )
            .limit(1);
          if (existingFree.length > 0) {
            throw new BadRequestError('One free shop per email — pick a paid plan for your next shop.');
          }
        }
      }
    }

    // Optional theme preset — validated against live presets, stored in
    // requirements for the cms-seed step (look + starter blocks).
    let presetSlug = null;
    const rawPreset = String(req.body?.preset || req.body?.presetSlug || '').trim().toLowerCase();
    if (rawPreset) {
      const { getPreset } = await import('../services/cms-template.service.js');
      const preset = await getPreset(rawPreset).catch(() => null);
      if (!preset || !preset.isActive) {
        throw new BadRequestError(`Unknown theme preset '${rawPreset}'. Fetch GET /api/hub/presets first.`);
      }
      presetSlug = preset.slug;
    }

    if (getShop(slug)) {
      throw new BadRequestError(`Slug '${slug}' is already registered.`);
    }

    // Anti-abuse: max 3 live (non-rejected) applications per contact email.
    // A single actor cannot fill the box with workers.
    const live = await db
      .select({ id: hubApplications.id })
      .from(hubApplications)
      .where(
        and(
          eq(hubApplications.contactEmail, contactEmail),
          ne(hubApplications.status, 'rejected'),
        ),
      )
      .limit(4);
    if (live.length >= 3) {
      throw new BadRequestError('Application limit reached for this email (3 live applications).');
    }

    const existing = await db
      .select({ id: hubApplications.id })
      .from(hubApplications)
      .where(or(eq(hubApplications.slug, slug), ...(domain ? [eq(hubApplications.domain, domain)] : [])))
      .limit(1);
    if (existing.length > 0) {
      throw new BadRequestError('An application with this slug or domain already exists.');
    }

    // Race-proof: two simultaneous applies for one slug both pass the
    // pre-checks above — the UNIQUE(slug) index decides, loser gets a
    // friendly 409 instead of a 500.
    let row;
    try {
      [row] = await db
        .insert(hubApplications)
        .values({ slug, name, domain, contactEmail, contactPhone, planSlug, kind: rawKind, status: 'provisioning', requirements: presetSlug ? { preset: presetSlug } : {} })
        .returning({ id: hubApplications.id, slug: hubApplications.slug, status: hubApplications.status });
    } catch (error) {
      if (error?.code === '23505' || error?.cause?.code === '23505') {
        throw new BadRequestError(`Slug '${slug}' was just taken — pick another.`);
      }
      throw error;
    }
    logger.info(`[Hub] Application received: ${slug} (kind=${rawKind}, domain=${domain || 'auto-subdomain'}, plan=${planSlug || 'undecided'}) — auto-provisioning`);
    // Best-effort confirmation (never fails the application when mail is down).
    const { notifyApplicationReceived } = await import('../services/hub-notify.service.js');
    notifyApplicationReceived({ to: contactEmail, slug, name, planSlug }).catch(() => {});
    // Fire-and-forget: the engine emits step events; the hub terminal tails
    // them. Failures land as events + failed status (retry via approve).
    const { grantOwnerByEmail } = await import('../services/shop-recovery.service.js');
    const { notifyApplicationDecided } = await import('../services/hub-notify.service.js');
    runProvision(row.id, undefined, {
      grantOwner: grantOwnerByEmail,
      notifyDecided: (n) => notifyApplicationDecided(n).then(() => undefined),
    }).catch(async (error) => {
      const { failApplication } = await import('../services/hub-provision.service.js');
      await failApplication(row.id, error instanceof Error ? error.message : String(error)).catch(() => {});
    });
    return res.status(202).json({ success: true, application: row });
  } catch (error) {
    return next(error);
  }
});

export default router;
