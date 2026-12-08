/**
 * Project API Routes
 * Manages project persistence and collaboration
 */

import express from 'express';

/** @type {express.Router} */
const router = express.Router();

// In-memory projects storage
const projects = new Map();

// List all projects
router.get('/', (req, res) => {
  const projectList = Array.from(projects.values()).map(p => ({
    id: p.id,
    name: p.name,
    description: p.description,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    elementsCount: p.canvas?.elements?.length || 0
  }));

  res.json({
    success: true,
    data: projectList,
    count: projectList.length,
    timestamp: new Date().toISOString()
  });
});

// Get project by ID
router.get('/:id', (req, res) => {
  const { id } = req.params;
  const project = projects.get(id);

  if (!project) {
    return res.status(404).json({
      success: false,
      error: 'Project not found',
      timestamp: new Date().toISOString()
    });
  }

  res.json({
    success: true,
    data: project,
    timestamp: new Date().toISOString()
  });
});

// Create new project
router.post('/', (req, res) => {
  const { name, description, canvas = {} } = req.body;

  if (!name) {
    return res.status(400).json({
      success: false,
      error: 'Project name is required',
      timestamp: new Date().toISOString()
    });
  }

  const project = {
    id: `project-${Date.now()}`,
    name,
    description: description || '',
    canvas: {
      elements: canvas.elements || [],
      selectedIds: canvas.selectedIds || [],
      metadata: canvas.metadata || {}
    },
    settings: {
      framework: 'react',
      styleApproach: 'tailwind',
      typescript: false
    },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  projects.set(project.id, project);

  res.status(201).json({
    success: true,
    data: project,
    timestamp: new Date().toISOString()
  });
});

// Update project
router.put('/:id', (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  const project = projects.get(id);

  if (!project) {
    return res.status(404).json({
      success: false,
      error: 'Project not found',
      timestamp: new Date().toISOString()
    });
  }

  const updatedProject = {
    ...project,
    ...updates,
    id: project.id, // Preserve ID
    createdAt: project.createdAt, // Preserve creation date
    updatedAt: new Date().toISOString()
  };

  projects.set(id, updatedProject);

  res.json({
    success: true,
    data: updatedProject,
    timestamp: new Date().toISOString()
  });
});

// Delete project
router.delete('/:id', (req, res) => {
  const { id } = req.params;

  if (!projects.has(id)) {
    return res.status(404).json({
      success: false,
      error: 'Project not found',
      timestamp: new Date().toISOString()
    });
  }

  projects.delete(id);

  res.json({
    success: true,
    message: 'Project deleted',
    timestamp: new Date().toISOString()
  });
});

// Export project
router.get('/:id/export', (req, res) => {
  const { id } = req.params;
  const { format = 'json' } = req.query;

  const project = projects.get(id);

  if (!project) {
    return res.status(404).json({
      success: false,
      error: 'Project not found',
      timestamp: new Date().toISOString()
    });
  }

  if (format === 'json') {
    res.json({
      success: true,
      data: project,
      timestamp: new Date().toISOString()
    });
  } else {
    res.status(400).json({
      success: false,
      error: 'Unsupported format',
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
