/**
 * Canvas API Routes
 * Manages canvas state and element operations using artemis-core package
 */

import express from 'express';
import { useStore } from '../lib/core/index.ts';
import { eventBus } from '../lib/core/index.ts';

/** @type {express.Router} */
const router = express.Router();

// Initialize store
const store = useStore.getState();

// Subscribe to canvas events
eventBus.on('element:added', (data) => {
  console.log('[Canvas] Element added:', data.id);
});

eventBus.on('element:updated', (data) => {
  console.log('[Canvas] Element updated:', data.id);
});

eventBus.on('element:deleted', (data) => {
  console.log('[Canvas] Element deleted:', data.id);
});

// Get canvas state
router.get('/state', (req, res) => {
  try {
    const state = useStore.getState();
    
    res.json({
      success: true,
      data: {
        elements: state.elements,
        selectedIds: state.selectedIds,
        metadata: {
          lastModified: new Date().toISOString(),
          version: '1.0.0',
          elementCount: state.elements.length
        }
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Update canvas state
router.post('/state', (req, res) => {
  try {
    const { elements, selectedIds } = req.body;
    
    if (elements) {
      canvasEngine.setState({
        elements,
        selectedIds: selectedIds || []
      });
    }

    const state = canvasEngine.getState();

    res.json({
      success: true,
      data: {
        elements: state.elements,
        selectedIds: state.selectedIds,
        metadata: {
          lastModified: new Date().toISOString()
        }
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Add element
router.post('/elements', (req, res) => {
  try {
    const element = req.body;
    
    const newElement = {
      ...element,
      id: element.id || `element-${Date.now()}`,
      createdAt: new Date().toISOString()
    };

    useStore.getState().addElement(newElement);

    res.json({
      success: true,
      data: newElement,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Update element
router.put('/elements/:id', (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    useStore.getState().updateElement(id, {
      ...updates,
      updatedAt: new Date().toISOString()
    });

    const state = useStore.getState();
    const updatedElement = state.elements.find(el => el.id === id);

    if (!updatedElement) {
      return res.status(404).json({
        success: false,
        error: 'Element not found',
        timestamp: new Date().toISOString()
      });
    }

    res.json({
      success: true,
      data: updatedElement,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Delete element
router.delete('/elements/:id', (req, res) => {
  try {
    const { id } = req.params;
    
    useStore.getState().deleteElement(id);

    res.json({
      success: true,
      message: 'Element deleted',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    if (error.message.includes('not found')) {
      return res.status(404).json({
        success: false,
        error: 'Element not found',
        timestamp: new Date().toISOString()
      });
    }
    
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Undo
router.post('/undo', (req, res) => {
  try {
    useStore.getState().undo();
    const state = useStore.getState();

    res.json({
      success: true,
      data: {
        elements: state.elements,
        selectedIds: state.selectedIds
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message || 'Cannot undo',
      timestamp: new Date().toISOString()
    });
  }
});

// Redo
router.post('/redo', (req, res) => {
  try {
    useStore.getState().redo();
    const state = useStore.getState();

    res.json({
      success: true,
      data: {
        elements: state.elements,
        selectedIds: state.selectedIds
      },
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message || 'Cannot redo',
      timestamp: new Date().toISOString()
    });
  }
});

// Clear canvas
router.post('/clear', (req, res) => {
  try {
    useStore.getState().clear();

    res.json({
      success: true,
      message: 'Canvas cleared',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

export default router;
