/**
 * @fileoverview Transformer Type Definitions
 * @module types/transformer
 * 
 * Strategy Pattern interfaces for Strapi → Artemis transformation
 */

import type { Element } from '../schemas/canvas.js';

/**
 * Strapi Dynamic Zone Component
 */
export interface StrapiComponent {
  __component: string;
  id: number;
  [key: string]: any;
}

/**
 * Strapi Media Format
 */
export interface StrapiMedia {
  id: number;
  url: string;
  name: string;
  alternativeText?: string;
  width?: number;
  height?: number;
  formats?: {
    thumbnail?: { url: string };
    small?: { url: string };
    medium?: { url: string };
    large?: { url: string };
  };
}

/**
 * Transformation Context
 */
export interface TransformContext {
  strapiBaseUrl: string;
  designTokens?: any;
  locale?: string;
  metadata?: Record<string, any>;
}

/**
 * Component Transformation Strategy
 */
export interface ComponentStrategy {
  /**
   * Component identifier (e.g., 'blocks.hero')
   */
  readonly componentName: string;
  
  /**
   * Target Artemis component type
   */
  readonly targetType: string;
  
  /**
   * Check if this strategy can handle the component
   */
  canTransform(component: StrapiComponent): boolean;
  
  /**
   * Transform Strapi component to Artemis Element
   */
  transform(component: StrapiComponent, context: TransformContext): Element | Element[];
}

/**
 * Transformation Result
 */
export interface TransformResult {
  elements: Element[];
  metadata: {
    componentsTransformed: number;
    strategiesUsed: string[];
    warnings: string[];
    unmappedComponents: string[];
  };
}
