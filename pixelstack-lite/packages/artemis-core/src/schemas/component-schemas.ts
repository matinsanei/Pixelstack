/**
 * @file component-schemas.ts
 * @description Component Schema Registry
 * Defines editable prop schemas for all pre-defined Artemis components
 * Part of Parametric UI Orchestrator system
 */

import type { PropSchema, PropFieldType } from '../types';

/**
 * PixelButton Component Schema
 */
export const PIXEL_BUTTON_SCHEMA: PropSchema = {
  componentName: 'PixelButton',
  version: '1.0.0',
  category: 'interactive',
  fields: [
    {
      name: 'variant',
      label: 'Button Style',
      type: 'select' as PropFieldType,
      description: 'Visual style variant',
      defaultValue: 'primary',
      required: true,
      options: [
        { label: 'Primary', value: 'primary' },
        { label: 'Secondary', value: 'secondary' },
        { label: 'Outline', value: 'outline' },
        { label: 'Ghost', value: 'ghost' },
        { label: 'Danger', value: 'danger' },
        { label: 'Success', value: 'success' },
      ],
    },
    {
      name: 'size',
      label: 'Size',
      type: 'select' as PropFieldType,
      defaultValue: 'md',
      options: [
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
        { label: 'XL', value: 'xl' },
      ],
    },
    {
      name: 'label',
      label: 'Button Text',
      type: 'text' as PropFieldType,
      defaultValue: 'Click Me',
      required: true,
    },
    {
      name: 'disabled',
      label: 'Disabled',
      type: 'toggle' as PropFieldType,
      defaultValue: false,
    },
    {
      name: 'fullWidth',
      label: 'Full Width',
      type: 'toggle' as PropFieldType,
      defaultValue: false,
    },
    {
      name: 'rounding',
      label: 'Corner Radius',
      type: 'slider' as PropFieldType,
      defaultValue: 2,
      sliderConfig: {
        min: 0,
        max: 5,
        step: 1,
        defaultValue: 2,
      },
      tailwindMapping: {
        category: 'rounding',
        valueToClass: {
          0: 'rounded-none',
          1: 'rounded-sm',
          2: 'rounded-md',
          3: 'rounded-lg',
          4: 'rounded-xl',
          5: 'rounded-full',
        },
      },
    },
    {
      name: 'icon',
      label: 'Icon',
      type: 'icon' as PropFieldType,
      description: 'Lucide icon name (optional)',
    },
    {
      name: 'iconPosition',
      label: 'Icon Position',
      type: 'select' as PropFieldType,
      defaultValue: 'left',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Right', value: 'right' },
      ],
    },
  ],
  presets: {
    cta: {
      variant: 'primary',
      size: 'lg',
      label: 'Get Started',
      fullWidth: true,
    },
    subtle: {
      variant: 'ghost',
      size: 'sm',
      label: 'Learn More',
    },
    danger: {
      variant: 'danger',
      size: 'md',
      label: 'Delete',
      rounding: 2,
    },
  },
};

/**
 * PixelCard Component Schema
 */
