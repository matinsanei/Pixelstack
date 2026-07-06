/**
 * Color Node Templates
 * Color manipulation and conversion nodes
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { NodeTemplate } from '../../core/types';

// ============================================================================
// RGB to HSV Conversion Node
// ============================================================================

export const RGBtoHSVNode: NodeTemplate = {
  type: 'color-rgb-to-hsv',
  name: 'RGB to HSV',
  category: 'color',
  description: 'Convert RGB color to HSV color space',
  icon: '🎨',
  color: '#ec4899', // pink-500
  
  inputs: [
    { name: 'rgb', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'hsv', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {},
  
  generateGLSL: (node, inputs) => {
    const rgbInput = inputs.rgb || 'vec3(1.0, 0.0, 0.0)';
    
    return `
      // RGB to HSV Conversion
      vec3 ${node.id}_rgb = ${rgbInput};
      vec4 ${node.id}_K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
      vec4 ${node.id}_p = mix(vec4(${node.id}_rgb.bg, ${node.id}_K.wz), vec4(${node.id}_rgb.gb, ${node.id}_K.xy), step(${node.id}_rgb.b, ${node.id}_rgb.g));
      vec4 ${node.id}_q = mix(vec4(${node.id}_p.xyw, ${node.id}_rgb.r), vec4(${node.id}_rgb.r, ${node.id}_p.yzx), step(${node.id}_p.x, ${node.id}_rgb.r));
      float ${node.id}_d = ${node.id}_q.x - min(${node.id}_q.w, ${node.id}_q.y);
      float ${node.id}_e = 1.0e-10;
      vec3 ${node.id}_hsv = vec3(abs(${node.id}_q.z + (${node.id}_q.w - ${node.id}_q.y) / (6.0 * ${node.id}_d + ${node.id}_e)), ${node.id}_d / (${node.id}_q.x + ${node.id}_e), ${node.id}_q.x);
    `;
  },
};

// ============================================================================
// HSV to RGB Conversion Node
// ============================================================================

export const HSVtoRGBNode: NodeTemplate = {
  type: 'color-hsv-to-rgb',
  name: 'HSV to RGB',
  category: 'color',
  description: 'Convert HSV color to RGB color space',
  icon: '🌈',
  color: '#ec4899',
  
  inputs: [
    { name: 'hsv', type: 'vec3', value: { x: 0, y: 1, z: 1 } },
  ],
  outputs: [
    { name: 'rgb', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {},
  
  generateGLSL: (node, inputs) => {
    const hsvInput = inputs.hsv || 'vec3(0.0, 1.0, 1.0)';
    
    return `
      // HSV to RGB Conversion
      vec3 ${node.id}_hsv = ${hsvInput};
      vec4 ${node.id}_K = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
      vec3 ${node.id}_p = abs(fract(${node.id}_hsv.xxx + ${node.id}_K.xyz) * 6.0 - ${node.id}_K.www);
      vec3 ${node.id}_rgb = ${node.id}_hsv.z * mix(${node.id}_K.xxx, clamp(${node.id}_p - ${node.id}_K.xxx, 0.0, 1.0), ${node.id}_hsv.y);
    `;
  },
};

// ============================================================================
// Hue Shift Node
// ============================================================================

export const HueShiftNode: NodeTemplate = {
  type: 'color-hue-shift',
  name: 'Hue Shift',
  category: 'color',
  description: 'Shift hue by angle (0-360 degrees)',
  icon: '🔄',
  color: '#ec4899',
  
  inputs: [
    { name: 'color', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'color', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {
    hueShift: 0.0, // 0-360 degrees
  },
  
  generateGLSL: (node, inputs) => {
    const { hueShift } = node.properties;
    const colorInput = inputs.color || 'vec3(1.0, 0.0, 0.0)';
    
    return `
      // Hue Shift
      vec3 ${node.id}_input = ${colorInput};
      
      // RGB to HSV
      vec4 ${node.id}_K1 = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
      vec4 ${node.id}_p = mix(vec4(${node.id}_input.bg, ${node.id}_K1.wz), vec4(${node.id}_input.gb, ${node.id}_K1.xy), step(${node.id}_input.b, ${node.id}_input.g));
      vec4 ${node.id}_q = mix(vec4(${node.id}_p.xyw, ${node.id}_input.r), vec4(${node.id}_input.r, ${node.id}_p.yzx), step(${node.id}_p.x, ${node.id}_input.r));
      float ${node.id}_d = ${node.id}_q.x - min(${node.id}_q.w, ${node.id}_q.y);
      float ${node.id}_e = 1.0e-10;
      vec3 ${node.id}_hsv = vec3(abs(${node.id}_q.z + (${node.id}_q.w - ${node.id}_q.y) / (6.0 * ${node.id}_d + ${node.id}_e)), ${node.id}_d / (${node.id}_q.x + ${node.id}_e), ${node.id}_q.x);
      
      // Shift hue
      ${node.id}_hsv.x = fract(${node.id}_hsv.x + ${hueShift} / 360.0);
      
      // HSV to RGB
      vec4 ${node.id}_K2 = vec4(1.0, 2.0 / 3.0, 1.0 / 3.0, 3.0);
      vec3 ${node.id}_p2 = abs(fract(${node.id}_hsv.xxx + ${node.id}_K2.xyz) * 6.0 - ${node.id}_K2.www);
      vec3 ${node.id}_color = ${node.id}_hsv.z * mix(${node.id}_K2.xxx, clamp(${node.id}_p2 - ${node.id}_K2.xxx, 0.0, 1.0), ${node.id}_hsv.y);
    `;
  },
};

// ============================================================================
// Saturation Node
// ============================================================================

export const SaturationNode: NodeTemplate = {
  type: 'color-saturation',
  name: 'Saturation',
  category: 'color',
  description: 'Adjust color saturation (0 = grayscale, 1 = normal, 2 = boosted)',
  icon: '💫',
  color: '#ec4899',
  
  inputs: [
    { name: 'color', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'color', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {
    saturation: 1.0, // 0.0 to 2.0
  },
  
  generateGLSL: (node, inputs) => {
    const { saturation } = node.properties;
    const colorInput = inputs.color || 'vec3(1.0, 0.0, 0.0)';
    
    return `
      // Saturation Adjustment
      vec3 ${node.id}_input = ${colorInput};
      float ${node.id}_gray = dot(${node.id}_input, vec3(0.299, 0.587, 0.114));
      vec3 ${node.id}_color = mix(vec3(${node.id}_gray), ${node.id}_input, ${saturation});
    `;
  },
};

// ============================================================================
// Brightness Node
// ============================================================================

export const BrightnessNode: NodeTemplate = {
  type: 'color-brightness',
  name: 'Brightness',
  category: 'color',
  description: 'Adjust color brightness',
  icon: '☀️',
  color: '#ec4899',
  
  inputs: [
    { name: 'color', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'color', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {
    brightness: 0.0, // -1.0 to 1.0
  },
  
  generateGLSL: (node, inputs) => {
    const { brightness } = node.properties;
    const colorInput = inputs.color || 'vec3(1.0, 0.0, 0.0)';
    
    return `
      // Brightness Adjustment
      vec3 ${node.id}_color = ${colorInput} + vec3(${brightness});
    `;
  },
};

// ============================================================================
// Contrast Node
// ============================================================================

export const ContrastNode: NodeTemplate = {
  type: 'color-contrast',
  name: 'Contrast',
  category: 'color',
  description: 'Adjust color contrast',
  icon: '◐',
  color: '#ec4899',
  
  inputs: [
    { name: 'color', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'color', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {
    contrast: 1.0, // 0.0 to 2.0
  },
  
  generateGLSL: (node, inputs) => {
    const { contrast } = node.properties;
    const colorInput = inputs.color || 'vec3(1.0, 0.0, 0.0)';
    
    return `
      // Contrast Adjustment
      vec3 ${node.id}_color = (${colorInput} - 0.5) * ${contrast} + 0.5;
    `;
  },
};

// ============================================================================
// Color Mix Node (with blend modes)
// ============================================================================

export const ColorMixNode: NodeTemplate = {
  type: 'color-mix',
  name: 'Color Mix',
  category: 'color',
  description: 'Mix two colors with various blend modes',
  icon: '🎭',
  color: '#ec4899',
  
  inputs: [
    { name: 'color1', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
    { name: 'color2', type: 'vec3', value: { x: 0, y: 0, z: 1 } },
    { name: 'factor', type: 'float', value: 0.5 },
  ],
  outputs: [
    { name: 'color', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {
    blendMode: 'mix', // 'mix', 'multiply', 'screen', 'overlay', 'add'
  },
  
  generateGLSL: (node, inputs) => {
    const { blendMode } = node.properties;
    const color1Input = inputs.color1 || 'vec3(1.0, 0.0, 0.0)';
    const color2Input = inputs.color2 || 'vec3(0.0, 0.0, 1.0)';
    const factorInput = inputs.factor || '0.5';
    
    let blendCode = '';
    
    switch (blendMode) {
      case 'multiply':
        blendCode = `${color1Input} * ${color2Input}`;
        break;
      case 'screen':
        blendCode = `1.0 - (1.0 - ${color1Input}) * (1.0 - ${color2Input})`;
        break;
      case 'overlay':
        blendCode = `mix(2.0 * ${color1Input} * ${color2Input}, 1.0 - 2.0 * (1.0 - ${color1Input}) * (1.0 - ${color2Input}), step(0.5, ${color1Input}))`;
        break;
      case 'add':
        blendCode = `${color1Input} + ${color2Input}`;
        break;
      default: // 'mix'
        blendCode = `mix(${color1Input}, ${color2Input}, ${factorInput})`;
    }
    
    return `
      // Color Mix (${blendMode})
      vec3 ${node.id}_color = ${blendCode};
    `;
  },
};

// ============================================================================
// Invert Color Node
// ============================================================================

export const InvertColorNode: NodeTemplate = {
  type: 'color-invert',
  name: 'Invert',
  category: 'color',
  description: 'Invert color (negative)',
  icon: '⚫⚪',
  color: '#ec4899',
  
  inputs: [
    { name: 'color', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'color', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  
  defaultProperties: {
    amount: 1.0, // 0.0 to 1.0
  },
  
  generateGLSL: (node, inputs) => {
    const { amount } = node.properties;
    const colorInput = inputs.color || 'vec3(1.0, 0.0, 0.0)';
    
    return `
      // Invert Color
      vec3 ${node.id}_inverted = 1.0 - ${colorInput};
      vec3 ${node.id}_color = mix(${colorInput}, ${node.id}_inverted, ${amount});
    `;
  },
};

// ============================================================================
// Export all color nodes
// ============================================================================

export const ColorNodes: NodeTemplate[] = [
  RGBtoHSVNode,
  HSVtoRGBNode,
  HueShiftNode,
  SaturationNode,
  BrightnessNode,
  ContrastNode,
  ColorMixNode,
  InvertColorNode,
];
