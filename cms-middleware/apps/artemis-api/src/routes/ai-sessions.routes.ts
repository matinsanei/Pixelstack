// src/routes/ai-sessions.routes.ts
import express from 'express';
import { Router } from 'express';
const router: Router = Router();

import { sessionManager } from '../services/ai-session-manager.service';

// ایجاد نشست جدید
router.post('/', async (req, res) => {
  try {
    const session = await sessionManager.createSession();
    return res.json({ success: true, session });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// نوشتن فایل
router.post('/:id/files', async (req, res) => {
  try {
    const { id } = req.params;
    const { path: filePath, content } = req.body;
    if (!filePath || content === undefined) {
      return res.status(400).json({ error: 'filePath and content required' });
    }
    await sessionManager.writeFile(id, filePath, content);
    return res.json({ success: true });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// لیست فایل‌ها
router.get('/:id/files', async (req, res) => {
  try {
    const files = await sessionManager.listFiles(req.params.id);
    return res.json({ files });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

// دیپلوی
router.post('/:id/deploy', async (req, res) => {
  try {
    const { id } = req.params;
    const { deployToken, displayName } = req.body;

    const valid = await sessionManager.validateDeployToken(id, deployToken);
    if (!valid) {
      return res.status(403).json({ error: 'Invalid deploy token' });
    }

    const manifest = await sessionManager.deploySession(id, displayName);
    return res.json({ success: true, manifest });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;