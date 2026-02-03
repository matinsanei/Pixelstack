/**
 * @fileoverview Draft Management Routes
 * @module routes/draft
 * 
 * Endpoints for saving, loading, and publishing component drafts
 */

import { Router } from 'express';
import { logger } from '../config/logger.js';
import fs from 'fs/promises';
import path from 'path';
import { randomBytes } from 'crypto';

export const draftRouter: Router = Router();

const DRAFTS_DIR = process.env.DRAFTS_DIR || path.join(process.cwd(), '.drafts');

// Ensure drafts directory exists
(async () => {
  try {
    await fs.mkdir(DRAFTS_DIR, { recursive: true });
  } catch (error) {
    logger.error({ error }, 'Failed to create drafts directory');
  }
})();

/**
 * POST /api/codegen/draft
 * Save a component draft
 */
draftRouter.post('/draft', async (req, res) => {
  try {
    const { componentName, canvasState } = req.body;

    if (!componentName || !canvasState) {
      return res.status(400).json({ 
        error: 'Missing required fields: componentName, canvasState' 
      });
    }

    const draftId = randomBytes(16).toString('hex');
    const draft = {
      id: draftId,
      componentName,
      canvasState,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const draftPath = path.join(DRAFTS_DIR, `${draftId}.json`);
    await fs.writeFile(draftPath, JSON.stringify(draft, null, 2), 'utf-8');

    logger.info({ draftId, componentName }, 'Draft saved');

    return res.json({
      success: true,
      draftId,
      message: 'Draft saved successfully'
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to save draft');
    return res.status(500).json({ error: 'Failed to save draft' });
  }
});

/**
 * GET /api/codegen/draft/:draftId
 * Load a specific draft
 */
draftRouter.get('/draft/:draftId', async (req, res) => {
  try {
    const { draftId } = req.params;
    const draftPath = path.join(DRAFTS_DIR, `${draftId}.json`);

    const content = await fs.readFile(draftPath, 'utf-8');
    const draft = JSON.parse(content);

    return res.json(draft);
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'Draft not found' });
    }
    logger.error({ error }, 'Failed to load draft');
    return res.status(500).json({ error: 'Failed to load draft' });
  }
});

/**
 * GET /api/codegen/drafts
 * List all drafts (optionally filter by component name)
 */
draftRouter.get('/drafts', async (req, res) => {
  try {
    const { component } = req.query;
    const files = await fs.readdir(DRAFTS_DIR);
    
    const drafts = await Promise.all(
      files
        .filter(f => f.endsWith('.json'))
        .map(async (file) => {
          try {
            const content = await fs.readFile(path.join(DRAFTS_DIR, file), 'utf-8');
            return JSON.parse(content);
          } catch {
            return null;
          }
        })
    );

    let filteredDrafts = drafts.filter(d => d !== null);

    if (component) {
      filteredDrafts = filteredDrafts.filter(d => d.componentName === component);
    }

    // Sort by updatedAt descending
    filteredDrafts.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );

    return res.json({
      drafts: filteredDrafts,
      total: filteredDrafts.length
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to list drafts');
    return res.status(500).json({ error: 'Failed to load draft' });
  }
});

/**
 * DELETE /api/codegen/draft/:draftId
 * Delete a draft
 */
draftRouter.delete('/draft/:draftId', async (req, res) => {
  try {
    const { draftId } = req.params;
    const draftPath = path.join(DRAFTS_DIR, `${draftId}.json`);

    await fs.unlink(draftPath);

    logger.info({ draftId }, 'Draft deleted');

    return res.json({
      success: true,
      message: 'Draft deleted successfully'
    });
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'Draft not found' });
    }
    logger.error({ error }, 'Failed to delete draft');
    return res.status(500).json({ error: 'Failed to delete draft' });
  }
});

/**
 * POST /api/codegen/draft/:draftId/publish
 * Publish a draft (convert to published component)
 */
draftRouter.post('/draft/:draftId/publish', async (req, res) => {
  try {
    const { draftId } = req.params;
    const draftPath = path.join(DRAFTS_DIR, `${draftId}.json`);

    const content = await fs.readFile(draftPath, 'utf-8');
    const draft = JSON.parse(content);

    // Use the existing publish endpoint
    const publishResponse = await fetch('http://localhost:3100/api/publish', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        componentName: draft.componentName,
        canvasState: draft.canvasState
      })
    });

    if (!publishResponse.ok) {
      throw new Error('Failed to publish component');
    }

    // Delete draft after successful publish
    await fs.unlink(draftPath);

    logger.info({ draftId, componentName: draft.componentName }, 'Draft published and deleted');

    return res.json({
      success: true,
      message: 'Draft published successfully',
      componentName: draft.componentName
    });
  } catch (error: any) {
    logger.error({ error }, 'Failed to publish draft');
    return res.status(500).json({ error: 'Failed to delete draft' });
  }
});

/**
 * PUT /api/codegen/draft/:draftId
 * Update an existing draft
 */
draftRouter.put('/draft/:draftId', async (req, res) => {
  try {
    const { draftId } = req.params;
    const { canvasState } = req.body;
    const draftPath = path.join(DRAFTS_DIR, `${draftId}.json`);

    const content = await fs.readFile(draftPath, 'utf-8');
    const draft = JSON.parse(content);

    draft.canvasState = canvasState;
    draft.updatedAt = new Date().toISOString();

    await fs.writeFile(draftPath, JSON.stringify(draft, null, 2), 'utf-8');

    logger.info({ draftId }, 'Draft updated');

    return res.json({
      success: true,
      draft
    });
  } catch (error: any) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ error: 'Draft not found' });
    }
    logger.error({ error }, 'Failed to update draft');
    return res.status(500).json({ error: 'Failed to update draft' });
  }
});
