// src/api/media.routes.js
//
// Tenant media library: upload/list/delete seller assets.
// Shop ALWAYS comes from the request context (host/header/channel) — never
// from query/body — so a seller can only ever touch their own bucket+rows.
import express from 'express';
import multer from 'multer';
import { currentShopId, mediaBucket } from '../config/shop-settings.js';
import { adminAuthMiddleware } from '../middlewares/adminAuth.middleware.js';
import { storeUpload, listAssets, deleteAsset } from '../services/media-store.service.js';
import { logger } from '../utils/logger.js';

const router = express.Router();
router.use(adminAuthMiddleware);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 20 * 1024 * 1024, files: 5 },
});

router.get('/assets', async (req, res) => {
  try {
    const shop = currentShopId();
    const limit = Math.min(parseInt(req.query.limit || '100', 10) || 100, 200);
    const offset = Math.max(parseInt(req.query.offset || '0', 10) || 0, 0);
    const items = await listAssets(shop, limit, offset);
    return res.json({ items, shop, bucket: mediaBucket(shop) });
  } catch (err) {
    logger.error('[Media] list failed:', err?.message || err);
    return res.status(500).json({ error: 'Media unavailable' });
  }
});

router.post('/assets', upload.array('files', 5), async (req, res) => {
  try {
    const shop = currentShopId();
    const files = req.files || [];
    if (!files.length) return res.status(400).json({ error: 'No files uploaded' });
    const stored = [];
    for (const f of files) {
      try {
        stored.push(await storeUpload(f.buffer, f.originalname, f.mimetype, shop));
      } catch (err) {
        stored.push({ error: err?.message || 'Upload failed', name: f.originalname });
      }
    }
    return res.status(201).json({ items: stored, shop });
  } catch (err) {
    logger.error('[Media] upload failed:', err?.message || err);
    return res.status(500).json({ error: 'Upload failed' });
  }
});

router.delete('/assets/:id', async (req, res) => {
  try {
    const shop = currentShopId();
    const ok = await deleteAsset(shop, String(req.params.id || ''));
    if (!ok) return res.status(404).json({ error: 'Not found' });
    return res.json({ success: true, shop });
  } catch (err) {
    logger.error('[Media] delete failed:', err?.message || err);
    return res.status(500).json({ error: 'Delete failed' });
  }
});

export default router;
