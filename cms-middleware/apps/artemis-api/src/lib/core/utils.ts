/**
 * @file utils.ts
 * @description Utility functions for Artemis Core
 */

import type { ElementId, AnyElement, Transform, ElementMetadata } from './types';

/**
 * Generate a UUID v7-like ID for elements
 * Format: timestamp-based with random suffix for uniqueness
 */
export const generateElementId = (): ElementId => {
  const timestamp = Date.now().toString(36);
  const randomStr = Math.random().toString(36).substring(2, 15);
  return `${timestamp}-${randomStr}` as ElementId;
};

/**
 * Create default transform
 */
export const createDefaultTransform = (): Transform => ({
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  skewX: 0,
  skewY: 0,
});

/**
 * Create default metadata
 */
export const createDefaultMetadata = (): ElementMetadata => ({
  createdAt: Date.now(),
  updatedAt: Date.now(),
  locked: false,
  visible: true,
  collapsed: false,
});

/**
 * Deep clone an object (JSON-safe)
 */
export const deepClone = <T>(obj: T): T => {
  return JSON.parse(JSON.stringify(obj));
};

/**
 * Check if element has children
 */
export const hasChildren = (element: AnyElement): boolean => {
  return element.children.length > 0;
};

/**
 * Get all descendant IDs recursively
 */
export const getDescendantIds = (
  elementId: ElementId,
  elements: Record<ElementId, AnyElement>
): ElementId[] => {
  const element = elements[elementId];
  if (!element) return [];
  
  const descendants: ElementId[] = [];
  
  const traverse = (id: ElementId) => {
    const el = elements[id];
    if (!el) return;
    
    descendants.push(id);
    el.children.forEach(traverse);
  };
  
  element.children.forEach(traverse);
  
  return descendants;
};

/**
 * Get all ancestor IDs
 */
export const getAncestorIds = (
  elementId: ElementId,
  elements: Record<ElementId, AnyElement>
): ElementId[] => {
  const ancestors: ElementId[] = [];
  let current = elements[elementId];
  
  while (current?.parentId) {
    ancestors.push(current.parentId);
    current = elements[current.parentId];
  }
  
  return ancestors;
};

/**
 * Check if element is ancestor of another
 */
export const isAncestorOf = (
  ancestorId: ElementId,
  descendantId: ElementId,
  elements: Record<ElementId, AnyElement>
): boolean => {
  const ancestors = getAncestorIds(descendantId, elements);
  return ancestors.includes(ancestorId);
};

/**
 * Get element depth in tree
 */
export const getElementDepth = (
  elementId: ElementId,
  elements: Record<ElementId, AnyElement>
): number => {
  return getAncestorIds(elementId, elements).length;
};

/**
 * Validate element ID format
 */
export const isValidElementId = (id: string): id is ElementId => {
  return typeof id === 'string' && id.length > 0 && id.includes('-');
};

/**
 * Get bounding box of element (with transform)
 */
export const getElementBounds = (element: AnyElement) => {
  const { transform } = element;
  const width = parseInt(element.styles.layout?.width?.toString() || '0');
  const height = parseInt(element.styles.layout?.height?.toString() || '0');
  
  return {
    x: transform.x,
    y: transform.y,
    width,
    height,
    right: transform.x + width,
    bottom: transform.y + height,
  };
};

/**
 * Check if point is inside element bounds
 */
export const isPointInElement = (
  x: number,
  y: number,
  element: AnyElement
): boolean => {
  const bounds = getElementBounds(element);
  return (
    x >= bounds.x &&
    x <= bounds.right &&
    y >= bounds.y &&
    y <= bounds.bottom
  );
};

/**
 * Get elements at point (for selection)
 */
export const getElementsAtPoint = (
  x: number,
  y: number,
  elements: Record<ElementId, AnyElement>,
  rootIds: readonly ElementId[]
): AnyElement[] => {
  const result: AnyElement[] = [];
  
  const traverse = (id: ElementId) => {
    const element = elements[id];
    if (!element || !element.metadata.visible) return;
    
    if (isPointInElement(x, y, element)) {
      result.push(element);
    }
    
    element.children.forEach(traverse);
  };
  
  rootIds.forEach(traverse);
  
  return result;
};

