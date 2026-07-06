/**
 * Effects API Routes
 * Manages CSS effects, animations, and GSAP timelines using artemis-effects package
 */

import express from 'express';
import { EffectPluginRegistry } from '../lib/effects/core/registry.ts';
import { EffectEngine } from '../lib/effects/core/engine.ts';

/** @type {express.Router} */
const router = express.Router();

// Use singleton Effect Registry
const effectRegistry = EffectPluginRegistry;
const effectEngine = new EffectEngine();

// Get all effects (from artemis-effects package)
router.get('/list', (req, res) => {
  try {
    const effects = effectRegistry.getAll();
    
    res.json({
      success: true,
      data: {
        total: effects.length,
        effects: effects.map(effect => ({
          id: effect.id,
          name: effect.name,
          type: effect.type,
          category: effect.category,
          description: effect.description
        }))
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

// Get effect by ID
router.get('/:id', (req, res) => {
  try {
    const { id } = req.params;
    const effect = effectRegistry.get(id);

    if (!effect) {
      return res.status(404).json({
        success: false,
        error: 'Effect not found',
        timestamp: new Date().toISOString()
      });
    }

    res.json({
      success: true,
      data: effect,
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

// Apply effect to element
router.post('/apply', (req, res) => {
  try {
    const { elementId, effectId, options = {} } = req.body;

    if (!elementId || !effectId) {
      return res.status(400).json({
        success: false,
        error: 'elementId and effectId are required',
        timestamp: new Date().toISOString()
      });
    }

    const effect = effectRegistry.get(effectId);

    if (!effect) {
      return res.status(404).json({
        success: false,
        error: 'Effect not found',
        timestamp: new Date().toISOString()
      });
    }

    // Apply effect with options
    const appliedEffect = effectEngine.apply(effect, { ...options, elementId });

    res.json({
      success: true,
      data: {
        elementId,
        effect: appliedEffect,
        appliedAt: new Date().toISOString()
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

// Create custom effect
router.post('/custom', (req, res) => {
  try {
    const { name, type, css, gsap } = req.body;

    if (!name || (!css && !gsap)) {
      return res.status(400).json({
        success: false,
        error: 'name and (css or gsap) are required',
        timestamp: new Date().toISOString()
      });
    }

    const customEffect = effectManager.createCustomEffect({
      name,
      type: type || 'custom',
      css,
      gsap,
      custom: true
    });

    res.json({
      success: true,
      data: customEffect,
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
