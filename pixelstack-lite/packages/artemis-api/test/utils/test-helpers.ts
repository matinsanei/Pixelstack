/**
 * @fileoverview Test Utilities
 * @module test/utils
 * 
 * Helper functions for test setup
 */

import { randomUUID } from 'crypto';
import type { Element, CanvasState } from '../../src/schemas/canvas.js';

/**
 * Convert flat array of elements with ID references to nested tree structure
 * 
 * @param flatElements - Flat array where children are string IDs
 * @returns Nested tree where children are actual Element objects
 */
export function buildElementTree(flatElements: Element[]): Element[] {
  // Create a map of all elements by ID
  const elementMap = new Map<string, Element>();
  
  // First pass: store all elements in map
  flatElements.forEach(element => {
    elementMap.set(element.id, { ...element });
  });

  // Second pass: replace child ID references with actual elements
  elementMap.forEach(element => {
    if (element.children && Array.isArray(element.children) && element.children.length > 0) {
      const childElements: Element[] = [];
      
      element.children.forEach((childIdOrElement: any) => {
        if (typeof childIdOrElement === 'string') {
          const childElement = elementMap.get(childIdOrElement);
          if (childElement) {
            childElements.push(childElement);
          }
        } else {
          childElements.push(childIdOrElement);
        }
      });
      
      element.children = childElements as any;
    }
  });

  // Return root elements (those not referenced as children)
  const childIds = new Set<string>();
  flatElements.forEach(element => {
    if (element.children && Array.isArray(element.children)) {
      element.children.forEach((child: any) => {
        if (typeof child === 'string') {
          childIds.add(child);
        }
      });
    }
  });

  const roots: Element[] = [];
  flatElements.forEach(element => {
    if (!childIds.has(element.id)) {
      roots.push(elementMap.get(element.id)!);
    }
  });

  return roots;
}

/**
 * Create a valid CanvasState object with all required fields
 * 
 * @param partial - Partial CanvasState to merge with defaults
 * @returns Complete CanvasState with all required fields
 */
export function createCanvasState(partial: Partial<CanvasState> & { name: string; elements: Element[] }): CanvasState {
  return {
    id: randomUUID(),
    version: 1,
    framework: 'next',
    ...partial,
  } as CanvasState;
}
