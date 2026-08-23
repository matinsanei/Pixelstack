import { Router, Request, Response } from 'express';
import { db } from '../../config/drizzle.js';
import { sql } from 'drizzle-orm';
import { adminAuthMiddleware } from '../../middlewares/adminAuth.middleware.js';
import { logger } from '../../utils/logger.js';

const router = Router();

// Middleware ensures caller is an admin
router.use(adminAuthMiddleware);

/**
 * GET /admin/logistics/settings
 */
router.get('/settings', async (_req: Request, res: Response) => {
    try {
        const result = await db.execute(sql`
      SELECT value FROM app_settings WHERE key = 'SHIPPING_RULES' LIMIT 1
    `);
        const settingsRaw = result.rows[0]?.value as string | undefined;

        // Default fallback if not defined yet
        let settings = {
            freeShippingThreshold: 0,
            tipaxEnabled: true,
            postMaxWeight: 30000,
            postBasePrice: 500000,
            peykPrice: 800000
        };

        if (settingsRaw) {
            settings = JSON.parse(settingsRaw);
        }

        res.json({ success: true, data: settings });
    } catch (error: any) {
        logger.error('Failed to get logistics settings', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * POST /admin/logistics/settings
 */
router.post('/settings', async (req: Request, res: Response) => {
    try {
        const raw = req.body;

        // Strict input sanitization
        const settings = {
            freeShippingThreshold: Math.max(0, Number(raw.freeShippingThreshold) || 0),
            tipaxEnabled: raw.tipaxEnabled === true || raw.tipaxEnabled === 'true',
            postMaxWeight: Math.max(0, Number(raw.postMaxWeight) || 0),
            postBasePrice: Math.max(0, Number(raw.postBasePrice) || 0),
            peykPrice: Math.max(0, Number(raw.peykPrice) || 0)
        };

        const settingsStr = JSON.stringify(settings);

        await db.execute(sql`
        INSERT INTO app_settings (key, value, updated_at) 
        VALUES ('SHIPPING_RULES', ${settingsStr}, NOW())
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()
    `);

        res.json({ success: true, data: settings, message: 'Settings saved successfully' });
    } catch (error: any) {
        logger.error('Failed to set logistics settings', error);
        res.status(500).json({ success: false, error: error.message });
    }
});

export default router;
