/**
 * @file theme.controller.ts
 * @description Theme Registry REST API
 * Manages global design tokens with versioning and multi-tenant support
 * Part of Phase 24: Global Token System
 */

import { Router, Request, Response } from 'express';
import type { Pool } from 'pg';
import { getThemeRegistry } from '../services/theme-registry.service';

const router: Router = Router();

/**
 * Initialize theme service with PostgreSQL pool
 */
export function createThemeRouter(pgPool: Pool): Router {
  const themeService = getThemeRegistry(pgPool);

  /**
   * GET /api/themes/:projectId
   * Get all themes for a project
   */
  router.get('/:projectId', async (req: Request, res: Response) => {
    try {
      const { projectId } = req.params;
      const themes = await themeService.getProjectThemes(projectId);

      res.json({
        success: true,
        data: themes,
        count: themes.length,
      });
    } catch (error) {
      console.error('Get themes error:', error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get themes',
      });
    }
  });

  /**
   * GET /api/themes/:projectId/active
   * Get active theme for a project
   */
  router.get('/:projectId/active', async (req: Request, res: Response) => {
    try {
      const { projectId } = req.params;
      const theme = await themeService.getActiveTheme(projectId);

      if (!theme) {
        return res.status(404).json({
          success: false,
          error: 'No active theme found for this project',
        });
      }

      return res.json({
        success: true,
        data: theme,
      });
    } catch (error) {
      console.error('Get active theme error:', error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get active theme',
      });
    }
  });

  /**
   * GET /api/themes/by-id/:themeId
   * Get theme by ID
   */
  router.get('/by-id/:themeId', async (req: Request, res: Response) => {
    try {
      const { themeId } = req.params;
      const theme = await themeService.getThemeById(themeId);

      if (!theme) {
        return res.status(404).json({
          success: false,
          error: 'Theme not found',
        });
      }

      return res.json({
        success: true,
        data: theme,
      });
    } catch (error) {
      console.error('Get theme by ID error:', error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to get theme',
      });
    }
  });

  /**
   * POST /api/themes
   * Create new theme
   */
  router.post('/', async (req: Request, res: Response) => {
    try {
      const { projectId, name, tokens, createdBy } = req.body;

      if (!projectId || !name) {
        return res.status(400).json({
          success: false,
          error: 'projectId and name are required',
        });
      }

      const theme = await themeService.createTheme(
        projectId,
        name,
        tokens,
        createdBy
      );

      return res.status(201).json({
        success: true,
        data: theme,
      });
    } catch (error) {
      console.error('Create theme error:', error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create theme',
      });
    }
  });

  /**
   * PATCH /api/themes/:themeId
   * Update theme
   */
  router.patch('/:themeId', async (req: Request, res: Response) => {
    try {
      const { themeId } = req.params;
      const { name, tokens, isActive } = req.body;

      const theme = await themeService.updateTheme(themeId, {
        name,
        tokens,
        isActive,
      });

      return res.json({
        success: true,
        data: theme,
      });
    } catch (error) {
      console.error('Update theme error:', error);
      const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
      return res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update theme',
      });
    }
  });

  /**
   * POST /api/themes/:themeId/activate
   * Set theme as active
   */
  router.post('/:themeId/activate', async (req: Request, res: Response) => {
    try {
      const { themeId } = req.params;

      const theme = await themeService.updateTheme(themeId, {
        isActive: true,
      });

      return res.json({
        success: true,
        data: theme,
        message: 'Theme activated successfully',
      });
    } catch (error) {
      console.error('Activate theme error:', error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to activate theme',
      });
    }
  });

  /**
   * DELETE /api/themes/:themeId
   * Delete theme
   */
  router.delete('/:themeId', async (req: Request, res: Response) => {
    try {
      const { themeId } = req.params;

      await themeService.deleteTheme(themeId);

      return res.json({
        success: true,
        message: 'Theme deleted successfully',
      });
    } catch (error) {
      console.error('Delete theme error:', error);
      const statusCode = error instanceof Error && error.message.includes('not found') ? 404 : 500;
      return res.status(statusCode).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to delete theme',
      });
    }
  });

  /**
   * GET /api/themes/:projectId/css
   * Get CSS variables for a project's active theme
   */
  router.get('/:projectId/css', async (req: Request, res: Response) => {
    try {
      const { projectId } = req.params;
      const theme = await themeService.getActiveTheme(projectId);

      if (!theme) {
        return res.status(404).json({
          success: false,
          error: 'No active theme found',
        });
      }

      const css = themeService.tokensToCSS(theme.tokens);

      res.setHeader('Content-Type', 'text/css');
      return res.send(css);
    } catch (error) {
      console.error('Get CSS error:', error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to generate CSS',
      });
    }
  });

  /**
   * GET /api/themes/:projectId/provider
   * Generate theme provider component
   */
  router.get('/:projectId/provider', async (req: Request, res: Response) => {
    try {
      const { projectId } = req.params;
      const theme = await themeService.getActiveTheme(projectId);

      if (!theme) {
        return res.status(404).json({
          success: false,
          error: 'No active theme found',
        });
      }

      const component = themeService.generateThemeProvider(projectId, theme.tokens);

      res.setHeader('Content-Type', 'text/plain');
      return res.send(component);
    } catch (error) {
      console.error('Generate provider error:', error);
      return res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : 'Failed to generate provider',
      });
    }
  });

  return router;
}

export default router;
