/**
 * @fileoverview Layout Cluster Detection Engine
 * @module services/cluster-detector
 * 
 * AI-powered detection of layout patterns from element positions
 * Converts absolute positioning to semantic Flex/Grid layouts
 */

import type { Element } from '../schemas/canvas.js';
import type {
  GeometricBox,
  LayoutCluster,
  // TailwindSpacing,
  LayoutAnalysis,
  // GuideLine,
  Constraint,
  LayoutRecommendation,
} from '../types/geometry.js';
import {
  createGeometricBox,
  snapToTailwind,
  generateGuideLines,
  areHorizontallyAligned,
  areVerticallyAligned,
  calculateUniformGap,
  sortBoxesInReadingOrder,
  DEFAULT_SNAP_THRESHOLD,
} from '../utils/geometry.js';
import { logger } from '../config/logger.js';

/**
 * Layout Cluster Detector Service
 */
class ClusterDetectorService {
  /**
   * Analyze canvas elements and detect layout patterns
   */
  analyzeLayout(elements: Element[]): LayoutAnalysis {
    const startTime = Date.now();

    // Convert elements to geometric boxes
    const boxes = this.elementsToBoxes(elements);

    // Generate guide lines
    const guideLines = generateGuideLines(boxes);

    // Detect clusters
    const clusters = this.detectClusters(boxes);

    // Generate constraints
    const constraints = this.generateConstraints(boxes, clusters);

    // Generate recommendations
    const recommendations = this.generateRecommendations(clusters, boxes);

    const duration = Date.now() - startTime;
    logger.info({ duration, clusters: clusters.length }, 'Layout analysis complete');

    return {
      clusters,
      guideLines,
      constraints,
      gridConfig: {
        enabled: true,
        spacing: 4,
        showGuides: true,
        snapThreshold: DEFAULT_SNAP_THRESHOLD,
        guidesOpacity: 0.3,
      },
      elementBoxes: boxes,
      recommendations,
    };
  }

  /**
   * Convert elements to geometric boxes
   */
  private elementsToBoxes(elements: Element[]): GeometricBox[] {
    return elements
      .filter(el => el.style?.position === 'absolute' || !el.style?.position)
      .map((el, index) => {
        const x = this.parseStyleValue(el.style?.left) || 0;
        const y = this.parseStyleValue(el.style?.top) || 0;
        const width = this.parseStyleValue(el.style?.width) || 100;
        const height = this.parseStyleValue(el.style?.height) || 100;

        return createGeometricBox(
          { x, y, width, height },
          el.id || `element-${index}`,
          el.type
        );
      });
  }

  /**
   * Parse CSS value to number (handles px, rem, etc)
   */
  private parseStyleValue(value: string | number | undefined): number {
    if (typeof value === 'number') return value;
    if (!value) return 0;
    return parseFloat(String(value).replace(/[^0-9.-]/g, ''));
  }

  /**
   * Detect layout clusters using spatial analysis
   */
  private detectClusters(boxes: GeometricBox[]): LayoutCluster[] {
    const clusters: LayoutCluster[] = [];
    const used = new Set<string>();

    // Sort boxes by position
    const sorted = sortBoxesInReadingOrder(boxes);

    for (let i = 0; i < sorted.length; i++) {
      const currentBox = sorted[i];
      if (!currentBox || used.has(currentBox.elementId)) continue;

      // Try to find horizontal row
      const rowCluster = this.detectHorizontalCluster(sorted, i, used);
      if (rowCluster) {
        clusters.push(rowCluster);
        rowCluster.elements.forEach(id => used.add(id));
        continue;
      }

      // Try to find vertical column
      const colCluster = this.detectVerticalCluster(sorted, i, used);
      if (colCluster) {
        clusters.push(colCluster);
        colCluster.elements.forEach(id => used.add(id));
        continue;
      }

      // Try to find grid
      const gridCluster = this.detectGridCluster(sorted, i, used);
      if (gridCluster) {
        clusters.push(gridCluster);
        gridCluster.elements.forEach(id => used.add(id));
        continue;
      }
    }

    return clusters;
  }

