/**
 * @fileoverview Geometric Computation Utilities
 * @module utils/geometry
 * 
 * High-performance computational geometry for constraint-based layouts
 * Sub-millisecond operations for 100k+ users
 */

import type {
  Point,
  BoundingBox,
  GeometricBox,
  // AlignmentType,
  ProximityMatch,
  TailwindSpacing,
  GuideLine,
} from '../types/geometry.js';
import { TAILWIND_SPACING_MAP, AlignmentType as AlignmentTypeEnum } from '../types/geometry.js';

/**
 * Snap threshold for magnetic alignment (pixels)
 */
export const DEFAULT_SNAP_THRESHOLD = 8;

/**
 * Create geometric box from bounding box
 */
export function createGeometricBox(
  bbox: BoundingBox,
  elementId: string,
  elementType: string
): GeometricBox {
  return {
    ...bbox,
    left: bbox.x,
    right: bbox.x + bbox.width,
    top: bbox.y,
    bottom: bbox.y + bbox.height,
    centerX: bbox.x + bbox.width / 2,
    centerY: bbox.y + bbox.height / 2,
    elementId,
    elementType,
  };
}

/**
 * Calculate distance between two points
 */
export function distance(p1: Point, p2: Point): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Calculate Manhattan distance (faster than Euclidean)
 */
export function manhattanDistance(p1: Point, p2: Point): number {
  return Math.abs(p2.x - p1.x) + Math.abs(p2.y - p1.y);
}

/**
 * Snap value to nearest Tailwind spacing unit
 * 
 * Example: 15.8px → 16px (p-4)
 */
export function snapToTailwind(
  value: number
): { spacing: TailwindSpacing; pixels: number } {
  const spacings = Object.entries(TAILWIND_SPACING_MAP)
    .map(([key, px]) => ({
      spacing: Number(key) as TailwindSpacing,
      pixels: px,
      diff: Math.abs(value - px),
    }))
    .sort((a, b) => a.diff - b.diff);

  const nearest = spacings[0];
  return {
    spacing: nearest.spacing,
    pixels: nearest.pixels,
  };
}

/**
 * Convert Tailwind spacing to CSS class name
 */
export function spacingToClass(
  spacing: TailwindSpacing,
  property: 'p' | 'px' | 'py' | 'm' | 'mx' | 'my' | 'gap' | 'w' | 'h'
): string {
  return `${property}-${spacing}`;
}

/**
 * Detect alignment between two boxes
 */
export function detectAlignment(
  box1: GeometricBox,
  box2: GeometricBox,
  threshold: number = DEFAULT_SNAP_THRESHOLD
): ProximityMatch[] {
  const matches: ProximityMatch[] = [];

  // Left-to-Left
  const leftDiff = Math.abs(box1.left - box2.left);
  if (leftDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.LEFT,
      distance: leftDiff,
      snapPosition: box2.left,
    });
  }

  // Right-to-Right
  const rightDiff = Math.abs(box1.right - box2.right);
  if (rightDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.RIGHT,
      distance: rightDiff,
      snapPosition: box2.right,
    });
  }

  // Center-X-to-Center-X
  const centerXDiff = Math.abs(box1.centerX - box2.centerX);
  if (centerXDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.CENTER_X,
      distance: centerXDiff,
      snapPosition: box2.centerX,
    });
  }

  // Top-to-Top
  const topDiff = Math.abs(box1.top - box2.top);
  if (topDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.TOP,
      distance: topDiff,
      snapPosition: box2.top,
    });
  }

  // Bottom-to-Bottom
  const bottomDiff = Math.abs(box1.bottom - box2.bottom);
  if (bottomDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.BOTTOM,
      distance: bottomDiff,
      snapPosition: box2.bottom,
    });
  }

  // Center-Y-to-Center-Y
  const centerYDiff = Math.abs(box1.centerY - box2.centerY);
  if (centerYDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.CENTER_Y,
      distance: centerYDiff,
      snapPosition: box2.centerY,
    });
  }

  // Edge-to-Edge (Left to Right, Right to Left)
  const leftToRightDiff = Math.abs(box1.left - box2.right);
  if (leftToRightDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.LEFT,
      distance: leftToRightDiff,
      snapPosition: box2.right,
    });
  }

  const rightToLeftDiff = Math.abs(box1.right - box2.left);
  if (rightToLeftDiff <= threshold) {
    matches.push({
      sourceId: box1.elementId,
      targetId: box2.elementId,
      alignmentType: AlignmentTypeEnum.RIGHT,
      distance: rightToLeftDiff,
      snapPosition: box2.left,
    });
  }

  return matches;
}

