/**
 * Input Node Templates
 * Shader nodes for external inputs (textures, colors, values, time)
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { NodeTemplate } from '../../core/types';

// ============================================================================
// Texture Input Node
// ============================================================================

export const TextureInputNode: NodeTemplate = {
  type: 'input-texture',
  name: 'Texture Input',
  category: 'input',
  description: 'Sample from a texture',
  icon: '🖼️',
  color: '#3b82f6', // blue-500
  
  inputs: [],
  outputs: [
    { name: 'color', type: 'vec4', value: { x: 1, y: 1, z: 1, w: 1 } },
  ],
  
  defaultProperties: {
    textureUrl: '',
  },
  
  generateGLSL: (node, _inputs) => {
    const uniformName = `u_${node.id}_texture`;
    return `vec4 ${node.id}_color = texture2D(${uniformName}, vUv);`;
  },
};

// ============================================================================
// Color Input Node
// ============================================================================

export const ColorInputNode: NodeTemplate = {
  type: 'input-color',
  name: 'Color',
  category: 'input',
  description: 'RGBA color picker',
  icon: '🎨',
  color: '#ec4899', // pink-500
  
  inputs: [],
  outputs: [
    { name: 'color', type: 'vec4', value: { x: 1, y: 0, z: 0, w: 1 } },
  ],
  
  defaultProperties: {
    r: 1.0,
    g: 0.0,
    b: 0.0,
    a: 1.0,
  },
  
  generateGLSL: (node, _inputs) => {
    const { r, g, b, a } = node.properties;
    return `vec4 ${node.id}_color = vec4(${r}, ${g}, ${b}, ${a});`;
  },
};

// ============================================================================
// Float Input Node
// ============================================================================

export const FloatInputNode: NodeTemplate = {
  type: 'input-float',
  name: 'Float',
  category: 'input',
  description: 'Single float value',
  icon: '🔢',
  color: '#10b981', // green-500
  
  inputs: [],
  outputs: [
    { name: 'value', type: 'float', value: 0.0 },
  ],
  
  defaultProperties: {
    value: 0.0,
  },
  
  generateGLSL: (node, _inputs) => {
    const { value } = node.properties;
    return `float ${node.id}_value = ${value}.0;`;
  },
};

// ============================================================================
// Time Input Node
// ============================================================================

export const TimeInputNode: NodeTemplate = {
  type: 'input-time',
  name: 'Time',
  category: 'input',
  description: 'Animated time value (auto-increments)',
  icon: '⏱️',
  color: '#f59e0b', // amber-500
  
  inputs: [],
  outputs: [
    { name: 'time', type: 'float', value: 0.0 },
  ],
  
  defaultProperties: {
    speed: 1.0,
  },
  
  generateGLSL: (node, _inputs) => {
    const uniformName = `u_${node.id}_time`;
    const { speed } = node.properties;
    return `float ${node.id}_time = ${uniformName} * ${speed}.0;`;
  },
};

// ============================================================================
// Export all input nodes
// ============================================================================

export const InputNodes: NodeTemplate[] = [
  TextureInputNode,
  ColorInputNode,
  FloatInputNode,
  TimeInputNode,
];