  /**
   * Detect horizontal flex row
   */
  private detectHorizontalCluster(
    boxes: GeometricBox[],
    startIndex: number,
    used: Set<string>
  ): LayoutCluster | null {
    const startBox = boxes[startIndex];
    if (!startBox) return null;
    
    const candidates: GeometricBox[] = [startBox];

    // Find boxes on same horizontal line
    for (let i = startIndex + 1; i < boxes.length; i++) {
      const currentBox = boxes[i];
      if (!currentBox || used.has(currentBox.elementId)) continue;

      const isAligned = areHorizontallyAligned([...candidates, currentBox]);
      if (isAligned) {
        candidates.push(currentBox);
      }
    }

    // Need at least 2 elements for a cluster
    if (candidates.length < 2) return null;

    // Sort by X position
    candidates.sort((a, b) => a.left - b.left);

    // Calculate gap
    const gap = calculateUniformGap(candidates);
    if (gap === null) return null; // Not uniform

    const snapped = snapToTailwind(gap);

    // Calculate bounding box
    const minX = Math.min(...candidates.map(b => b.left));
    const maxX = Math.max(...candidates.map(b => b.right));
    const minY = Math.min(...candidates.map(b => b.top));
    const maxY = Math.max(...candidates.map(b => b.bottom));

    return {
      id: `flex-row-${Date.now()}`,
      elements: candidates.map(b => b.elementId),
      layoutType: 'flex-row',
      boundingBox: {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      },
      gap: snapped.spacing,
      alignment: 'center',
      confidence: 0.9,
    };
  }

  /**
   * Detect vertical flex column
   */
  private detectVerticalCluster(
    boxes: GeometricBox[],
    startIndex: number,
    used: Set<string>
  ): LayoutCluster | null {
    const startBox = boxes[startIndex];
    if (!startBox) return null;
    
    const candidates: GeometricBox[] = [startBox];

    // Find boxes in same vertical line
    for (let i = startIndex + 1; i < boxes.length; i++) {
      const currentBox = boxes[i];
      if (!currentBox || used.has(currentBox.elementId)) continue;

      const isAligned = areVerticallyAligned([...candidates, currentBox]);
      if (isAligned) {
        candidates.push(currentBox);
      }
    }

    if (candidates.length < 2) return null;

    // Sort by Y position
    candidates.sort((a, b) => a.top - b.top);

    // Calculate vertical gap
    const gaps: number[] = [];
    for (let i = 0; i < candidates.length - 1; i++) {
      const current = candidates[i];
      const next = candidates[i + 1];
      if (current && next) {
        gaps.push(next.top - current.bottom);
      }
    }

    const avgGap = gaps.reduce((sum, g) => sum + g, 0) / gaps.length;
    const snapped = snapToTailwind(avgGap);

    const minX = Math.min(...candidates.map(b => b.left));
    const maxX = Math.max(...candidates.map(b => b.right));
    const minY = Math.min(...candidates.map(b => b.top));
    const maxY = Math.max(...candidates.map(b => b.bottom));

    return {
      id: `flex-col-${Date.now()}`,
      elements: candidates.map(b => b.elementId),
      layoutType: 'flex-col',
      boundingBox: {
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
      },
      gap: snapped.spacing,
      alignment: 'center',
      confidence: 0.9,
    };
  }

  /**
   * Detect CSS Grid layout
   */
  private detectGridCluster(
    _boxes: GeometricBox[],
    _startIndex: number,
    _used: Set<string>
  ): LayoutCluster | null {
    // Grid detection requires more sophisticated algorithm
    // For now, skip - can be enhanced later
    return null;
  }

  /**
   * Generate constraints between elements
   */
  private generateConstraints(
    _boxes: GeometricBox[],
    clusters: LayoutCluster[]
  ): Constraint[] {
    const constraints: Constraint[] = [];

    // Add cluster grouping constraints
    clusters.forEach(cluster => {
      cluster.elements.forEach((elementId, index) => {
        if (index > 0) {
          constraints.push({
            id: `constraint-${Date.now()}-${index}`,
            sourceId: elementId,
            targetId: cluster.elements[index - 1],
            type: 'group',
            priority: 10,
          });
        }
      });
    });

    return constraints;
  }

  /**
   * Generate AI recommendations
   */
  private generateRecommendations(
    clusters: LayoutCluster[],
    _boxes: GeometricBox[]
  ): LayoutRecommendation[] {
    const recommendations: LayoutRecommendation[] = [];

    clusters.forEach(cluster => {
      if (cluster.confidence > 0.8) {
        recommendations.push({
          type: cluster.layoutType === 'flex-row' ? 'convert-to-flex' : 'convert-to-grid',
          elementIds: cluster.elements,
          reason: `Detected ${cluster.elements.length} elements aligned ${cluster.layoutType === 'flex-row' ? 'horizontally' : 'vertically'} with uniform spacing`,
          confidence: cluster.confidence,
          suggestedCode: this.generateClusterCode(cluster),
        });
      }
    });

    return recommendations;
  }

  /**
   * Generate sample code for cluster
   */
  private generateClusterCode(cluster: LayoutCluster): string {
    const flexDirection = cluster.layoutType === 'flex-row' ? 'row' : 'column';
    return `<div className="flex flex-${flexDirection} gap-${cluster.gap} items-center">
  {/* ${cluster.elements.length} items */}
</div>`;
  }
}

// Singleton
export const clusterDetector = new ClusterDetectorService();
