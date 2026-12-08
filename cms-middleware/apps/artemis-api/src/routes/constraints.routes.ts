/**
 * @fileoverview Canvas Constraints & Grid Routes
 * @module routes/constraints
 * 
 * Geometric intelligence endpoints for constraint-based layouts
 */

import { Router } from 'express';
import { clusterDetector } from '../services/cluster-detector.service.js';
import type { Element } from '../schemas/canvas.js';

const router: Router = Router();

/**
 * GET /api/canvas/constraints
 * 
 * Analyze canvas elements and return active guide lines,
 * layout clusters, and alignment constraints
 * 
 * @query elements - JSON string of Element[]
 * @returns LayoutAnalysis with guide lines, clusters, recommendations
 */
router.post('/constraints', async (req, res, next) => {
  try {
    const { elements } = req.body;

    if (!elements || !Array.isArray(elements)) {
      return res.status(400).json({
        status: 'fail',
        message: 'elements array is required',
      });
    }

    // Analyze layout
    const analysis = clusterDetector.analyzeLayout(elements as Element[]);

    return res.json({
      status: 'success',
      data: analysis,
      meta: {
        timestamp: new Date().toISOString(),
        elementsAnalyzed: elements.length,
        clustersFound: analysis.clusters.length,
        guideLinesGenerated: analysis.guideLines.length,
      },
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/canvas/snap
 * 
 * Calculate snap position for an element being moved
 * Returns suggested snap coordinates based on proximity to other elements
 * 
 * @body movingElement - Element being moved
 * @body otherElements - All other elements in canvas
 * @returns Snap suggestions with guide lines
 */
router.post('/snap', async (req, res, next) => {
  try {
    const { movingElement, otherElements } = req.body;

    if (!movingElement || !otherElements) {
      return res.status(400).json({
        status: 'fail',
        message: 'movingElement and otherElements are required',
      });
    }

    const allElements = [movingElement, ...otherElements];
    const analysis = clusterDetector.analyzeLayout(allElements);

    // Filter guide lines related to moving element
    const relevantGuides = analysis.guideLines.filter(guide =>
      guide.elements.includes(movingElement.id)
    );

    return res.json({
      status: 'success',
      data: {
        snapSuggestions: relevantGuides,
        nearbyElements: analysis.elementBoxes
          .filter(box => box.elementId !== movingElement.id)
          .slice(0, 5), // Top 5 nearest
        recommendedPosition: {
          x: movingElement.style?.left || 0,
          y: movingElement.style?.top || 0,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/canvas/optimize
 * 
 * Optimize canvas layout by converting absolute positions
 * to semantic Flex/Grid layouts using StateRefactorService
 * 
 * @body elements - Canvas elements
 * @returns Optimized element tree with layout containers
 */
router.post('/optimize', async (req, res, next) => {
  try {
    const { elements, minConfidence = 0.8 } = req.body;

    if (!elements || !Array.isArray(elements)) {
      return res.status(400).json({
        status: 'fail',
        message: 'elements array is required',
      });
    }

    const { stateRefactor } = await import('../services/state-refactor.service.js');
    
    const result = stateRefactor.refactorState(elements, {
      minConfidence,
      preserveOrder: true,
      generateIds: true,
    });

    return res.json({
      status: 'success',
      data: result,
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * GET /api/canvas/guides
 * 
 * Get magnetic alignment guide lines for Admin Cockpit
 * Provides real-time visual snapping feedback
 * 
 * @query elements - JSON stringified array of canvas elements
 * @returns Guide lines and cluster information
 */
router.get('/guides', async (req, res, next) => {
  try {
    const { elements } = req.query;

    if (!elements || typeof elements !== 'string') {
      return res.status(400).json({
        status: 'fail',
        message: 'elements query parameter required (JSON string)',
      });
    }

    const parsedElements = JSON.parse(elements);
    
    if (!Array.isArray(parsedElements)) {
      return res.status(400).json({
        status: 'fail',
        message: 'elements must be an array',
      });
    }

    const analysis = clusterDetector.analyzeLayout(parsedElements);

    return res.json({
      status: 'success',
      data: {
        guideLines: analysis.guideLines,
        clusters: analysis.clusters.map(c => ({
          id: c.id,
          elementIds: c.elements,
          layoutType: c.layoutType,
          confidence: c.confidence,
          boundingBox: c.boundingBox,
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
});

/**
 * POST /api/canvas/snap-realtime
 * 
 * Real-time proximity solver for drag operations
 * Forces element to snap to Tailwind grid (4px increments)
 * 
 * @body element - Element being dragged
 * @body canvasElements - All other canvas elements
 * @body threshold - Snap threshold in pixels (default: 8)
 * @returns Snapped position with Tailwind units
 */
router.post('/snap-realtime', async (req, res, next) => {
  try {
    const { element, canvasElements, threshold = 8 } = req.body;

    if (!element || !canvasElements) {
      return res.status(400).json({
        status: 'fail',
        message: 'element and canvasElements required',
      });
    }

    const { createGeometricBox, detectAlignment, snapToTailwind } = await import('../utils/geometry.js');
    
    // Convert to geometric boxes
    const movingBox = createGeometricBox(
      {
        x: parseFloat(element.style?.left) || 0,
        y: parseFloat(element.style?.top) || 0,
        width: parseFloat(element.style?.width) || 100,
        height: parseFloat(element.style?.height) || 100,
      },
      element.id || 'moving',
      element.type || 'container'
    );

    const staticBoxes = canvasElements.map((el: any) =>
      createGeometricBox(
        {
          x: parseFloat(el.style?.left) || 0,
          y: parseFloat(el.style?.top) || 0,
          width: parseFloat(el.style?.width) || 100,
          height: parseFloat(el.style?.height) || 100,
        },
        el.id || 'el',
        el.type || 'container'
      )
    );

    // Find nearest snap points
    const allMatches = staticBoxes.flatMap((staticBox: any) => 
      detectAlignment(movingBox, staticBox, threshold)
    );

    // Sort by distance
    const sortedMatches = allMatches.sort((a: any, b: any) => a.distance - b.distance);

    if (sortedMatches.length === 0) {
      return res.json({
        status: 'success',
        data: {
          snapped: false,
          position: {
            left: movingBox.left,
            top: movingBox.top,
          },
        },
      });
    }

    // Use closest match
    const bestMatch = sortedMatches[0];
    
    // Calculate snapped position
    let snappedLeft = movingBox.left;
    let snappedTop = movingBox.top;

    if (['LEFT', 'RIGHT', 'CENTER_X'].includes(bestMatch.alignmentType)) {
      snappedLeft = bestMatch.snapPosition - (bestMatch.alignmentType === 'LEFT' ? 0 : 
                    bestMatch.alignmentType === 'RIGHT' ? movingBox.width : movingBox.width / 2);
    }

    if (['TOP', 'BOTTOM', 'CENTER_Y'].includes(bestMatch.alignmentType)) {
      snappedTop = bestMatch.snapPosition - (bestMatch.alignmentType === 'TOP' ? 0 :
                   bestMatch.alignmentType === 'BOTTOM' ? movingBox.height : movingBox.height / 2);
    }

    // Snap to Tailwind grid (4px increments)
    const leftSnap = snapToTailwind(snappedLeft);
    const topSnap = snapToTailwind(snappedTop);

    return res.json({
      status: 'success',
      data: {
        snapped: true,
        position: {
          left: leftSnap.pixels,
          top: topSnap.pixels,
        },
        alignmentType: bestMatch.alignmentType,
        targetElement: bestMatch.targetId,
        distance: bestMatch.distance,
        tailwind: {
          left: leftSnap.spacing,
          top: topSnap.spacing,
        },
      },
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
