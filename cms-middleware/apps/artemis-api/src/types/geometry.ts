/**
 * @fileoverview Geometric Types & Primitives
 * @module types/geometry
 * 
 * Computational geometry types for constraint-based layout engine
 * Inspired by Adobe Illustrator's smart guides and magnetic snapping
 */

/**
 * 2D Point in canvas space
 */
export interface Point {
  x: number;
  y: number;
}

/**
 * Bounding box rectangle
 */
export interface BoundingBox {
  x: number;      // Top-left X
  y: number;      // Top-left Y
  width: number;
  height: number;
}

/**
 * Extended box with computed edges
 */
export interface GeometricBox extends BoundingBox {
  // Edges
  left: number;
  right: number;
  top: number;
  bottom: number;
  
  // Centers
  centerX: number;
  centerY: number;
  
  // Element reference
  elementId: string;
  elementType: string;
}

/**
 * Alignment types for snapping
 */
export enum AlignmentType {
  LEFT = 'left',
  RIGHT = 'right',
  TOP = 'top',
  BOTTOM = 'bottom',
  CENTER_X = 'centerX',
  CENTER_Y = 'centerY',
  BASELINE = 'baseline',
}

/**
 * Snap guide line
 */
export interface GuideLine {
  type: AlignmentType;
  position: number;      // X or Y coordinate
  orientation: 'horizontal' | 'vertical';
  elements: string[];    // Element IDs that share this alignment
  strength: number;      // 0-1, how many elements align here
}

/**
 * Proximity detection result
 */
export interface ProximityMatch {
  sourceId: string;
  targetId: string;
  alignmentType: AlignmentType;
  distance: number;
  snapPosition: number;  // Suggested snap coordinate
}

/**
 * Tailwind spacing unit (0-96, maps to rem)
 */
export type TailwindSpacing = 
  | 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 14 | 16 
  | 20 | 24 | 28 | 32 | 36 | 40 | 44 | 48 | 52 | 56 | 60 | 64 | 72 
  | 80 | 96;

/**
 * Tailwind spacing map (value → rem → px)
 */
export const TAILWIND_SPACING_MAP: Record<TailwindSpacing, number> = {
  0: 0,      // 0px
  1: 4,      // 0.25rem = 4px
  2: 8,      // 0.5rem
  3: 12,     // 0.75rem
  4: 16,     // 1rem
  5: 20,     // 1.25rem
  6: 24,     // 1.5rem
  7: 28,     // 1.75rem
  8: 32,     // 2rem
  9: 36,     // 2.25rem
  10: 40,    // 2.5rem
  11: 44,    // 2.75rem
  12: 48,    // 3rem
  14: 56,    // 3.5rem
  16: 64,    // 4rem
  20: 80,    // 5rem
  24: 96,    // 6rem
  28: 112,   // 7rem
  32: 128,   // 8rem
  36: 144,   // 9rem
  40: 160,   // 10rem
  44: 176,   // 11rem
  48: 192,   // 12rem
  52: 208,   // 13rem
  56: 224,   // 14rem
  60: 240,   // 15rem
  64: 256,   // 16rem
  72: 288,   // 18rem
  80: 320,   // 20rem
  96: 384,   // 24rem
};

/**
 * Layout cluster (detected group)
 */
export interface LayoutCluster {
  id: string;
  elements: string[];
  layoutType: 'flex-row' | 'flex-col' | 'grid' | 'absolute';
  boundingBox: BoundingBox;
  gap: TailwindSpacing;
  alignment: 'start' | 'center' | 'end' | 'stretch';
  confidence: number;  // 0-1, how confident we are about this layout
}

/**
 * Constraint relationship between elements
 */
export interface Constraint {
  id: string;
  sourceId: string;
  targetId: string;
  type: 'align' | 'distribute' | 'snap' | 'group';
  alignmentType?: AlignmentType;
  distance?: number;
  priority: number;  // Higher = more important
}

/**
 * Canvas grid configuration
 */
export interface GridConfig {
  enabled: boolean;
  spacing: TailwindSpacing;
  showGuides: boolean;
  snapThreshold: number;  // px distance for magnetic snap
  guidesOpacity: number;  // 0-1
}

/**
 * Computed layout analysis result
 */
export interface LayoutAnalysis {
  clusters: LayoutCluster[];
  guideLines: GuideLine[];
  constraints: Constraint[];
  gridConfig: GridConfig;
  elementBoxes: GeometricBox[];
  recommendations: LayoutRecommendation[];
}

/**
 * AI-powered layout recommendation
 */
export interface LayoutRecommendation {
  type: 'convert-to-flex' | 'convert-to-grid' | 'add-spacing' | 'align-elements';
  elementIds: string[];
  reason: string;
  confidence: number;
  suggestedCode?: string;
}
