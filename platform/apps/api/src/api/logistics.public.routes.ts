import { Router, Request, Response } from 'express';
import { getAllProvinces, getCitiesByProvinceId } from '../services/logistics/amadast-city-mapper.js';
import { browsingRateLimit } from '../middleware/rate-limiter.middleware.js';

const router = Router();

// Public — no auth, browsing rate-limit only (used by checkout city dropdown)
router.use(browsingRateLimit.middleware());

router.get('/provinces', (_req: Request, res: Response): void => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.set('Pragma', 'no-cache');
  res.json({ success: true, data: getAllProvinces() });
});

router.get('/cities', (req: Request, res: Response): void => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.set('Pragma', 'no-cache');
  const provinceId = Number(req.query.provinceId);
  if (!Number.isFinite(provinceId) || provinceId <= 0) {
    res.status(400).json({ success: false, error: 'provinceId query param required' });
    return;
  }
  res.json({ success: true, data: getCitiesByProvinceId(provinceId) });
});

export default router;
