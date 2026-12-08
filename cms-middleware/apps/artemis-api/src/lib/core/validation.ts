/**
 * @file validation.ts
 * @description Zod validation schemas for runtime type checking
 */

import { z } from 'zod';
import { ElementType } from './types';

/**
 * CSS Length validation
 */
export const CSSLengthSchema = z.union([
  z.string().regex(/^\d+(\.\d+)?(px|%|em|rem|vh|vw)$/),
  z.literal('auto'),
  z.literal('inherit'),
  z.literal('initial'),
]);

/**
 * CSS Color validation
 */
export const CSSColorSchema = z.union([
  z.string().regex(/^#[0-9A-Fa-f]{3,8}$/), // hex
  z.string().regex(/^rgb\(/), // rgb
  z.string().regex(/^rgba\(/), // rgba
  z.string().regex(/^hsl\(/), // hsl
  z.string().regex(/^hsla\(/), // hsla
  z.string().regex(/^var\(--/), // CSS variable
  z.literal('transparent'),
  z.literal('currentColor'),
  z.literal('inherit'),
]);

/**
 * Transform schema
 */
export const TransformSchema = z.object({
  x: z.number(),
  y: z.number(),
  rotation: z.number(),
  scaleX: z.number().min(0.01).max(100),
  scaleY: z.number().min(0.01).max(100),
  skewX: z.number(),
  skewY: z.number(),
});

/**
 * Element metadata schema
 */
export const ElementMetadataSchema = z.object({
  createdAt: z.number(),
  updatedAt: z.number(),
  createdBy: z.string().optional(),
  locked: z.boolean(),
  visible: z.boolean(),
  collapsed: z.boolean(),
  name: z.string().optional(),
  tags: z.array(z.string()).optional(),
  notes: z.string().optional(),
});

/**
 * Layout schema
 */
export const LayoutSchema = z.object({
  width: CSSLengthSchema,
  height: CSSLengthSchema,
  minWidth: CSSLengthSchema.optional(),
  maxWidth: CSSLengthSchema.optional(),
  minHeight: CSSLengthSchema.optional(),
  maxHeight: CSSLengthSchema.optional(),
  position: z.enum(['static', 'relative', 'absolute', 'fixed', 'sticky']),
  top: CSSLengthSchema.optional(),
  right: CSSLengthSchema.optional(),
  bottom: CSSLengthSchema.optional(),
  left: CSSLengthSchema.optional(),
  zIndex: z.number().optional(),
});

/**
 * Base element schema
 */
export const BaseElementSchema = z.object({
  id: z.string(),
  type: z.nativeEnum(ElementType),
  transform: TransformSchema,
  styles: z.object({
    layout: LayoutSchema.optional(),
    spacing: z.any().optional(),
    typography: z.any().optional(),
    border: z.any().optional(),
    background: z.any().optional(),
    effects: z.any().optional(),
    flex: z.any().optional(),
    grid: z.any().optional(),
    tailwindClasses: z.array(z.string()).optional(),
    customCSS: z.record(z.string(), z.union([z.string(), z.number()])).optional(),
  }),
  metadata: ElementMetadataSchema,
  parentId: z.string().optional(),
  children: z.array(z.string()),
});

/**
 * Text element schema
 */
export const TextElementSchema = BaseElementSchema.extend({
  type: z.literal(ElementType.TEXT),
  content: z.string(),
  isEditable: z.boolean(),
});

/**
 * Image element schema
 */
export const ImageElementSchema = BaseElementSchema.extend({
  type: z.literal(ElementType.IMAGE),
  src: z.string().url(),
  alt: z.string(),
  fit: z.enum(['cover', 'contain', 'fill', 'none', 'scale-down']),
});

/**
 * Button element schema
 */
export const ButtonElementSchema = BaseElementSchema.extend({
  type: z.literal(ElementType.BUTTON),
  label: z.string(),
  variant: z.enum(['primary', 'secondary', 'outline', 'ghost', 'danger']),
  size: z.enum(['sm', 'md', 'lg']),
  disabled: z.boolean(),
  onClick: z.string().optional(),
});

/**
 * Input element schema
 */
export const InputElementSchema = BaseElementSchema.extend({
  type: z.literal(ElementType.INPUT),
  inputType: z.enum(['text', 'email', 'password', 'number', 'tel', 'url', 'search']),
  placeholder: z.string().optional(),
  value: z.string().optional(),
  required: z.boolean(),
  disabled: z.boolean(),
  validation: z.object({
    pattern: z.string().optional(),
    minLength: z.number().optional(),
    maxLength: z.number().optional(),
    min: z.number().optional(),
    max: z.number().optional(),
  }).optional(),
});

/**
 * Any element schema (union of all element types)
 */
export const AnyElementSchema = z.union([
  BaseElementSchema,
  TextElementSchema,
  ImageElementSchema,
  ButtonElementSchema,
  InputElementSchema,
]);

/**
 * Canvas state schema
 */
export const CanvasStateSchema = z.object({
  elements: z.record(z.string(), AnyElementSchema),
  rootElementIds: z.array(z.string()),
  selectedElementIds: z.array(z.string()),
  clipboard: z.array(AnyElementSchema),
  history: z.object({
    past: z.array(z.any()),
    future: z.array(z.any()),
  }),
});

/**
 * Validation helper functions
 */
export const validate = {
  /**
   * Validate element
   */
  element: (data: unknown) => {
    try {
      return {
        success: true as const,
        data: AnyElementSchema.parse(data),
        error: null as any,
      };
    } catch (error) {
      return {
        success: false as const,
        data: null as any,
        error: error instanceof z.ZodError ? error : new Error('Validation failed'),
      };
    }
  },

  /**
   * Validate canvas state
   */
  canvasState: (data: unknown) => {
    try {
      return {
        success: true as const,
        data: CanvasStateSchema.parse(data),
        error: null as any,
      };
    } catch (error) {
      return {
        success: false as const,
        data: null as any,
        error: error instanceof z.ZodError ? error : new Error('Validation failed'),
      };
    }
  },

  /**
   * Validate transform
   */
  transform: (data: unknown) => {
    try {
      return {
        success: true as const,
        data: TransformSchema.parse(data),
        error: null as any,
      };
    } catch (error) {
      return {
        success: false as const,
        data: null as any,
        error: error instanceof z.ZodError ? error : new Error('Validation failed'),
      };
    }
  },

  /**
   * Safe parse with detailed error
   */
  safeParse: <T extends z.ZodType>(schema: T, data: unknown) => {
    const result = schema.safeParse(data);
    if (result.success) {
      return {
        success: true as const,
        data: result.data,
        error: null as any,
      };
    } else {
      return {
        success: false as const,
        data: null as any,
        error: result.error,
      };
    }
  },
};

/**
 * Export schemas
 */
export const schemas = {
  CSSLength: CSSLengthSchema,
  CSSColor: CSSColorSchema,
  Transform: TransformSchema,
  ElementMetadata: ElementMetadataSchema,
  Layout: LayoutSchema,
  BaseElement: BaseElementSchema,
  TextElement: TextElementSchema,
  ImageElement: ImageElementSchema,
  ButtonElement: ButtonElementSchema,
  InputElement: InputElementSchema,
  AnyElement: AnyElementSchema,
  CanvasState: CanvasStateSchema,
};
