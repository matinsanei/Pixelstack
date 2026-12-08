/**
 * @file project.controller.ts
 * @description REST API for Multi-Tenant Project Management
 * Part of Phase 24: Multi-Tenant Project Isolation
 */

import { Router, Request, Response } from 'express';
import ProjectIsolationService from '../services/project-isolation.service';

const router: Router = Router();

// Middleware to inject projectService (assumes it's attached to req.app.locals)
const getProjectService = (req: Request): ProjectIsolationService => {
  return req.app.locals.projectService;
};

/**
 * GET /projects
 * List all projects for authenticated user
 */
router.get('/', async (req: Request, res: Response) => {
  try {
    const ownerId = req.headers['x-user-id'] as string;
    if (!ownerId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const status = (req.query.status as 'active' | 'archived' | 'all') || 'active';

    const projects = await getProjectService(req).listProjects(ownerId, status);

    return res.json({
      projects,
      total: projects.length,
    });
  } catch (error: any) {
    console.error('List projects failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /projects
 * Create new project
 */
router.post('/', async (req: Request, res: Response) => {
  try {
    const ownerId = req.headers['x-user-id'] as string;
    if (!ownerId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { name, settings } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Project name is required' });
    }

    const project = await getProjectService(req).createProject(name, ownerId, settings);

    return res.status(201).json({
      project,
      message: 'Project created successfully',
    });
  } catch (error: any) {
    console.error('Create project failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /projects/:projectId
 * Get project details
 */
router.get('/:projectId', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;

    const project = await getProjectService(req).getProject(projectId);

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    return res.json({ project });
  } catch (error: any) {
    console.error('Get project failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /projects/:projectId
 * Update project
 */
router.put('/:projectId', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const updates = req.body;

    const project = await getProjectService(req).updateProject(projectId, updates);

    res.json({
      project,
      message: 'Project updated successfully',
    });
  } catch (error: any) {
    console.error('Update project failed:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /projects/:projectId
 * Delete project (soft delete - archive)
 */
router.delete('/:projectId', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;

    await getProjectService(req).deleteProject(projectId);

    res.json({ message: 'Project archived successfully' });
  } catch (error: any) {
    console.error('Delete project failed:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /projects/:projectId/hard
 * Hard delete project (removes all data)
 */
router.delete('/:projectId/hard', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;

    await getProjectService(req).hardDeleteProject(projectId);

    res.json({ message: 'Project permanently deleted' });
  } catch (error: any) {
    console.error('Hard delete project failed:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /projects/:projectId/canvas
 * Get project canvas state
 */
router.get('/:projectId/canvas', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;

    const canvasState = await getProjectService(req).getProjectCanvasState(projectId);

    if (!canvasState) {
      return res.status(404).json({ error: 'Canvas state not found' });
    }

    return res.json({ canvasState });
  } catch (error: any) {
    console.error('Get canvas state failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * POST /projects/:projectId/canvas
 * Save project canvas state
 */
router.post('/:projectId/canvas', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const { state } = req.body;

    if (!state) {
      return res.status(400).json({ error: 'Canvas state is required' });
    }

    await getProjectService(req).saveProjectCanvasState(projectId, state);

    return res.json({ message: 'Canvas state saved successfully' });
  } catch (error: any) {
    console.error('Save canvas state failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /projects/:projectId/theme
 * Get project active theme
 */
router.get('/:projectId/theme', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;

    const theme = await getProjectService(req).getProjectTheme(projectId);

    if (!theme) {
      return res.status(404).json({ error: 'No active theme set' });
    }

    return res.json({ theme });
  } catch (error: any) {
    console.error('Get project theme failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * PUT /projects/:projectId/theme
 * Set project active theme
 */
router.put('/:projectId/theme', async (req: Request, res: Response) => {
  try {
    const { projectId } = req.params;
    const { themeId } = req.body;

    if (!themeId) {
      return res.status(400).json({ error: 'Theme ID is required' });
    }

    await getProjectService(req).setProjectTheme(projectId, themeId);

    return res.json({ message: 'Theme set successfully' });
  } catch (error: any) {
    console.error('Set project theme failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

/**
 * GET /projects/slug/:slug
 * Get project by slug
 */
router.get('/slug/:slug', async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;

    const project = await getProjectService(req).getProjectBySlug(slug);

    if (!project) {
      return res.status(404).json({ error: 'Project not found' });
    }

    return res.json({ project });
  } catch (error: any) {
    console.error('Get project by slug failed:', error);
    return res.status(500).json({ error: error.message });
  }
});

export default router;
