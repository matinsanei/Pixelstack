/**
 * CSS Mask Plugin
 * Provides image and gradient masking effects
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { EffectPlugin, MaskProperties } from '../core/types';

/**
 * Apply CSS mask to an element
 * Supports image masks, linear gradients, and radial gradients
 */
function applyMask(element: HTMLElement, props: MaskProperties): void {
  // Reset mask if type is none
  if (props.type === 'none') {
    element.style.mask = 'none';
    element.style.maskImage = 'none';
    (element.style as any).webkitMask = 'none';
    (element.style as any).webkitMaskImage = 'none';
    return;
  }

  let maskImage = '';

  // Image mask
  if (props.type === 'image' && props.imageUrl) {
    maskImage = `url(${props.imageUrl})`;
  }

  // Linear gradient mask
  else if (props.type === 'linear-gradient' && props.gradientStops) {
    const direction = props.gradientDirection || 'to bottom';
    const stops = props.gradientStops
      .map((stop) => `${stop.color} ${stop.position}%`)
      .join(', ');
    maskImage = `linear-gradient(${direction}, ${stops})`;
  }

  // Radial gradient mask
  else if (props.type === 'radial-gradient' && props.gradientStops) {
    const shape = props.radialShape || 'circle';
    const position = props.radialPosition || 'center';
    const stops = props.gradientStops
      .map((stop) => `${stop.color} ${stop.position}%`)
      .join(', ');
    maskImage = `radial-gradient(${shape} at ${position}, ${stops})`;
  }

  // Apply mask image with vendor prefix for Safari
  if (maskImage) {
    element.style.maskImage = maskImage;
    (element.style as any).webkitMaskImage = maskImage;

    // Apply mask properties
    const maskSize = props.maskSize || 'cover';
    const maskPosition = props.maskPosition || 'center';
    const maskRepeat = props.maskRepeat || 'no-repeat';

    element.style.maskSize = maskSize;
    element.style.maskPosition = maskPosition;
    element.style.maskRepeat = maskRepeat;

    (element.style as any).webkitMaskSize = maskSize;
    (element.style as any).webkitMaskPosition = maskPosition;
    (element.style as any).webkitMaskRepeat = maskRepeat;

    // Apply mask composite if specified
    if (props.maskComposite) {
      element.style.maskComposite = props.maskComposite;
      (element.style as any).webkitMaskComposite = props.maskComposite;
    }
  }
}

/**
 * Mask Plugin Definition
 */
export const MaskPlugin: EffectPlugin = {
  id: 'css-mask',
  name: 'Mask',
  category: 'filter',
  description: 'Image and gradient masking effects (fade edges, vignette, spotlight)',
  icon: '🎭',
  color: '#a855f7', // purple-500
  gpu: true,
  properties: [
    {
      id: 'type',
      name: 'Mask Type',
      type: 'select',
      value: 'linear-gradient',
      options: ['none', 'image', 'linear-gradient', 'radial-gradient'],
      description: 'Type of mask to apply',
    },
    {
      id: 'imageUrl',
      name: 'Image URL',
      type: 'string',
      value: '',
      description: 'URL of mask image (PNG with alpha channel)',
      visibleWhen: { type: 'image' },
    },
    {
      id: 'gradientDirection',
      name: 'Gradient Direction',
      type: 'select',
      value: 'to bottom',
      options: [
        'to top',
        'to bottom',
        'to left',
        'to right',
        'to top left',
        'to top right',
        'to bottom left',
        'to bottom right',
        '45deg',
        '90deg',
        '135deg',
        '180deg',
      ],
      description: 'Direction of linear gradient',
      visibleWhen: { type: 'linear-gradient' },
    },
    {
      id: 'radialShape',
      name: 'Radial Shape',
      type: 'select',
      value: 'circle',
      options: ['circle', 'ellipse'],
      description: 'Shape of radial gradient',
      visibleWhen: { type: 'radial-gradient' },
    },
    {
      id: 'radialPosition',
      name: 'Radial Position',
      type: 'select',
      value: 'center',
      options: [
        'center',
        'top',
        'bottom',
        'left',
        'right',
        'top left',
        'top right',
        'bottom left',
        'bottom right',
      ],
      description: 'Position of radial gradient center',
      visibleWhen: { type: 'radial-gradient' },
    },
    {
      id: 'maskSize',
      name: 'Mask Size',
      type: 'select',
      value: 'cover',
      options: ['auto', 'cover', 'contain', '100% 100%', '100% auto', 'auto 100%'],
      description: 'Size of mask',
    },
    {
      id: 'maskPosition',
      name: 'Mask Position',
      type: 'select',
      value: 'center',
      options: [
        'center',
        'top',
        'bottom',
        'left',
        'right',
        'top left',
        'top right',
        'bottom left',
        'bottom right',
      ],
      description: 'Position of mask',
    },
    {
      id: 'maskRepeat',
      name: 'Mask Repeat',
      type: 'select',
      value: 'no-repeat',
      options: ['repeat', 'no-repeat', 'repeat-x', 'repeat-y'],
      description: 'Repeat behavior of mask',
    },
    {
      id: 'maskComposite',
      name: 'Mask Composite',
      type: 'select',
      value: 'add',
      options: ['add', 'subtract', 'intersect', 'exclude'],
      description: 'How multiple masks combine',
    },
  ],
  apply: applyMask as any,
};

