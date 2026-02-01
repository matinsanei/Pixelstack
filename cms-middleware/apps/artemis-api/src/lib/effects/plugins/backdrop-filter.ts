/**
 * CSS Backdrop Filter Plugin
 * Provides backdrop-filter effects for frosted glass, background blur, and more
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { EffectPlugin, BackdropFilterProperties } from '../core/types';

/**
 * Apply CSS backdrop-filter to an element
 * Includes webkit prefix for Safari compatibility
 */
function applyBackdropFilter(element: HTMLElement, props: BackdropFilterProperties): void {
  const filters: string[] = [];

  // Blur filter
  if (props.blur !== undefined && props.blur > 0) {
    filters.push(`blur(${props.blur}px)`);
  }

  // Brightness filter
  if (props.brightness !== undefined && props.brightness !== 100) {
    filters.push(`brightness(${props.brightness}%)`);
  }

  // Contrast filter
  if (props.contrast !== undefined && props.contrast !== 100) {
    filters.push(`contrast(${props.contrast}%)`);
  }

  // Grayscale filter
  if (props.grayscale !== undefined && props.grayscale > 0) {
    filters.push(`grayscale(${props.grayscale}%)`);
  }

  // Hue rotate filter
  if (props.hueRotate !== undefined && props.hueRotate !== 0) {
    filters.push(`hue-rotate(${props.hueRotate}deg)`);
  }

  // Invert filter
  if (props.invert !== undefined && props.invert > 0) {
    filters.push(`invert(${props.invert}%)`);
  }

  // Saturate filter
  if (props.saturate !== undefined && props.saturate !== 100) {
    filters.push(`saturate(${props.saturate}%)`);
  }

  // Sepia filter
  if (props.sepia !== undefined && props.sepia > 0) {
    filters.push(`sepia(${props.sepia}%)`);
  }

  // Opacity filter
  if (props.opacity !== undefined && props.opacity !== 100) {
    filters.push(`opacity(${props.opacity}%)`);
  }

  // Apply filters with vendor prefix for Safari
  const filterValue = filters.length > 0 ? filters.join(' ') : 'none';
  element.style.backdropFilter = filterValue;
  (element.style as any).webkitBackdropFilter = filterValue; // Safari fallback
}

/**
 * Backdrop Filter Plugin Definition
 */
export const BackdropFilterPlugin: EffectPlugin = {
  id: 'css-backdrop-filter',
  name: 'Backdrop Filter',
  category: 'filter',
  description: 'Background blur and filter effects (frosted glass, glassmorphism)',
  icon: '🌫️',
  color: '#06b6d4', // cyan-500
  gpu: true,
  properties: [
    {
      id: 'blur',
      name: 'Blur',
      type: 'range',
      value: 0,
      min: 0,
      max: 50,
      step: 0.5,
      unit: 'px',
      description: 'Background blur amount',
    },
    {
      id: 'brightness',
      name: 'Brightness',
      type: 'range',
      value: 100,
      min: 0,
      max: 200,
      step: 1,
      unit: '%',
      description: 'Background brightness level',
    },
    {
      id: 'contrast',
      name: 'Contrast',
      type: 'range',
      value: 100,
      min: 0,
      max: 200,
      step: 1,
      unit: '%',
      description: 'Background contrast level',
    },
    {
      id: 'grayscale',
      name: 'Grayscale',
      type: 'range',
      value: 0,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Background grayscale amount',
    },
    {
      id: 'hueRotate',
      name: 'Hue Rotate',
      type: 'range',
      value: 0,
      min: 0,
      max: 360,
      step: 1,
      unit: 'deg',
      description: 'Background hue rotation',
    },
    {
      id: 'invert',
      name: 'Invert',
      type: 'range',
      value: 0,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Background color inversion',
    },
    {
      id: 'saturate',
      name: 'Saturate',
      type: 'range',
      value: 100,
      min: 0,
      max: 200,
      step: 1,
      unit: '%',
      description: 'Background saturation level',
    },
    {
      id: 'sepia',
      name: 'Sepia',
      type: 'range',
      value: 0,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Background sepia tone',
    },
    {
      id: 'opacity',
      name: 'Opacity',
      type: 'range',
      value: 100,
      min: 0,
      max: 100,
      step: 1,
      unit: '%',
      description: 'Background opacity',
    },
  ],
  apply: applyBackdropFilter as any,
};

/**
 * Backdrop Filter Presets
 * Ready-to-use configurations for common effects
 */
export const BackdropFilterPresets = {
  // Classic frosted glass effect (iOS/macOS style)
  'frosted-glass': {
    blur: 10,
    brightness: 110,
    saturate: 120,
    opacity: 90,
  },

  // Light blur effects
  'blur-light': {
    blur: 5,
    brightness: 105,
  },
  'blur-medium': {
    blur: 15,
    brightness: 105,
  },
  'blur-heavy': {
    blur: 30,
    brightness: 105,
  },

  // Glass variations
  'dark-glass': {
    blur: 12,
    brightness: 70,
    saturate: 110,
    opacity: 85,
  },
  'light-glass': {
    blur: 8,
    brightness: 140,
    saturate: 110,
    opacity: 90,
  },
  'colorful-glass': {
    blur: 10,
    brightness: 110,
    saturate: 180,
    contrast: 110,
    opacity: 88,
  },

  // Monochrome effects
  'monochrome-blur': {
    blur: 12,
    grayscale: 100,
    brightness: 105,
  },

  // Temperature-tinted blurs
  'warm-blur': {
    blur: 10,
    hueRotate: 15,
    saturate: 120,
    brightness: 108,
  },
  'cool-blur': {
    blur: 10,
    hueRotate: 180,
    saturate: 120,
    brightness: 108,
  },

  // Dramatic effects
  'dramatic-backdrop': {
    blur: 20,
    contrast: 140,
    saturate: 150,
    brightness: 95,
  },

  // Subtle effects
  'subtle-backdrop': {
    blur: 4,
    brightness: 102,
    saturate: 105,
  },

  // Inverted glass
  'inverted-glass': {
    blur: 10,
    invert: 100,
    brightness: 110,
  },

  // Sepia glass (vintage look)
  'vintage-glass': {
    blur: 8,
    sepia: 60,
    contrast: 110,
    brightness: 105,
  },

  // High contrast blur
  'high-contrast-blur': {
    blur: 15,
    contrast: 160,
    saturate: 140,
  },

  // Soft focus
  'soft-focus': {
    blur: 25,
    brightness: 115,
    saturate: 90,
    opacity: 95,
  },
};