/**
 * Sort elements by z-index and tree order
 */
export const sortElementsByZIndex = (elements: AnyElement[]): AnyElement[] => {
  return [...elements].sort((a, b) => {
    const aZ = a.styles.layout?.zIndex ?? 0;
    const bZ = b.styles.layout?.zIndex ?? 0;
    return aZ - bZ;
  });
};

/**
 * Calculate snap points for element positioning
 */
export const getSnapPoints = (
  element: AnyElement,
  allElements: Record<ElementId, AnyElement>,
  snapThreshold = 5
) => {
  const bounds = getElementBounds(element);
  const snapPoints = {
    x: [] as number[],
    y: [] as number[],
  };
  
  Object.values(allElements).forEach((other) => {
    if (other.id === element.id || !other.metadata.visible) return;
    
    const otherBounds = getElementBounds(other);
    
    // X snap points
    if (Math.abs(bounds.x - otherBounds.x) < snapThreshold) {
      snapPoints.x.push(otherBounds.x);
    }
    if (Math.abs(bounds.right - otherBounds.right) < snapThreshold) {
      snapPoints.x.push(otherBounds.right - bounds.width);
    }
    
    // Y snap points
    if (Math.abs(bounds.y - otherBounds.y) < snapThreshold) {
      snapPoints.y.push(otherBounds.y);
    }
    if (Math.abs(bounds.bottom - otherBounds.bottom) < snapThreshold) {
      snapPoints.y.push(otherBounds.bottom - bounds.height);
    }
  });
  
  return snapPoints;
};

/**
 * Apply snap to position
 */
export const applySnap = (
  value: number,
  snapPoints: number[],
  threshold = 5
): number => {
  for (const snap of snapPoints) {
    if (Math.abs(value - snap) < threshold) {
      return snap;
    }
  }
  return value;
};

/**
 * Clamp value between min and max
 */
export const clamp = (value: number, min: number, max: number): number => {
  return Math.min(Math.max(value, min), max);
};

/**
 * Round to nearest multiple
 */
export const roundToNearest = (value: number, multiple: number): number => {
  return Math.round(value / multiple) * multiple;
};

/**
 * Convert degrees to radians
 */
export const degToRad = (degrees: number): number => {
  return (degrees * Math.PI) / 180;
};

/**
 * Convert radians to degrees
 */
export const radToDeg = (radians: number): number => {
  return (radians * 180) / Math.PI;
};

/**
 * Flatten element tree to array
 */
export const flattenElementTree = (
  elements: Record<ElementId, AnyElement>,
  rootIds: readonly ElementId[]
): AnyElement[] => {
  const result: AnyElement[] = [];
  
  const traverse = (id: ElementId) => {
    const element = elements[id];
    if (!element) return;
    
    result.push(element);
    element.children.forEach(traverse);
  };
  
  rootIds.forEach(traverse);
  
  return result;
};

/**
 * Get element tree depth
 */
export const getTreeDepth = (
  elements: Record<ElementId, AnyElement>,
  rootIds: readonly ElementId[]
): number => {
  let maxDepth = 0;
  
  const traverse = (id: ElementId, depth: number) => {
    const element = elements[id];
    if (!element) return;
    
    maxDepth = Math.max(maxDepth, depth);
    element.children.forEach((childId) => traverse(childId, depth + 1));
  };
  
  rootIds.forEach((id) => traverse(id, 1));
  
  return maxDepth;
};

/**
 * Format bytes to human-readable string
 */
export const formatBytes = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
};

/**
 * Debounce function
 */
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  
  return (...args: Parameters<T>) => {
    if (timeout) clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

/**
 * Throttle function
 */
export const throttle = <T extends (...args: any[]) => any>(
  func: T,
  limit: number
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean;
  
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
};
