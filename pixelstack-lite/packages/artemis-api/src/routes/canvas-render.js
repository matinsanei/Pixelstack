/**
 * Canvas Rendering API Routes
 * Manages Konva and WebGL canvas rendering using artemis-canvas package
 */

import express from 'express';
import { KonvaCanvas } from '../lib/canvas/KonvaCanvas.js';
import { WebGLCanvas } from '../lib/canvas/WebGLCanvas.js';
import { WebGLShaderManager } from '../lib/canvas/WebGLShaderManager.js';

/** @type {express.Router} */
const router = express.Router();

// In-memory canvas instances (in production, use session management)
const canvasInstances = new Map();
const shaderManagers = new Map();

/**
 * Create new Konva canvas instance
 * POST /api/canvas-render/konva/create
 */
router.post('/konva/create', async (req, res) => {
  try {
    const { width = 800, height = 600, options = {} } = req.body;
    
    const canvasId = `konva-${Date.now()}`;
    const canvas = new KonvaCanvas({
      width,
      height,
      ...options
    });

    canvasInstances.set(canvasId, canvas);

    res.json({
      success: true,
      data: {
        canvasId,
        width,
        height,
        type: 'konva',
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Add layer to Konva canvas
 * POST /api/canvas-render/konva/:canvasId/layer
 */
router.post('/konva/:canvasId/layer', async (req, res) => {
  try {
    const { canvasId } = req.params;
    const { name, elements = [] } = req.body;

    const canvas = canvasInstances.get(canvasId);
    if (!canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    const layer = canvas.addLayer(name);
    
    // Add elements to layer
    for (const element of elements) {
      canvas.addElement(layer, element);
    }

    res.json({
      success: true,
      data: {
        layerId: layer.id(),
        name,
        elementCount: elements.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Render Konva canvas to image
 * POST /api/canvas-render/konva/:canvasId/render
 */
router.post('/konva/:canvasId/render', async (req, res) => {
  try {
    const { canvasId } = req.params;
    const { format = 'png', quality = 1 } = req.body;

    const canvas = canvasInstances.get(canvasId);
    if (!canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    const dataUrl = canvas.toDataURL({
      mimeType: `image/${format}`,
      quality
    });

    res.json({
      success: true,
      data: {
        format,
        dataUrl,
        renderedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Create WebGL canvas instance
 * POST /api/canvas-render/webgl/create
 */
router.post('/webgl/create', async (req, res) => {
  try {
    const { width = 800, height = 600, options = {} } = req.body;
    
    const canvasId = `webgl-${Date.now()}`;
    const canvas = new WebGLCanvas({
      width,
      height,
      ...options
    });

    canvasInstances.set(canvasId, canvas);

    res.json({
      success: true,
      data: {
        canvasId,
        width,
        height,
        type: 'webgl',
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Initialize shader manager for WebGL canvas
 * POST /api/canvas-render/webgl/:canvasId/shader
 */
router.post('/webgl/:canvasId/shader', async (req, res) => {
  try {
    const { canvasId } = req.params;
    const { vertexShader, fragmentShader, uniforms = {} } = req.body;

    const canvas = canvasInstances.get(canvasId);
    if (!canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    const shaderManager = new WebGLShaderManager(canvas.gl);
    const program = shaderManager.createProgram(vertexShader, fragmentShader);
    
    shaderManagers.set(canvasId, shaderManager);

    res.json({
      success: true,
      data: {
        canvasId,
        programId: program,
        uniforms: Object.keys(uniforms),
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Render WebGL canvas with shader
 * POST /api/canvas-render/webgl/:canvasId/render
 */
router.post('/webgl/:canvasId/render', async (req, res) => {
  try {
    const { canvasId } = req.params;
    const { uniforms = {} } = req.body;

    const canvas = canvasInstances.get(canvasId);
    const shaderManager = shaderManagers.get(canvasId);

    if (!canvas || !shaderManager) {
      return res.status(404).json({
        success: false,
        error: 'Canvas or shader manager not found'
      });
    }

    // Set uniforms
    shaderManager.setUniforms(uniforms);

    // Render
    canvas.render();

    res.json({
      success: true,
      data: {
        canvasId,
        uniforms,
        renderedAt: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Get canvas snapshot
 * GET /api/canvas-render/:canvasId/snapshot
 */
router.get('/:canvasId/snapshot', async (req, res) => {
  try {
    const { canvasId } = req.params;

    const canvas = canvasInstances.get(canvasId);
    if (!canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    const snapshot = canvas.toDataURL();

    res.json({
      success: true,
      data: {
        canvasId,
        snapshot,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * Delete canvas instance
 * DELETE /api/canvas-render/:canvasId
 */
router.delete('/:canvasId', (req, res) => {
  try {
    const { canvasId } = req.params;

    const canvas = canvasInstances.get(canvasId);
    if (!canvas) {
      return res.status(404).json({
        success: false,
        error: 'Canvas not found'
      });
    }

    // Cleanup
    canvas.destroy?.();
    canvasInstances.delete(canvasId);
    shaderManagers.delete(canvasId);

    res.json({
      success: true,
      message: 'Canvas deleted',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

/**
 * List all canvas instances
 * GET /api/canvas-render/list
 */
router.get('/list', (req, res) => {
  try {
    const canvases = Array.from(canvasInstances.entries()).map(([id, canvas]) => ({
      id,
      type: id.startsWith('konva-') ? 'konva' : 'webgl',
      width: canvas.width,
      height: canvas.height
    }));

    res.json({
      success: true,
      data: {
        canvases,
        total: canvases.length
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
});

export default router;