export const PIXEL_CARD_SCHEMA: PropSchema = {
  componentName: 'PixelCard',
  version: '1.0.0',
  category: 'content',
  fields: [
    {
      name: 'variant',
      label: 'Card Style',
      type: 'select' as PropFieldType,
      defaultValue: 'default',
      options: [
        { label: 'Default', value: 'default' },
        { label: 'Elevated', value: 'elevated' },
        { label: 'Outlined', value: 'outlined' },
        { label: 'Filled', value: 'filled' },
      ],
    },
    {
      name: 'padding',
      label: 'Padding',
      type: 'slider' as PropFieldType,
      defaultValue: 6,
      sliderConfig: {
        min: 0,
        max: 12,
        step: 1,
        defaultValue: 6,
      },
      tailwindMapping: {
        category: 'spacing',
        valueToClass: {
          0: 'p-0',
          2: 'p-2',
          4: 'p-4',
          6: 'p-6',
          8: 'p-8',
          10: 'p-10',
          12: 'p-12',
        },
      },
    },
    {
      name: 'rounding',
      label: 'Corner Radius',
      type: 'slider' as PropFieldType,
      defaultValue: 3,
      sliderConfig: {
        min: 0,
        max: 5,
        step: 1,
        defaultValue: 3,
      },
      tailwindMapping: {
        category: 'rounding',
        valueToClass: {
          0: 'rounded-none',
          1: 'rounded-sm',
          2: 'rounded-md',
          3: 'rounded-lg',
          4: 'rounded-xl',
          5: 'rounded-2xl',
        },
      },
    },
    {
      name: 'shadow',
      label: 'Shadow Depth',
      type: 'slider' as PropFieldType,
      defaultValue: 2,
      sliderConfig: {
        min: 0,
        max: 6,
        step: 1,
        defaultValue: 2,
      },
      tailwindMapping: {
        category: 'shadow',
        valueToClass: {
          0: 'shadow-none',
          1: 'shadow-sm',
          2: 'shadow',
          3: 'shadow-md',
          4: 'shadow-lg',
          5: 'shadow-xl',
          6: 'shadow-2xl',
        },
      },
    },
    {
      name: 'hoverable',
      label: 'Hover Effect',
      type: 'toggle' as PropFieldType,
      defaultValue: true,
    },
  ],
  presets: {
    product: {
      variant: 'elevated',
      padding: 6,
      rounding: 3,
      shadow: 3,
      hoverable: true,
    },
    info: {
      variant: 'outlined',
      padding: 4,
      rounding: 2,
      shadow: 0,
    },
  },
};

/**
 * PixelHero Component Schema
 */
export const PIXEL_HERO_SCHEMA: PropSchema = {
  componentName: 'PixelHero',
  version: '1.0.0',
  category: 'content',
  fields: [
    {
      name: 'variant',
      label: 'Hero Style',
      type: 'select' as PropFieldType,
      defaultValue: 'modern',
      options: [
        { label: 'Modern', value: 'modern' },
        { label: 'Retro', value: 'retro' },
        { label: 'Minimal', value: 'minimal' },
        { label: 'Bold', value: 'bold' },
        { label: 'Gradient', value: 'gradient' },
      ],
    },
    {
      name: 'heading',
      label: 'Main Heading',
      type: 'text' as PropFieldType,
      defaultValue: 'Welcome to Our Platform',
      required: true,
    },
    {
      name: 'subheading',
      label: 'Subheading',
      type: 'text' as PropFieldType,
      defaultValue: 'Build amazing experiences with ease',
    },
    {
      name: 'ctaText',
      label: 'CTA Button Text',
      type: 'text' as PropFieldType,
      defaultValue: 'Get Started',
    },
    {
      name: 'padding',
      label: 'Padding',
      type: 'slider' as PropFieldType,
      defaultValue: 16,
      sliderConfig: {
        min: 8,
        max: 32,
        step: 4,
        defaultValue: 16,
      },
      tailwindMapping: {
        category: 'spacing',
        valueToClass: {
          8: 'p-8',
          12: 'p-12',
          16: 'p-16',
          20: 'p-20',
          24: 'p-24',
          28: 'p-28',
          32: 'p-32',
        },
      },
    },
    {
      name: 'alignment',
      label: 'Text Alignment',
      type: 'select' as PropFieldType,
      defaultValue: 'center',
      options: [
        { label: 'Left', value: 'left' },
        { label: 'Center', value: 'center' },
        { label: 'Right', value: 'right' },
      ],
    },
    {
      name: 'bgImage',
      label: 'Background Image',
      type: 'image' as PropFieldType,
      description: 'Optional background image URL',
    },
    {
      name: 'overlay',
      label: 'Image Overlay',
      type: 'slider' as PropFieldType,
      defaultValue: 50,
      sliderConfig: {
        min: 0,
        max: 100,
        step: 10,
        defaultValue: 50,
      },
      description: 'Darken background image for text readability',
    },
  ],
  presets: {
    ecommerce: {
      variant: 'gradient',
      heading: 'Shop the Latest Collection',
      subheading: 'Discover premium products curated for you',
      ctaText: 'Browse Now',
      padding: 20,
      alignment: 'center',
    },
    saas: {
      variant: 'modern',
      heading: 'Scale Your Business',
      subheading: 'All-in-one platform for modern teams',
      ctaText: 'Start Free Trial',
      padding: 16,
      alignment: 'center',
    },
  },
};

