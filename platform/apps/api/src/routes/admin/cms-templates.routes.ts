import express, { Request, Response, NextFunction } from "express";
import {
  activateTemplate,
  getActiveTemplate,
  getDefaultPreset,
  listPresets,
  listTemplates,
  saveTemplate,
  seedShopHomepage,
} from "../../services/cms-template.service.js";
import { BadRequestError } from "../../utils/ApiError.js";

// Platform-admin gated in app.ts (authMiddleware + adminAuthMiddleware).
// The starter homepage every new shop is born with.

const router = express.Router();

// GET / — active template + history
router.get("/", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [active, history] = await Promise.all([getActiveTemplate(), listTemplates()]);
    return res.json({ success: true, active, history });
  } catch (error) {
    return next(error);
  }
});

// PUT / — validate + save + activate (new version, history kept)
router.put("/", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const userId = (req.user as { userId?: string } | undefined)?.userId;
    const row = await saveTemplate(req.body?.name, req.body?.blocks, userId || null);
    return res.json({ success: true, template: row });
  } catch (error) {
    return next(error);
  }
});

// POST /:id/activate — roll back to a previous version
router.post("/:id/activate", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const row = await activateTemplate(String(req.params.id || ""));
    return res.json({ success: true, template: row });
  } catch (error) {
    return next(error);
  }
});

// POST /seed/:shop — (re)seed a shop's homepage from the active template.
// ?overwrite=true replaces the layout (reset to default); default only
// creates when the homepage is missing. ?preset=<slug> applies that look
// (blocks + branding tokens) instead of the default template.
router.post("/seed/:shop", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const shop = String(req.params.shop || "");
    if (!shop) throw new BadRequestError("Shop slug required.");
    const preset = typeof req.query.preset === "string" && req.query.preset ? req.query.preset : undefined;
    const result = await seedShopHomepage(shop, {
      overwrite: req.query.overwrite === "true",
      ...(preset ? { presetSlug: preset } : {}),
    });
    return res.json({ success: true, ...result });
  } catch (error) {
    return next(error);
  }
});

// GET /presets — all looks (tokens + blocks)
router.get("/presets", async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const [presets, fallback] = await Promise.all([listPresets(), getDefaultPreset()]);
    return res.json({ success: true, presets, default: fallback?.slug || null });
  } catch (error) {
    return next(error);
  }
});

// PUT /presets — create or replace a look (validated blocks + tokens)
router.put("/presets", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { savePreset } = await import("../../services/cms-template.service.js");
    const userId = (req.user as { userId?: string } | undefined)?.userId;
    const row = await savePreset(req.body || {}, userId || null);
    return res.json({ success: true, preset: row });
  } catch (error) {
    return next(error);
  }
});

// POST /presets/:slug/default — make this the default look for new shops
router.post("/presets/:slug/default", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { setDefaultPreset } = await import("../../services/cms-template.service.js");
    const row = await setDefaultPreset(String(req.params.slug || ""));
    return res.json({ success: true, preset: row });
  } catch (error) {
    return next(error);
  }
});

export default router;