/**
 * Mask Presets
 * Ready-to-use gradient masks for common effects
 */
export const MaskPresets = {
  // Edge fades
  'fade-edges': {
    type: 'linear-gradient',
    gradientDirection: 'to bottom',
    gradientStops: [
      { color: 'transparent', position: 0 },
      { color: 'black', position: 10 },
      { color: 'black', position: 90 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
    maskPosition: 'center',
  },

  'fade-top': {
    type: 'linear-gradient',
    gradientDirection: 'to bottom',
    gradientStops: [
      { color: 'transparent', position: 0 },
      { color: 'black', position: 30 },
      { color: 'black', position: 100 },
    ],
    maskSize: 'cover',
  },

  'fade-bottom': {
    type: 'linear-gradient',
    gradientDirection: 'to bottom',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'black', position: 70 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  'fade-left': {
    type: 'linear-gradient',
    gradientDirection: 'to right',
    gradientStops: [
      { color: 'transparent', position: 0 },
      { color: 'black', position: 30 },
      { color: 'black', position: 100 },
    ],
    maskSize: 'cover',
  },

  'fade-right': {
    type: 'linear-gradient',
    gradientDirection: 'to right',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'black', position: 70 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  // Radial effects
  'spotlight': {
    type: 'radial-gradient',
    radialShape: 'circle',
    radialPosition: 'center',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'black', position: 40 },
      { color: 'transparent', position: 70 },
    ],
    maskSize: 'cover',
  },

  'vignette': {
    type: 'radial-gradient',
    radialShape: 'ellipse',
    radialPosition: 'center',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'black', position: 50 },
      { color: 'rgba(0,0,0,0.5)', position: 80 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  'circular-fade': {
    type: 'radial-gradient',
    radialShape: 'circle',
    radialPosition: 'center',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  // Diagonal fades
  'diagonal-fade': {
    type: 'linear-gradient',
    gradientDirection: '45deg',
    gradientStops: [
      { color: 'transparent', position: 0 },
      { color: 'black', position: 50 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  'diagonal-fade-reverse': {
    type: 'linear-gradient',
    gradientDirection: '135deg',
    gradientStops: [
      { color: 'transparent', position: 0 },
      { color: 'black', position: 50 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  // Corner fades
  'corner-fade-tl': {
    type: 'radial-gradient',
    radialShape: 'circle',
    radialPosition: 'top left',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  'corner-fade-tr': {
    type: 'radial-gradient',
    radialShape: 'circle',
    radialPosition: 'top right',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  'corner-fade-bl': {
    type: 'radial-gradient',
    radialShape: 'circle',
    radialPosition: 'bottom left',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  'corner-fade-br': {
    type: 'radial-gradient',
    radialShape: 'circle',
    radialPosition: 'bottom right',
    gradientStops: [
      { color: 'black', position: 0 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },

  // Advanced effects
  'double-spotlight': {
    type: 'radial-gradient',
    radialShape: 'ellipse',
    radialPosition: 'center',
    gradientStops: [
      { color: 'transparent', position: 0 },
      { color: 'black', position: 20 },
      { color: 'black', position: 40 },
      { color: 'transparent', position: 60 },
    ],
    maskSize: 'cover',
  },

  'soft-edges': {
    type: 'linear-gradient',
    gradientDirection: 'to bottom',
    gradientStops: [
      { color: 'transparent', position: 0 },
      { color: 'black', position: 5 },
      { color: 'black', position: 95 },
      { color: 'transparent', position: 100 },
    ],
    maskSize: 'cover',
  },
};
