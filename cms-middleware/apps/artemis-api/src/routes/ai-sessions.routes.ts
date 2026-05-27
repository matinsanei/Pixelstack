// src/routes/ai-sessions.routes.ts
import express from 'express';
import { Router } from 'express';
const router: Router = Router();

import { sessionManager } from '../services/ai-session-manager.service';
import { pluginLoader } from '../services/plugin-loader.service';
import path from 'path';
import fs from 'fs/promises';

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

    const sessionDir = sessionManager.getSessionDir(id);
    const manifestPath = path.join(sessionDir, 'plugin.json');

    try {
      await fs.access(manifestPath);
    } catch {
      const basicManifest = {
        id: `ai-${id}`,
        name: `ai-${id}`,
        displayName: displayName || 'AI Plugin',
        version: '1.0.0',
        type: 'custom',
        context: 'client',
        artemisVersion: '0.1.0',
        props: {},
      };
      await fs.writeFile(manifestPath, JSON.stringify(basicManifest, null, 2));
    }

    const manifest = await pluginLoader.loadFromLocal(manifestPath);
     // await sessionManager.deleteSession(id); 
    return res.json({ success: true, manifest });
  } catch (err: any) {
    return res.status(500).json({ error: err.message });
  }
});

export default router;