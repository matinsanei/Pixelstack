/**
 * Vector Node Templates
 * Vector operations for shader nodes
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { NodeTemplate } from '../../core/types';

// ============================================================================
// Combine RGB Node
// ============================================================================

export const CombineRGBNode: NodeTemplate = {
  type: 'vector-combine-rgb',
  name: 'Combine RGB',
  category: 'vector',
  description: 'Combine R, G, B into vec3',
  icon: '🔴🟢🔵',
  color: '#06b6d4', // cyan-500
  
  inputs: [
    { name: 'r', type: 'float', value: 0.0 },
    { name: 'g', type: 'float', value: 0.0 },
    { name: 'b', type: 'float', value: 0.0 },
  ],
  outputs: [
    { name: 'rgb', type: 'vec3' },
  ],
  
  generateGLSL: (node, inputs) => {
    const r = inputs.r || '0.0';
    const g = inputs.g || '0.0';
    const b = inputs.b || '0.0';
    return `vec3 ${node.id}_rgb = vec3(${r}, ${g}, ${b});`;
  },
};

// ============================================================================
// Split RGB Node
// ============================================================================

export const SplitRGBNode: NodeTemplate = {
  type: 'vector-split-rgb',
  name: 'Split RGB',
  category: 'vector',
  description: 'Extract R, G, B from vec3',
  icon: '🔴🟢🔵',
  color: '#06b6d4', // cyan-500
  
  inputs: [
    { name: 'rgb', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'r', type: 'float' },
    { name: 'g', type: 'float' },
    { name: 'b', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const rgb = inputs.rgb || 'vec3(0.0)';
    return `
float ${node.id}_r = ${rgb}.r;
float ${node.id}_g = ${rgb}.g;
float ${node.id}_b = ${rgb}.b;
    `.trim();
  },
};

// ============================================================================
// Dot Product Node
// ============================================================================

export const DotNode: NodeTemplate = {
  type: 'vector-dot',
  name: 'Dot Product',
  category: 'vector',
  description: 'Calculate dot product of two vectors',
  icon: '⊙',
  color: '#06b6d4',
  
  inputs: [
    { name: 'a', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
    { name: 'b', type: 'vec3', value: { x: 0, y: 1, z: 0 } },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || 'vec3(1.0, 0.0, 0.0)';
    const b = inputs.b || 'vec3(0.0, 1.0, 0.0)';
    return `float ${node.id}_result = dot(${a}, ${b});`;
  },
};

// ============================================================================
// Cross Product Node
// ============================================================================

export const CrossNode: NodeTemplate = {
  type: 'vector-cross',
  name: 'Cross Product',
  category: 'vector',
  description: 'Calculate cross product of two vectors',
  icon: '⊗',
  color: '#06b6d4',
  
  inputs: [
    { name: 'a', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
    { name: 'b', type: 'vec3', value: { x: 0, y: 1, z: 0 } },
  ],
  outputs: [
    { name: 'result', type: 'vec3' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || 'vec3(1.0, 0.0, 0.0)';
    const b = inputs.b || 'vec3(0.0, 1.0, 0.0)';
    return `vec3 ${node.id}_result = cross(${a}, ${b});`;
  },
};

// ============================================================================
// Normalize Node
// ============================================================================

export const NormalizeNode: NodeTemplate = {
  type: 'vector-normalize',
  name: 'Normalize',
  category: 'vector',
  description: 'Normalize vector to unit length',
  icon: '→',
  color: '#06b6d4',
  
  inputs: [
    { name: 'vector', type: 'vec3', value: { x: 1, y: 1, z: 1 } },
  ],
  outputs: [
    { name: 'result', type: 'vec3' },
  ],
  
  generateGLSL: (node, inputs) => {
    const vector = inputs.vector || 'vec3(1.0, 1.0, 1.0)';
    return `vec3 ${node.id}_result = normalize(${vector});`;
  },
};

// ============================================================================
// Length Node
// ============================================================================

export const LengthNode: NodeTemplate = {
  type: 'vector-length',
  name: 'Length',
  category: 'vector',
  description: 'Calculate vector length/magnitude',
  icon: '📏',
  color: '#06b6d4',
  
  inputs: [
    { name: 'vector', type: 'vec3', value: { x: 1, y: 0, z: 0 } },
  ],
  outputs: [
    { name: 'length', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const vector = inputs.vector || 'vec3(1.0, 0.0, 0.0)';
    return `float ${node.id}_length = length(${vector});`;
  },
};

// ============================================================================
// Distance Node
// ============================================================================

export const DistanceNode: NodeTemplate = {
  type: 'vector-distance',
  name: 'Distance',
  category: 'vector',
  description: 'Calculate distance between two points',
  icon: '↔️',
  color: '#06b6d4',
  
  inputs: [
    { name: 'a', type: 'vec3', value: { x: 0, y: 0, z: 0 } },
    { name: 'b', type: 'vec3', value: { x: 1, y: 1, z: 1 } },
  ],
  outputs: [
    { name: 'distance', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || 'vec3(0.0, 0.0, 0.0)';
    const b = inputs.b || 'vec3(1.0, 1.0, 1.0)';
    return `float ${node.id}_distance = distance(${a}, ${b});`;
  },
};

// ============================================================================
// Reflect Node
// ============================================================================

export const ReflectNode: NodeTemplate = {
  type: 'vector-reflect',
  name: 'Reflect',
  category: 'vector',
  description: 'Reflect vector around normal',
  icon: '🪞',
  color: '#06b6d4',
  
  inputs: [
    { name: 'incident', type: 'vec3', value: { x: 1, y: -1, z: 0 } },
    { name: 'normal', type: 'vec3', value: { x: 0, y: 1, z: 0 } },
  ],
  outputs: [
    { name: 'result', type: 'vec3' },
  ],
  
  generateGLSL: (node, inputs) => {
    const incident = inputs.incident || 'vec3(1.0, -1.0, 0.0)';
    const normal = inputs.normal || 'vec3(0.0, 1.0, 0.0)';
    return `vec3 ${node.id}_result = reflect(${incident}, ${normal});`;
  },
};

// ============================================================================
// Refract Node
// ============================================================================

export const RefractNode: NodeTemplate = {
  type: 'vector-refract',
  name: 'Refract',
  category: 'vector',
  description: 'Refract vector through surface',
  icon: '💎',
  color: '#06b6d4',
  
  inputs: [
    { name: 'incident', type: 'vec3', value: { x: 1, y: -1, z: 0 } },
    { name: 'normal', type: 'vec3', value: { x: 0, y: 1, z: 0 } },
    { name: 'eta', type: 'float', value: 0.67 }, // Glass IOR
  ],
  outputs: [
    { name: 'result', type: 'vec3' },
  ],
  
  generateGLSL: (node, inputs) => {
    const incident = inputs.incident || 'vec3(1.0, -1.0, 0.0)';
    const normal = inputs.normal || 'vec3(0.0, 1.0, 0.0)';
    const eta = inputs.eta || '0.67';
    return `vec3 ${node.id}_result = refract(${incident}, ${normal}, ${eta});`;
  },
};

// ============================================================================
// Combine Vec2 Node
// ============================================================================

export const CombineVec2Node: NodeTemplate = {
  type: 'vector-combine-vec2',
  name: 'Combine Vec2',
  category: 'vector',
  description: 'Combine two floats into vec2',
  icon: '🔢',
  color: '#06b6d4',
  
  inputs: [
    { name: 'x', type: 'float', value: 0.0 },
    { name: 'y', type: 'float', value: 0.0 },
  ],
  outputs: [
    { name: 'vec2', type: 'vec2' },
  ],
  
  generateGLSL: (node, inputs) => {
    const x = inputs.x || '0.0';
    const y = inputs.y || '0.0';
    return `vec2 ${node.id}_vec2 = vec2(${x}, ${y});`;
  },
};

// ============================================================================
// Export all vector nodes
// ============================================================================

export const VectorNodes: NodeTemplate[] = [
  CombineRGBNode,
  SplitRGBNode,
  DotNode,
  CrossNode,
  NormalizeNode,
  LengthNode,
  DistanceNode,
  ReflectNode,
  RefractNode,
  CombineVec2Node,
];