/**
 * PixelInput Component Schema
 */
export const PIXEL_INPUT_SCHEMA: PropSchema = {
  componentName: 'PixelInput',
  version: '1.0.0',
  category: 'interactive',
  fields: [
    {
      name: 'type',
      label: 'Input Type',
      type: 'select' as PropFieldType,
      defaultValue: 'text',
      options: [
        { label: 'Text', value: 'text' },
        { label: 'Email', value: 'email' },
        { label: 'Password', value: 'password' },
        { label: 'Number', value: 'number' },
        { label: 'Tel', value: 'tel' },
        { label: 'URL', value: 'url' },
        { label: 'Search', value: 'search' },
      ],
    },
    {
      name: 'label',
      label: 'Field Label',
      type: 'text' as PropFieldType,
      defaultValue: 'Enter text',
    },
    {
      name: 'placeholder',
      label: 'Placeholder',
      type: 'text' as PropFieldType,
      defaultValue: 'Type here...',
    },
    {
      name: 'required',
      label: 'Required',
      type: 'toggle' as PropFieldType,
      defaultValue: false,
    },
    {
      name: 'disabled',
      label: 'Disabled',
      type: 'toggle' as PropFieldType,
      defaultValue: false,
    },
    {
      name: 'size',
      label: 'Size',
      type: 'select' as PropFieldType,
      defaultValue: 'md',
      options: [
        { label: 'Small', value: 'sm' },
        { label: 'Medium', value: 'md' },
        { label: 'Large', value: 'lg' },
      ],
    },
    {
      name: 'rounding',
      label: 'Corner Radius',
      type: 'slider' as PropFieldType,
      defaultValue: 2,
      sliderConfig: {
        min: 0,
        max: 5,
        step: 1,
        defaultValue: 2,
      },
      tailwindMapping: {
        category: 'rounding',
        valueToClass: {
          0: 'rounded-none',
          1: 'rounded-sm',
          2: 'rounded-md',
          3: 'rounded-lg',
          4: 'rounded-xl',
          5: 'rounded-full',
        },
      },
    },
  ],
  presets: {
    search: {
      type: 'search',
      label: 'Search',
      placeholder: 'Search products...',
      rounding: 5,
    },
    email: {
      type: 'email',
      label: 'Email Address',
      placeholder: 'you@example.com',
      required: true,
    },
  },
};

/**
 * Component Schema Registry
 */
export const COMPONENT_SCHEMA_REGISTRY: Record<string, PropSchema> = {
  PixelButton: PIXEL_BUTTON_SCHEMA,
  PixelCard: PIXEL_CARD_SCHEMA,
  PixelHero: PIXEL_HERO_SCHEMA,
  PixelInput: PIXEL_INPUT_SCHEMA,
};

/**
 * Get schema for a component
 */
export function getComponentSchema(componentName: string): PropSchema | undefined {
  return COMPONENT_SCHEMA_REGISTRY[componentName];
}

/**
 * Get all available component names
 */
export function getAvailableComponents(): string[] {
  return Object.keys(COMPONENT_SCHEMA_REGISTRY);
}

/**
 * Get preset for a component
 */
export function getComponentPreset(
  componentName: string,
  presetName: string
): Record<string, unknown> | undefined {
  const schema = getComponentSchema(componentName);
  return schema?.presets?.[presetName];
}
