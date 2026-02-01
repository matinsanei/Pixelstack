/**
 * CSS Transform Plugin
 * Provides 2D/3D transforms (translate, scale, rotate, skew)
 */

import type { EffectPlugin, TransformProperties } from '../core/types';

/**
 * Apply CSS transform to an element
 */
function applyTransform(element: HTMLElement, props: TransformProperties): void {
  const transforms: string[] = [];

  // Translate
  if (props.translateX !== undefined || props.translateY !== undefined || props.translateZ !== undefined) {
    const x = props.translateX ?? 0;
    const y = props.translateY ?? 0;
    const z = props.translateZ ?? 0;
    transforms.push(`translate3d(${x}px, ${y}px, ${z}px)`);
  }

  // Scale
  if (props.scaleX !== undefined || props.scaleY !== undefined || props.scaleZ !== undefined) {
    const x = props.scaleX ?? 1;
    const y = props.scaleY ?? 1;
    const z = props.scaleZ ?? 1;
    transforms.push(`scale3d(${x}, ${y}, ${z})`);
  }

  // Rotate
  if (props.rotateX !== undefined) {
    transforms.push(`rotateX(${props.rotateX}deg)`);
  }
  if (props.rotateY !== undefined) {
    transforms.push(`rotateY(${props.rotateY}deg)`);
  }
  if (props.rotateZ !== undefined) {
    transforms.push(`rotateZ(${props.rotateZ}deg)`);
  }

  // Skew
  if (props.skewX !== undefined) {
    transforms.push(`skewX(${props.skewX}deg)`);
  }
  if (props.skewY !== undefined) {
    transforms.push(`skewY(${props.skewY}deg)`);
  }

  // Perspective
  if (props.perspective !== undefined) {
    element.style.perspective = `${props.perspective}px`;
  }

  // Transform Origin
  if (props.transformOrigin !== undefined) {
    element.style.transformOrigin = props.transformOrigin;
  }

  // Apply all transforms
  element.style.transform = transforms.join(' ');
}

/**
 * Transform Plugin Definition
 */
export const TransformPlugin: EffectPlugin = {
  id: 'css-transform',
  name: 'CSS Transform',
  category: 'transform',
  description: '2D and 3D transformations (translate, scale, rotate, skew)',
  icon: '🔄',
  color: '#3b82f6',
  gpu: true,
  properties: [
    {
      id: 'translateX',
      name: 'Translate X',
      type: 'range',
      value: 0,
      min: -1000,
      max: 1000,
      step: 1,
      description: 'Move horizontally (px)',
    },
    {
      id: 'translateY',
      name: 'Translate Y',
      type: 'range',
      value: 0,
      min: -1000,
      max: 1000,
      step: 1,
      description: 'Move vertically (px)',
    },
    {
      id: 'translateZ',
      name: 'Translate Z',
      type: 'range',
      value: 0,
      min: -1000,
      max: 1000,
      step: 1,
      description: 'Move in depth (3D, px)',
    },
    {
      id: 'scaleX',
      name: 'Scale X',
      type: 'range',
      value: 1,
      min: 0,
      max: 5,
      step: 0.1,
      description: 'Scale horizontally',
    },
    {
      id: 'scaleY',
      name: 'Scale Y',
      type: 'range',
      value: 1,
      min: 0,
      max: 5,
      step: 0.1,
      description: 'Scale vertically',
    },
    {
      id: 'scaleZ',
      name: 'Scale Z',
      type: 'range',
      value: 1,
      min: 0,
      max: 5,
      step: 0.1,
      description: 'Scale in depth (3D)',
    },
    {
      id: 'rotateX',
      name: 'Rotate X',
      type: 'range',
      value: 0,
      min: -360,
      max: 360,
      step: 1,
      description: 'Rotate around X axis (deg)',
    },
    {
      id: 'rotateY',
      name: 'Rotate Y',
      type: 'range',
      value: 0,
      min: -360,
      max: 360,
      step: 1,
      description: 'Rotate around Y axis (deg)',
    },
    {
      id: 'rotateZ',
      name: 'Rotate Z',
      type: 'range',
      value: 0,
      min: -360,
      max: 360,
      step: 1,
      description: 'Rotate around Z axis (deg)',
    },
    {
      id: 'skewX',
      name: 'Skew X',
      type: 'range',
      value: 0,
      min: -90,
      max: 90,
      step: 1,
      description: 'Skew horizontally (deg)',
    },
    {
      id: 'skewY',
      name: 'Skew Y',
      type: 'range',
      value: 0,
      min: -90,
      max: 90,
      step: 1,
      description: 'Skew vertically (deg)',
    },
    {
      id: 'perspective',
      name: 'Perspective',
      type: 'range',
      value: 1000,
      min: 0,
      max: 5000,
      step: 100,
      description: '3D perspective (px)',
    },
    {
      id: 'transformOrigin',
      name: 'Transform Origin',
      type: 'select',
      value: 'center',
      options: [
        'center',
        'top',
        'top right',
        'right',
        'bottom right',
        'bottom',
        'bottom left',
        'left',
        'top left',
      ],
      description: 'Transform origin point',
    },
  ],
  apply: applyTransform as any,
};

