/**
 * CSS Mix Blend Mode Plugin
 * Provides blend mode effects for layering and compositing
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { EffectPlugin, MixBlendModeProperties } from '../core/types';

/**
 * Apply CSS mix-blend-mode to an element
 * Controls how element blends with background layers
 */
function applyBlendMode(element: HTMLElement, props: MixBlendModeProperties): void {
  // Apply blend mode
  element.style.mixBlendMode = props.blendMode;

  // Apply isolation (creates stacking context)
  if (props.isolation !== undefined) {
    element.style.isolation = props.isolation;
  }

  // Apply opacity
  if (props.opacity !== undefined) {
    element.style.opacity = `${props.opacity / 100}`;
  }
}

/**
 * Mix Blend Mode Plugin Definition
 */
export const MixBlendModePlugin: EffectPlugin = {
  id: 'css-blend-mode',
  name: 'Mix Blend Mode',
  category: 'filter',
  description: 'Blend modes for layering and compositing effects',
  icon: '🎨',
  color: '#ec4899', // pink-500
  gpu: true,
  properties: [
    {
      id: 'blendMode',
      name: 'Blend Mode',
      type: 'select',
      value: 'normal',
      options: [
        'normal',
        'multiply',
        'screen',
        'overlay',
        'darken',
        'lighten',
        'color-dodge',
        'color-burn',
        'hard-light',
        'soft-light',
        'difference',
        'exclusion',
        'hue',
        'saturation',
        'color',
        'luminosity',
      ],
      description: 'How element blends with background',
    },
    {
      id: 'isolation',
      name: 'Isolation',
      type: 'select',
      value: 'auto',
      options: ['auto', 'isolate'],
      description: 'Create stacking context (isolate blend from parent)',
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
      description: 'Element opacity',
    },
  ],
  apply: applyBlendMode as any,
};

/**
 * Mix Blend Mode Presets
 * Ready-to-use configurations for common blend effects
 */
export const MixBlendModePresets = {
  // Darkening modes
  'multiply-dark': {
    blendMode: 'multiply',
    opacity: 100,
  },
  'multiply-subtle': {
    blendMode: 'multiply',
    opacity: 60,
  },
  'darken-overlay': {
    blendMode: 'darken',
    opacity: 80,
  },
  'color-burn-dramatic': {
    blendMode: 'color-burn',
    opacity: 70,
  },

  // Lightening modes
  'screen-light': {
    blendMode: 'screen',
    opacity: 100,
  },
  'screen-subtle': {
    blendMode: 'screen',
    opacity: 50,
  },
  'lighten-overlay': {
    blendMode: 'lighten',
    opacity: 80,
  },
  'color-dodge-bright': {
    blendMode: 'color-dodge',
    opacity: 60,
  },

  // Contrast modes
  'overlay-blend': {
    blendMode: 'overlay',
    opacity: 100,
  },
  'overlay-subtle': {
    blendMode: 'overlay',
    opacity: 50,
  },
  'hard-light-dramatic': {
    blendMode: 'hard-light',
    opacity: 90,
  },
  'soft-light-subtle': {
    blendMode: 'soft-light',
    opacity: 80,
  },

  // Inversion modes
  'difference-invert': {
    blendMode: 'difference',
    opacity: 100,
  },
  'difference-subtle': {
    blendMode: 'difference',
    opacity: 40,
  },
  'exclusion-muted': {
    blendMode: 'exclusion',
    opacity: 70,
  },

  // Color modes
  'hue-shift': {
    blendMode: 'hue',
    opacity: 100,
  },
  'hue-tint': {
    blendMode: 'hue',
    opacity: 60,
  },
  'saturation-boost': {
    blendMode: 'saturation',
    opacity: 100,
  },
  'saturation-subtle': {
    blendMode: 'saturation',
    opacity: 50,
  },
  'color-overlay': {
    blendMode: 'color',
    opacity: 80,
  },
  'luminosity-only': {
    blendMode: 'luminosity',
    opacity: 100,
  },

  // Isolated blends (prevent blending with parent)
  'isolated-multiply': {
    blendMode: 'multiply',
    isolation: 'isolate',
    opacity: 100,
  },
  'isolated-screen': {
    blendMode: 'screen',
    isolation: 'isolate',
    opacity: 100,
  },
  'isolated-overlay': {
    blendMode: 'overlay',
    isolation: 'isolate',
    opacity: 100,
  },

  // Transparent blends
  'transparent-multiply': {
    blendMode: 'multiply',
    opacity: 30,
  },
  'transparent-screen': {
    blendMode: 'screen',
    opacity: 30,
  },
  'transparent-overlay': {
    blendMode: 'overlay',
    opacity: 40,
  },
};
