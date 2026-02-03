/**
 * @fileoverview Partial Diffing Utilities
 * @module utils/diff
 * 
 * Performance optimization for visual editor:
 * Send only changed metadata instead of 1.7M LoC context
 */

import type { Element } from '../schemas/canvas.js';
import { createHash } from 'crypto';

/**
 * Diff operation types
 */
export type DiffOperation = 'add' | 'remove' | 'update' | 'move';

/**
 * Element diff entry
 */
export interface ElementDiff {
  operation: DiffOperation;
  elementId: string;
  path?: string; // JSON path to the changed property
  oldValue?: any;
  newValue?: any;
  index?: number; // For reordering
}

/**
 * Canvas diff result
 */
export interface CanvasDiff {
  hasChanges: boolean;
  operations: ElementDiff[];
  addedElements: string[];
  removedElements: string[];
  updatedElements: string[];
  movedElements: string[];
  changePercentage: number;
}

/**
 * Calculate hash for element (for quick comparison)
 */
export function hashElement(element: Element): string {
  const normalized = JSON.stringify({
    ...element,
    children: undefined, // Hash without children for shallow comparison
  });
  return createHash('sha256').update(normalized).digest('hex');
}

/**
 * Deep hash including children (for full tree comparison)
 */
export function deepHashElement(element: Element): string {
  return createHash('sha256').update(JSON.stringify(element)).digest('hex');
}

/**
 * Calculate diff between two canvas states
 * 
 * Performance: O(n) where n is number of elements
 * Memory: Only changed elements are stored
 */
export function calculateCanvasDiff(
  oldElements: Element[],
  newElements: Element[]
): CanvasDiff {
  const operations: ElementDiff[] = [];
  const addedElements: string[] = [];
  const removedElements: string[] = [];
  const updatedElements: string[] = [];
  const movedElements: string[] = [];

  // Build maps for O(1) lookup
  const oldMap = new Map<string, Element>();
  const newMap = new Map<string, Element>();
  
  oldElements.forEach(el => el.id && oldMap.set(el.id, el));
  newElements.forEach(el => el.id && newMap.set(el.id, el));

  // Find removed elements
  for (const [id, _element] of oldMap) {
    if (!newMap.has(id)) {
      removedElements.push(id);
      operations.push({
        operation: 'remove',
        elementId: id,
      });
    }
  }

  // Find added and updated elements
  for (const [id, newElement] of newMap) {
    const oldElement = oldMap.get(id);

    if (!oldElement) {
      // New element
      addedElements.push(id);
      operations.push({
        operation: 'add',
        elementId: id,
        newValue: newElement,
      });
    } else {
      // Check for updates
      const diff = diffElements(oldElement, newElement);
      if (diff.length > 0) {
        updatedElements.push(id);
        operations.push(...diff);
      }

      // Check for position change (move)
      const oldIndex = oldElements.findIndex(el => el.id === id);
      const newIndex = newElements.findIndex(el => el.id === id);
      if (oldIndex !== newIndex) {
        movedElements.push(id);
        operations.push({
          operation: 'move',
          elementId: id,
          oldValue: oldIndex,
          newValue: newIndex,
          index: newIndex,
        });
      }
    }
  }

  const totalElements = Math.max(oldElements.length, newElements.length);
  const changedElements = addedElements.length + removedElements.length + updatedElements.length;
  const changePercentage = totalElements > 0 ? (changedElements / totalElements) * 100 : 0;

  return {
    hasChanges: operations.length > 0,
    operations,
    addedElements,
    removedElements,
    updatedElements,
    movedElements,
    changePercentage: Math.round(changePercentage * 100) / 100,
  };
}

/**
 * Diff two individual elements
 */
function diffElements(oldEl: Element, newEl: Element): ElementDiff[] {
  const diffs: ElementDiff[] = [];

  // Check shallow properties
  const keys = new Set([...Object.keys(oldEl), ...Object.keys(newEl)]);
  
  for (const key of keys) {
    if (key === 'children') continue; // Handle children separately
    
    const oldValue = (oldEl as any)[key];
    const newValue = (newEl as any)[key];

    if (JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
      diffs.push({
        operation: 'update',
        elementId: newEl.id || '',
        path: key,
        oldValue,
        newValue,
      });
    }
  }

  return diffs;
}

/**
 * Apply diff patch to canvas state
 */
export function applyDiff(
  elements: Element[],
  diff: CanvasDiff
): Element[] {
  let result = [...elements];

  for (const op of diff.operations) {
    switch (op.operation) {
      case 'add':
        result.push(op.newValue as Element);
        break;

      case 'remove':
        result = result.filter(el => el.id !== op.elementId);
        break;

      case 'update': {
        const index = result.findIndex(el => el.id === op.elementId);
        if (index !== -1 && op.path) {
          const updated = { ...result[index] };
          (updated as any)[op.path] = op.newValue;
          result[index] = updated;
        }
        break;
      }

      case 'move': {
        const oldIndex = result.findIndex(el => el.id === op.elementId);
        if (oldIndex !== -1 && op.index !== undefined) {
          const [element] = result.splice(oldIndex, 1);
          result.splice(op.index, 0, element);
        }
        break;
      }
    }
  }

  return result;
}

/**
 * Optimize diff by merging similar operations
 */
export function optimizeDiff(diff: CanvasDiff): CanvasDiff {
  const optimized = { ...diff };
  const mergedOps: ElementDiff[] = [];

  // Group operations by element
  const opsByElement = new Map<string, ElementDiff[]>();
  
  for (const op of diff.operations) {
    if (!opsByElement.has(op.elementId)) {
      opsByElement.set(op.elementId, []);
    }
    opsByElement.get(op.elementId)!.push(op);
  }

  // Merge multiple updates into single operation
  for (const [elementId, ops] of opsByElement) {
    if (ops.every(op => op.operation === 'update')) {
      // Merge all updates
      const merged: ElementDiff = {
        operation: 'update',
        elementId,
        path: 'multiple',
        oldValue: {},
        newValue: {},
      };

      for (const op of ops) {
        if (op.path) {
          (merged.oldValue as any)[op.path] = op.oldValue;
          (merged.newValue as any)[op.path] = op.newValue;
        }
      }

      mergedOps.push(merged);
    } else {
      mergedOps.push(...ops);
    }
  }

  optimized.operations = mergedOps;
  return optimized;
}

/**
 * Calculate diff size in bytes
 */
export function calculateDiffSize(diff: CanvasDiff): number {
  return Buffer.byteLength(JSON.stringify(diff), 'utf8');
}

/**
 * Alias for calculateCanvasDiff (for backwards compatibility)
 */
export const computeDiff = calculateCanvasDiff;

/**
 * Generate JSON patch from diff
 * Converts CanvasDiff to JSON Patch format (RFC 6902)
 */
export function generatePatch(diff: CanvasDiff): any[] {
  const patches: any[] = [];

  for (const op of diff.operations) {
    switch (op.operation) {
      case 'add':
        patches.push({
          op: 'add',
          path: `/elements/-`, // Append to array
          value: op.newValue,
        });
        break;

      case 'remove':
        patches.push({
          op: 'remove',
          path: `/elements/${op.elementId}`,
        });
        break;

      case 'update':
        if (op.path) {
          patches.push({
            op: 'replace',
            path: `/elements/${op.elementId}/${op.path}`,
            value: op.newValue,
          });
        }
        break;

      case 'move':
        if (op.index !== undefined) {
          patches.push({
            op: 'move',
            from: `/elements/${op.oldValue}`,
            path: `/elements/${op.index}`,
          });
        }
        break;
    }
  }

  return patches;
}
