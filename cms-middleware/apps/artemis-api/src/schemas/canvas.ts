/**
 * @fileoverview Zod Validation Schemas
 * @module schemas/canvas
 * 
 * Strict type-safe schemas for Canvas elements, Props, and Design Tokens.
 * Runtime validation with comprehensive error messages.
 */

import { z } from 'zod';

/**
 * Design Token Schemas
 */
export const ColorTokenSchema = z.object({
  value: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color'),
  name: z.string().min(1),
  category: z.enum(['primary', 'secondary', 'accent', 'neutral', 'semantic']),
});

export const SpacingTokenSchema = z.object({
  value: z.number().min(0),
  name: z.string().min(1),
  unit: z.enum(['px', 'rem', 'em', '%']),
});

export const TypographyTokenSchema = z.object({
  fontFamily: z.string().min(1),
  fontSize: z.number().min(8).max(200),
  fontWeight: z.number().min(100).max(900).step(100),
  lineHeight: z.number().min(0.5).max(3),
  letterSpacing: z.number().optional(),
});

export const DesignTokensSchema = z.object({
  colors: z.array(ColorTokenSchema),
  spacing: z.array(SpacingTokenSchema),
  typography: z.array(TypographyTokenSchema),
});

/**
 * Style Schemas
 */
export const StylePropertiesSchema = z.object({
  display: z.enum(['block', 'inline', 'inline-block', 'flex', 'grid', 'none']).optional(),
  position: z.enum(['static', 'relative', 'absolute', 'fixed', 'sticky']).optional(),
  width: z.union([z.number(), z.string()]).optional(),
  height: z.union([z.number(), z.string()]).optional(),
  margin: z.string().optional(),
  padding: z.string().optional(),
  backgroundColor: z.string().optional(),
  color: z.string().optional(),
  fontSize: z.union([z.number(), z.string()]).optional(),
  fontWeight: z.union([z.number(), z.string()]).optional(),
  borderRadius: z.union([z.number(), z.string()]).optional(),
  border: z.string().optional(),
  boxShadow: z.string().optional(),
  flexDirection: z.enum(['row', 'column', 'row-reverse', 'column-reverse']).optional(),
  justifyContent: z.enum(['flex-start', 'flex-end', 'center', 'space-between', 'space-around', 'space-evenly']).optional(),
  alignItems: z.enum(['flex-start', 'flex-end', 'center', 'stretch', 'baseline']).optional(),
  gap: z.union([z.number(), z.string()]).optional(),
  gridTemplateColumns: z.string().optional(),
  gridTemplateRows: z.string().optional(),
  opacity: z.number().min(0).max(1).optional(),
  transform: z.string().optional(),
  transition: z.string().optional(),
  cursor: z.string().optional(),
  overflow: z.enum(['visible', 'hidden', 'scroll', 'auto']).optional(),
  zIndex: z.number().optional(),
}).passthrough(); // Allow additional CSS properties

/**
 * Tailwind Classes Schema
 */
export const TailwindClassesSchema = z.object({
  base: z.array(z.string()).default([]),
  hover: z.array(z.string()).optional(),
  focus: z.array(z.string()).optional(),
  active: z.array(z.string()).optional(),
  responsive: z.record(z.string(), z.array(z.string())).optional(),
});

/**
 * Element Property Schemas
 */

/**
 * Event Logic Schema (Worpen-lite)
 * JSON-based event handlers for "Logic-as-Data" philosophy
 */
export const EventLogicSchema = z.object({
  trigger: z.enum(['onClick', 'onHover', 'onFocus', 'onBlur', 'onChange', 'onSubmit', 'onLoad']),
  action: z.enum([
    'SET_VARIABLE',
    'TOGGLE_VARIABLE',
    'INCREMENT',
    'DECREMENT',
    'NAVIGATE',
    'FETCH_DATA',
    'SUBMIT_FORM',
    'OPEN_MODAL',
    'CLOSE_MODAL',
    'SHOW_TOAST',
  ]),
  key: z.string().optional(), // Variable name
  value: z.any().optional(), // Value to set
  target: z.string().optional(), // Navigation target or API endpoint
  params: z.record(z.string(), z.any()).optional(), // Additional parameters
});