/**
 * Generate guide lines from element boxes
 */
export function generateGuideLines(
  boxes: GeometricBox[],
  threshold: number = DEFAULT_SNAP_THRESHOLD
): GuideLine[] {
  const guides: Map<string, GuideLine> = new Map();

  // Group elements by alignment positions
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const matches = detectAlignment(boxes[i], boxes[j], threshold);

      for (const match of matches) {
        const key = `${match.alignmentType}-${Math.round(match.snapPosition)}`;
        
        if (!guides.has(key)) {
          guides.set(key, {
            type: match.alignmentType,
            position: match.snapPosition,
            orientation: [AlignmentTypeEnum.LEFT, AlignmentTypeEnum.RIGHT, AlignmentTypeEnum.CENTER_X].includes(match.alignmentType)
              ? 'vertical'
              : 'horizontal',
            elements: [],
            strength: 0,
          });
        }

        const guide = guides.get(key)!;
        if (!guide.elements.includes(match.sourceId)) guide.elements.push(match.sourceId);
        if (!guide.elements.includes(match.targetId)) guide.elements.push(match.targetId);
      }
    }
  }

  // Calculate strength and filter weak guides
  return Array.from(guides.values())
    .map(guide => ({
      ...guide,
      strength: guide.elements.length / boxes.length,
    }))
    .filter(guide => guide.elements.length >= 2); // At least 2 elements
}

/**
 * Check if boxes overlap
 */
export function boxesOverlap(box1: BoundingBox, box2: BoundingBox): boolean {
  return !(
    box1.x + box1.width < box2.x ||
    box2.x + box2.width < box1.x ||
    box1.y + box1.height < box2.y ||
    box2.y + box2.height < box1.y
  );
}

/**
 * Calculate gap between two boxes
 */
export function calculateGap(box1: GeometricBox, box2: GeometricBox): number {
  // Horizontal gap
  if (box1.right <= box2.left) {
    return box2.left - box1.right;
  }
  if (box2.right <= box1.left) {
    return box1.left - box2.right;
  }

  // Vertical gap
  if (box1.bottom <= box2.top) {
    return box2.top - box1.bottom;
  }
  if (box2.bottom <= box1.top) {
    return box1.top - box2.bottom;
  }

  return 0; // Overlapping
}

/**
 * Detect if boxes are horizontally aligned
 */
export function areHorizontallyAligned(
  boxes: GeometricBox[],
  threshold: number = DEFAULT_SNAP_THRESHOLD
): boolean {
  if (boxes.length < 2) return false;

  const firstCenterY = boxes[0].centerY;
  return boxes.every(box => Math.abs(box.centerY - firstCenterY) <= threshold);
}

/**
 * Detect if boxes are vertically aligned
 */
export function areVerticallyAligned(
  boxes: GeometricBox[],
  threshold: number = DEFAULT_SNAP_THRESHOLD
): boolean {
  if (boxes.length < 2) return false;

  const firstCenterX = boxes[0].centerX;
  return boxes.every(box => Math.abs(box.centerX - firstCenterX) <= threshold);
}

/**
 * Calculate uniform gap between boxes (for grid detection)
 */
export function calculateUniformGap(boxes: GeometricBox[]): number | null {
  if (boxes.length < 2) return null;

  // Sort by position
  const sorted = [...boxes].sort((a, b) => a.left - b.left);
  
  const gaps: number[] = [];
  for (let i = 0; i < sorted.length - 1; i++) {
    gaps.push(sorted[i + 1].left - sorted[i].right);
  }

  // Check if gaps are uniform
  const avgGap = gaps.reduce((sum, g) => sum + g, 0) / gaps.length;
  const variance = gaps.reduce((sum, g) => sum + Math.pow(g - avgGap, 2), 0) / gaps.length;

  // If variance is low, gaps are uniform
  if (variance < 10) {
    return Math.round(avgGap);
  }

  return null;
}

/**
 * Sort boxes in reading order (left-to-right, top-to-bottom)
 */
export function sortBoxesInReadingOrder(boxes: GeometricBox[]): GeometricBox[] {
  return [...boxes].sort((a, b) => {
    if (Math.abs(a.top - b.top) < 20) {
      return a.left - b.left;
    }
    return a.top - b.top;
  });
}