/**
 * Transform Presets
 * 50+ ready-to-use transform configurations
 */
export const TransformPresets = {
  // ============================================================================
  // Basic Transforms (10 presets)
  // ============================================================================
  
  'scale-up': {
    scaleX: 1.2,
    scaleY: 1.2,
    scaleZ: 1.2,
  },
  'scale-down': {
    scaleX: 0.8,
    scaleY: 0.8,
    scaleZ: 0.8,
  },
  '3d-flip-x': {
    rotateX: 180,
  },
  '3d-flip-y': {
    rotateY: 180,
  },
  '3d-cube': {
    rotateX: 45,
    rotateY: 45,
    perspective: 1000,
  },
  'skewed': {
    skewX: 15,
    skewY: -5,
  },
  'slide-right': {
    translateX: 100,
  },
  'slide-left': {
    translateX: -100,
  },
  'slide-up': {
    translateY: -100,
  },
  'slide-down': {
    translateY: 100,
  },

  // ============================================================================
  // Bounce Effects (8 presets)
  // ============================================================================
  
  'bounce-in': {
    scaleX: 1.1,
    scaleY: 1.1,
    translateY: -20,
  },
  'bounce-out': {
    scaleX: 0.9,
    scaleY: 0.9,
    translateY: 20,
  },
  'bounce-left': {
    translateX: -30,
    scaleX: 0.95,
  },
  'bounce-right': {
    translateX: 30,
    scaleX: 0.95,
  },
  'bounce-up': {
    translateY: -30,
    scaleY: 0.95,
  },
  'bounce-down': {
    translateY: 30,
    scaleY: 0.95,
  },
  'bounce-scale': {
    scaleX: 1.15,
    scaleY: 1.15,
  },
  'bounce-rotate': {
    rotateZ: 15,
    scaleX: 1.05,
    scaleY: 1.05,
  },

  // ============================================================================
  // Elastic Effects (6 presets)
  // ============================================================================
  
  'elastic-in': {
    scaleX: 1.25,
    scaleY: 0.75,
  },
  'elastic-out': {
    scaleX: 0.75,
    scaleY: 1.25,
  },
  'elastic-left': {
    translateX: -50,
    scaleX: 1.1,
  },
  'elastic-right': {
    translateX: 50,
    scaleX: 1.1,
  },
  'elastic-scale': {
    scaleX: 1.3,
    scaleY: 0.7,
  },
  'elastic-rotate': {
    rotateZ: 25,
    scaleX: 1.1,
    scaleY: 0.9,
  },

  // ============================================================================
  // Swing Effects (4 presets)
  // ============================================================================
  
  'swing-left': {
    rotateZ: -15,
    transformOrigin: 'top center',
  },
  'swing-right': {
    rotateZ: 15,
    transformOrigin: 'top center',
  },
  'swing-top': {
    rotateX: -15,
    transformOrigin: 'center center',
    perspective: 1000,
  },
  'swing-bottom': {
    rotateX: 15,
    transformOrigin: 'center center',
    perspective: 1000,
  },

  // ============================================================================
  // Wobble Effects (4 presets)
  // ============================================================================
  
  'wobble-horizontal': {
    translateX: 25,
    rotateZ: 5,
  },
  'wobble-vertical': {
    translateY: 25,
    rotateZ: 5,
  },
  'wobble-rotate': {
    rotateZ: 20,
    scaleX: 1.05,
    scaleY: 1.05,
  },
  'wobble-scale': {
    scaleX: 1.15,
    scaleY: 0.85,
    rotateZ: 5,
  },

  // ============================================================================
  // 3D Flips (8 presets)
  // ============================================================================
  
  'flip-horizontal': {
    rotateY: 180,
    perspective: 1000,
  },
  'flip-vertical': {
    rotateX: 180,
    perspective: 1000,
  },
  'flip-diagonal': {
    rotateX: 180,
    rotateY: 180,
    perspective: 1000,
  },
  'flip-in-x': {
    rotateX: 90,
    perspective: 1000,
    scaleY: 0.5,
  },
  'flip-in-y': {
    rotateY: 90,
    perspective: 1000,
    scaleX: 0.5,
  },
  'flip-out-x': {
    rotateX: -90,
    perspective: 1000,
    scaleY: 0.5,
  },
  'flip-out-y': {
    rotateY: -90,
    perspective: 1000,
    scaleX: 0.5,
  },
  'flip-3d': {
    rotateX: 45,
    rotateY: 45,
    rotateZ: 45,
    perspective: 1200,
  },

  // ============================================================================
  // Spins (6 presets)
  // ============================================================================
  
  'spin-clockwise': {
    rotateZ: 360,
  },
  'spin-counter': {
    rotateZ: -360,
  },
  'spin-fast': {
    rotateZ: 720,
  },
  'spin-slow': {
    rotateZ: 180,
  },
  'spin-3d-x': {
    rotateX: 360,
    perspective: 1000,
  },
  'spin-3d-y': {
    rotateY: 360,
    perspective: 1000,
  },

  // ============================================================================
  // Complex 3D (8 presets)
  // ============================================================================
  
  'cube-rotate': {
    rotateX: 45,
    rotateY: 45,
    rotateZ: 0,
    perspective: 1000,
    scaleX: 0.9,
    scaleY: 0.9,
    scaleZ: 0.9,
  },
  'card-flip': {
    rotateY: 180,
    perspective: 1000,
    transformOrigin: 'center',
  },
  'door-swing': {
    rotateY: 90,
    perspective: 1200,
    transformOrigin: 'left',
  },
  'fold': {
    rotateX: 90,
    scaleY: 0.5,
    perspective: 1000,
    transformOrigin: 'top',
  },
  'unfold': {
    rotateX: -90,
    scaleY: 0.5,
    perspective: 1000,
    transformOrigin: 'bottom',
  },
  'twist': {
    rotateZ: 180,
    scaleX: 0.8,
    scaleY: 0.8,
  },
  'spiral': {
    rotateZ: 360,
    scaleX: 0.5,
    scaleY: 0.5,
    translateZ: -100,
    perspective: 1000,
  },
  'helix': {
    rotateX: 180,
    rotateY: 360,
    translateZ: 50,
    perspective: 1500,
  },

  // ============================================================================
  // Combined Effects (6 presets)
  // ============================================================================
  
  'zoom-rotate': {
    scaleX: 1.5,
    scaleY: 1.5,
    rotateZ: 45,
  },
  'slide-fade': {
    translateX: 100,
    scaleX: 0.8,
    scaleY: 0.8,
  },
  'flip-scale': {
    rotateY: 180,
    scaleX: 1.2,
    scaleY: 1.2,
    perspective: 1000,
  },
  'swing-scale': {
    rotateZ: 15,
    scaleX: 1.1,
    scaleY: 1.1,
    transformOrigin: 'top center',
  },
  'bounce-rotate-combined': {
    translateY: -30,
    rotateZ: 20,
    scaleX: 1.1,
    scaleY: 1.1,
  },
  'elastic-slide': {
    translateX: 50,
    scaleX: 1.2,
    scaleY: 0.8,
    rotateZ: 10,
  },
};
