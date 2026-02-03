/**
 * @fileoverview State Refactor Service
 * @module services/state-refactor
 * 
 * Transforms "Messy Pixels" into "Structured Semantic Layouts"
 * Mutates canvas state by wrapping detected clusters into semantic containers
 */

import type { Element } from '../schemas/canvas.js';
import type { LayoutCluster } from '../types/geometry.js';
import { clusterDetector } from './cluster-detector.service.js';
import { spacingToClass } from '../utils/geometry.js';
import { logger } from '../config/logger.js';

/**
 * Refactored element tree result
 */
export interface RefactorResult {
  elements: Element[];
  clustersApplied: number;
  removedElements: string[];
  addedContainers: string[];
  report: RefactorReport;
}

export interface RefactorReport {
  originalCount: number;
  finalCount: number;
  layoutsCreated: number;
  elementsGrouped: number;
  codeReduction: string;
}

/**
 * State Refactor Service
 */
class StateRefactorService {
  /**
   * Refactor canvas state: Convert absolute positions to semantic layouts
   * 
   * @param elements - Current canvas elements
   * @param options - Refactor options
   * @returns Refactored element tree
   */
  refactorState(
    elements: Element[],
    options: {
      minConfidence?: number;
      preserveOrder?: boolean;
      generateIds?: boolean;
    } = {}
  ): RefactorResult {
    const startTime = Date.now();
    const { minConfidence = 0.8, preserveOrder: _preserveOrder = true, generateIds = true } = options;

    // Analyze layout
    const analysis = clusterDetector.analyzeLayout(elements);

    // Filter high-confidence clusters
    const validClusters = analysis.clusters.filter(c => c.confidence >= minConfidence);

    if (validClusters.length === 0) {
      logger.info('No high-confidence clusters found');
      return {
        elements,
        clustersApplied: 0,
        removedElements: [],
        addedContainers: [],
        report: {
          originalCount: elements.length,
          finalCount: elements.length,
          layoutsCreated: 0,
          elementsGrouped: 0,
          codeReduction: '0%',
        },
      };
    }

    // Apply refactoring
    const result = this.applyClusterRefactoring(elements, validClusters, { generateIds });

    const duration = Date.now() - startTime;
    logger.info(
      { 
        duration, 
        clustersApplied: result.clustersApplied,
        layoutsCreated: result.report.layoutsCreated,
      },
      'State refactoring complete'
    );

    return result;
  }

  /**
   * Apply cluster-based refactoring to element tree
   */
  private applyClusterRefactoring(
    elements: Element[],
    clusters: LayoutCluster[],
    options: { generateIds: boolean }
  ): RefactorResult {
    const newElements: Element[] = [];
    const processedIds = new Set<string>();
    const addedContainers: string[] = [];

    // Sort clusters by number of elements (larger first)
    const sortedClusters = [...clusters].sort((a, b) => b.elements.length - a.elements.length);

    // Create container for each cluster
    for (const cluster of sortedClusters) {
      // Skip if any element already processed
      if (cluster.elements.some(id => processedIds.has(id))) {
        continue;
      }

      // Get cluster elements
      const clusterElements = elements.filter(el => cluster.elements.includes(el.id || ''));
      
      if (clusterElements.length === 0) continue;

      // Mark as processed
      cluster.elements.forEach(id => processedIds.add(id));

      // Create semantic container
      const container = this.createSemanticContainer(cluster, clusterElements, options);
      newElements.push(container);
      addedContainers.push(container.id || cluster.id);
    }

    // Add remaining elements (not in any cluster)
    for (const element of elements) {
      if (!processedIds.has(element.id || '')) {
        newElements.push(element);
      }
    }

    // Calculate metrics
    const originalCount = elements.length;
    const finalCount = newElements.length;
    const layoutsCreated = addedContainers.length;
    const elementsGrouped = Array.from(processedIds).length;
    const codeReduction = Math.round(((originalCount - finalCount) / originalCount) * 100);

    return {
      elements: newElements,
      clustersApplied: sortedClusters.length,
      removedElements: Array.from(processedIds),
      addedContainers,
      report: {
        originalCount,
        finalCount,
        layoutsCreated,
        elementsGrouped,
        codeReduction: `${codeReduction}%`,
      },
    };
  }

