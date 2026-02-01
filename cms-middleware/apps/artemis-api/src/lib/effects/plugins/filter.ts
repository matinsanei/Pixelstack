/**
 * CSS Filter Plugin
 * Provides visual filters (blur, brightness, contrast, etc.)
 */

import type { EffectPlugin, FilterProperties } from '../core/types';

/**
 * Apply CSS filters to an element
 */
function applyFilter(element: HTMLElement, props: FilterProperties): void {
  const filters: string[] = [];

  if (props.blur !== undefined && props.blur > 0) {
    filters.push(`blur(${props.blur}px)`);
  }

  if (props.brightness !== undefined && props.brightness !== 100) {
    filters.push(`brightness(${props.brightness}%)`);
  }

  if (props.contrast !== undefined && props.contrast !== 100) {
    filters.push(`contrast(${props.contrast}%)`);
  }

  if (props.grayscale !== undefined && props.grayscale > 0) {
    filters.push(`grayscale(${props.grayscale}%)`);
  }

  if (props.hueRotate !== undefined && props.hueRotate !== 0) {
    filters.push(`hue-rotate(${props.hueRotate}deg)`);
  }

  if (props.invert !== undefined && props.invert > 0) {
    filters.push(`invert(${props.invert}%)`);
  }

  if (props.saturate !== undefined && props.saturate !== 100) {
    filters.push(`saturate(${props.saturate}%)`);
  }

  if (props.sepia !== undefined && props.sepia > 0) {
    filters.push(`sepia(${props.sepia}%)`);
  }

  if (props.dropShadow !== undefined) {
    filters.push(`drop-shadow(${props.dropShadow})`);
  }

  element.style.filter = filters.join(' ');
}

/**
 * Filter Plugin Definition
 */
export const FilterPlugin: EffectPlugin = {
  id: 'css-filter',
  name: 'CSS Filter',
  category: 'filter',
  description: 'Visual filters for blur, brightness, contrast, and more',
  icon: '🎨',
  color: '#8b5cf6',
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
      description: 'Gaussian blur (px)',
    },
    {
      id: 'brightness',
      name: 'Brightness',
      type: 'range',
      value: 100,
      min: 0,
      max: 200,
      step: 1,
      description: 'Brightness level (%)',
    },
    {
      id: 'contrast',
      name: 'Contrast',
      type: 'range',
      value: 100,
      min: 0,
      max: 200,
      step: 1,
      description: 'Contrast level (%)',
    },
    {
      id: 'grayscale',
      name: 'Grayscale',
      type: 'range',
      value: 0,
      min: 0,
      max: 100,
      step: 1,
      description: 'Grayscale amount (%)',
    },
    {
      id: 'hueRotate',
      name: 'Hue Rotate',
      type: 'range',
      value: 0,
      min: 0,
      max: 360,
      step: 1,
      description: 'Hue rotation (deg)',
    },
    {
      id: 'invert',
      name: 'Invert',
      type: 'range',
      value: 0,
      min: 0,
      max: 100,
      step: 1,
      description: 'Invert colors (%)',
    },
    {
      id: 'saturate',
      name: 'Saturate',
      type: 'range',
      value: 100,
      min: 0,
      max: 200,
      step: 1,
      description: 'Saturation level (%)',
    },
    {
      id: 'sepia',
      name: 'Sepia',
      type: 'range',
      value: 0,
      min: 0,
      max: 100,
      step: 1,
      description: 'Sepia tone (%)',
    },
    {
      id: 'dropShadow',
      name: 'Drop Shadow',
      type: 'string',
      value: '',
      description: 'Drop shadow (e.g., "2px 2px 4px rgba(0,0,0,0.5)")',
    },
  ],
  apply: applyFilter as any,
};

/**
 * Filter Presets
 */
export const FilterPresets = {
  grayscale: {
    grayscale: 100,
  },
  sepia: {
    sepia: 80,
  },
  'high-contrast': {
    contrast: 150,
    brightness: 110,
  },
  'low-contrast': {
    contrast: 60,
    brightness: 90,
  },
  'vibrant': {
    saturate: 150,
    brightness: 105,
  },
  'faded': {
    saturate: 50,
    brightness: 95,
  },
  'blur-soft': {
    blur: 5,
  },
  'blur-medium': {
    blur: 10,
  },
  'blur-heavy': {
    blur: 20,
  },
  'invert': {
    invert: 100,
  },
  'hue-shift-warm': {
    hueRotate: 30,
  },
  'hue-shift-cool': {
    hueRotate: 180,
  },
  'vintage': {
    sepia: 60,
    contrast: 110,
    brightness: 95,
  },
  'dramatic': {
    contrast: 140,
    saturate: 130,
  },
};