const BasePropsSchemaObject = z.object({
  id: z.string().uuid(),
  type: z.string().min(1),
  name: z.string().min(1).optional(),
  className: z.string().optional(),
  tailwind: TailwindClassesSchema.optional(),
  style: StylePropertiesSchema.optional(),
  attributes: z.record(z.string(), z.any()).optional(),
  children: z.lazy(() => z.array(ElementSchema)).optional(),
  event_logic: z.array(EventLogicSchema).optional(), // NEW: Event handlers
});

export const BasePropsSchema: z.ZodType<any> = BasePropsSchemaObject;

export const TextPropsSchema = BasePropsSchemaObject.extend({
  type: z.literal('text'),
  content: z.string(),
  tag: z.enum(['span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6']).default('p'),
});

export const ButtonPropsSchema = BasePropsSchemaObject.extend({
  type: z.literal('button'),
  label: z.string().optional(),
  variant: z.enum(['primary', 'secondary', 'outline', 'ghost', 'danger']).optional(),
  size: z.enum(['sm', 'md', 'lg']).optional(),
  disabled: z.boolean().optional(),
  onClick: z.string().optional(), // Event handler name/reference (legacy)
});

export const ContainerPropsSchema = BasePropsSchemaObject.extend({
  type: z.literal('container'),
  layout: z.enum(['flex', 'grid', 'block']).default('flex'),
  direction: z.enum(['row', 'column']).optional(),
  wrap: z.boolean().optional(),
});

export const ImagePropsSchema = BasePropsSchemaObject.extend({
  type: z.literal('image'),
  src: z.string().url(),
  alt: z.string(),
  width: z.number().optional(),
  height: z.number().optional(),
  loading: z.enum(['lazy', 'eager']).default('lazy'),
});

export const InputPropsSchema = BasePropsSchemaObject.extend({
  type: z.literal('input'),
  inputType: z.enum(['text', 'email', 'password', 'number', 'tel', 'url']).default('text'),
  placeholder: z.string().optional(),
  defaultValue: z.string().optional(),
  required: z.boolean().default(false),
  disabled: z.boolean().default(false),
});

export const CardPropsSchema = BasePropsSchemaObject.extend({
  type: z.literal('card'),
  variant: z.enum(['elevated', 'outlined', 'filled']).default('elevated'),
  padding: z.enum(['none', 'sm', 'md', 'lg']).default('md'),
});

/**
 * Union of all element types
 * Using regular union (not discriminated) to support custom types via BasePropsSchema
 */
export const ElementSchema = z.union([
  TextPropsSchema,
  ButtonPropsSchema,
  ContainerPropsSchema,
  ImagePropsSchema,
  InputPropsSchema,
  CardPropsSchema,
  BasePropsSchema, // Fallback for custom types
]) as z.ZodType<Element>;

export type Element = z.infer<typeof BasePropsSchema> & {
  children?: Element[];
};

/**
 * Canvas State Schema
 */
export const CanvasStateSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
  version: z.number().int().min(1).default(1),
  framework: z.enum(['react', 'next', 'vue']).default('next'),
  elements: z.array(ElementSchema),
  designTokens: DesignTokensSchema.optional(),
  metadata: z.object({
    createdAt: z.string().datetime().optional(),
    updatedAt: z.string().datetime().optional(),
    createdBy: z.string().optional(),
    tags: z.array(z.string()).optional(),
    description: z.string().optional(),
  }).optional(),
});

export type CanvasState = z.infer<typeof CanvasStateSchema>;

/**
 * Code Generation Request Schema
 */
export const GenerateCodeRequestSchema = z.object({
  canvasState: CanvasStateSchema,
  options: z.object({
    typescript: z.boolean().default(true),
    framework: z.enum(['react', 'next']).default('next'),
    styleMethod: z.enum(['tailwind', 'css-modules', 'styled-components']).default('tailwind'),
    serverComponent: z.boolean().default(true),
    includeComments: z.boolean().default(false),
    minify: z.boolean().default(false),
    formatting: z.object({
      semi: z.boolean().default(true),
      singleQuote: z.boolean().default(true),
      tabWidth: z.number().min(2).max(8).default(2),
    }).optional(),
  }).optional(),
});

export type GenerateCodeRequest = z.infer<typeof GenerateCodeRequestSchema>;

/**
 * Component Save Schema
 */
export const SaveComponentSchema = z.object({
  name: z.string().min(1).max(255),
  canvasState: CanvasStateSchema,
  generatedCode: z.string().optional(),
  tags: z.array(z.string()).optional(),
  isPublic: z.boolean().default(false),
});

export type SaveComponent = z.infer<typeof SaveComponentSchema>;