  /**
   * Create semantic container from cluster
   */
  private createSemanticContainer(
    cluster: LayoutCluster,
    elements: Element[],
    options: { generateIds: boolean }
  ): Element {
    const containerId = options.generateIds 
      ? `container-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
      : cluster.id;

    // Build Tailwind classes
    const classes: string[] = ['flex'];

    // Direction
    if (cluster.layoutType === 'flex-row') {
      classes.push('flex-row');
    } else if (cluster.layoutType === 'flex-col') {
      classes.push('flex-col');
    }

    // Gap
    if (cluster.gap > 0) {
      classes.push(spacingToClass(cluster.gap, 'gap'));
    }

    // Alignment
    if (cluster.alignment === 'center') {
      classes.push('items-center', 'justify-center');
    } else if (cluster.alignment === 'start') {
      classes.push('items-start', 'justify-start');
    } else if (cluster.alignment === 'end') {
      classes.push('items-end', 'justify-end');
    }

    // Remove absolute positioning from children
    const children = elements.map(el => ({
      ...el,
      style: {
        ...el.style,
        position: undefined,
        left: undefined,
        top: undefined,
      },
    }));

    // Create container
    return {
      id: containerId,
      type: 'container',
      className: classes.join(' '),
      attributes: {
        'data-cluster-id': cluster.id,
        'data-layout-type': cluster.layoutType,
        'data-confidence': cluster.confidence.toString(),
      },
      children,
      style: {
        // Preserve cluster bounding box position
        position: 'absolute',
        left: `${cluster.boundingBox.x}px`,
        top: `${cluster.boundingBox.y}px`,
        width: `${cluster.boundingBox.width}px`,
        height: `${cluster.boundingBox.height}px`,
      },
    };
  }

  /**
   * Apply single cluster refactoring (for real-time updates)
   */
  refactorCluster(
    elements: Element[],
    clusterElementIds: string[]
  ): Element | null {
    // Get cluster elements
    const clusterElements = elements.filter(el => clusterElementIds.includes(el.id || ''));
    
    if (clusterElements.length < 2) return null;

    // Analyze just these elements
    const analysis = clusterDetector.analyzeLayout(clusterElements);
    
    if (analysis.clusters.length === 0) return null;

    const cluster = analysis.clusters[0];
    
    if (cluster.confidence < 0.8) return null;

    // Create container
    return this.createSemanticContainer(cluster, clusterElements, { generateIds: true });
  }

  /**
   * Optimize existing container (improve classes)
   */
  optimizeContainer(container: Element): Element {
    // Use tailwind-merge logic
    const classes = (container.className || '').split(' ').filter(Boolean);
    
    // Remove duplicates
    const uniqueClasses = Array.from(new Set(classes));
    
    // Sort classes (utilities, modifiers, custom)
    const sorted = this.sortTailwindClasses(uniqueClasses as string[]);

    return {
      ...container,
      className: sorted.join(' '),
    };
  }

  /**
   * Sort Tailwind classes in optimal order
   */
  private sortTailwindClasses(classes: string[]): string[] {
    const order = {
      layout: ['flex', 'grid', 'block', 'inline', 'inline-block'],
      flexbox: ['flex-row', 'flex-col', 'flex-wrap', 'items-', 'justify-', 'gap-'],
      spacing: ['p-', 'px-', 'py-', 'm-', 'mx-', 'my-'],
      sizing: ['w-', 'h-', 'min-', 'max-'],
      colors: ['bg-', 'text-', 'border-'],
      effects: ['shadow-', 'rounded-', 'opacity-'],
    };

    return classes.sort((a, b) => {
      for (const group of Object.values(order)) {
        const aMatches = group.some(prefix => a.startsWith(prefix) || a === prefix);
        const bMatches = group.some(prefix => b.startsWith(prefix) || b === prefix);
        
        if (aMatches && !bMatches) return -1;
        if (!aMatches && bMatches) return 1;
      }
      return 0;
    });
  }
}

// Singleton
export const stateRefactor = new StateRefactorService();
