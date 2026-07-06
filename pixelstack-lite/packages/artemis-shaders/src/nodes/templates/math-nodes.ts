/**
 * Math Node Templates
 * Mathematical operations for shader nodes
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { NodeTemplate } from '../../core/types';

// ============================================================================
// Add Node
// ============================================================================

export const AddNode: NodeTemplate = {
  type: 'math-add',
  name: 'Add',
  category: 'math',
  description: 'Add two values (a + b)',
  icon: '➕',
  color: '#8b5cf6', // violet-500
  
  inputs: [
    { name: 'a', type: 'float', value: 0.0 },
    { name: 'b', type: 'float', value: 0.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '0.0';
    const b = inputs.b || '0.0';
    return `float ${node.id}_result = ${a} + ${b};`;
  },
};

// ============================================================================
// Multiply Node
// ============================================================================

export const MultiplyNode: NodeTemplate = {
  type: 'math-multiply',
  name: 'Multiply',
  category: 'math',
  description: 'Multiply two values (a * b)',
  icon: '✖️',
  color: '#8b5cf6', // violet-500
  
  inputs: [
    { name: 'a', type: 'float', value: 1.0 },
    { name: 'b', type: 'float', value: 1.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '1.0';
    const b = inputs.b || '1.0';
    return `float ${node.id}_result = ${a} * ${b};`;
  },
};

// ============================================================================
// Mix Node (Linear interpolation)
// ============================================================================

export const MixNode: NodeTemplate = {
  type: 'math-mix',
  name: 'Mix',
  category: 'math',
  description: 'Linear interpolation between a and b',
  icon: '🔀',
  color: '#8b5cf6', // violet-500
  
  inputs: [
    { name: 'a', type: 'float', value: 0.0 },
    { name: 'b', type: 'float', value: 1.0 },
    { name: 't', type: 'float', value: 0.5 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '0.0';
    const b = inputs.b || '1.0';
    const t = inputs.t || '0.5';
    return `float ${node.id}_result = mix(${a}, ${b}, ${t});`;
  },
};

// ============================================================================
// Export all math nodes
// ============================================================================

// ============================================================================
// Subtract Node
// ============================================================================

export const SubtractNode: NodeTemplate = {
  type: 'math-subtract',
  name: 'Subtract',
  category: 'math',
  description: 'Subtract b from a (a - b)',
  icon: '➖',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'a', type: 'float', value: 1.0 },
    { name: 'b', type: 'float', value: 0.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '1.0';
    const b = inputs.b || '0.0';
    return `float ${node.id}_result = ${a} - ${b};`;
  },
};

// ============================================================================
// Divide Node
// ============================================================================

export const DivideNode: NodeTemplate = {
  type: 'math-divide',
  name: 'Divide',
  category: 'math',
  description: 'Divide a by b (a / b)',
  icon: '➗',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'a', type: 'float', value: 1.0 },
    { name: 'b', type: 'float', value: 1.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '1.0';
    const b = inputs.b || '1.0';
    return `float ${node.id}_result = ${a} / max(${b}, 0.0001);`; // Prevent division by zero
  },
};

// ============================================================================
// Power Node
// ============================================================================

export const PowerNode: NodeTemplate = {
  type: 'math-power',
  name: 'Power',
  category: 'math',
  description: 'Raise a to the power of b (a^b)',
  icon: '🔺',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'base', type: 'float', value: 2.0 },
    { name: 'exponent', type: 'float', value: 2.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const base = inputs.base || '2.0';
    const exponent = inputs.exponent || '2.0';
    return `float ${node.id}_result = pow(${base}, ${exponent});`;
  },
};

// ============================================================================
// Square Root Node
// ============================================================================

export const SqrtNode: NodeTemplate = {
  type: 'math-sqrt',
  name: 'Square Root',
  category: 'math',
  description: 'Square root of value',
  icon: '√',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'value', type: 'float', value: 4.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const value = inputs.value || '4.0';
    return `float ${node.id}_result = sqrt(max(${value}, 0.0));`; // Prevent negative sqrt
  },
};

// ============================================================================
// Absolute Value Node
// ============================================================================

export const AbsNode: NodeTemplate = {
  type: 'math-abs',
  name: 'Absolute',
  category: 'math',
  description: 'Absolute value |x|',
  icon: '|x|',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'value', type: 'float', value: -1.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const value = inputs.value || '-1.0';
    return `float ${node.id}_result = abs(${value});`;
  },
};

// ============================================================================
// Clamp Node
// ============================================================================

export const ClampNode: NodeTemplate = {
  type: 'math-clamp',
  name: 'Clamp',
  category: 'math',
  description: 'Clamp value between min and max',
  icon: '⊟',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'value', type: 'float', value: 0.5 },
    { name: 'min', type: 'float', value: 0.0 },
    { name: 'max', type: 'float', value: 1.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const value = inputs.value || '0.5';
    const min = inputs.min || '0.0';
    const max = inputs.max || '1.0';
    return `float ${node.id}_result = clamp(${value}, ${min}, ${max});`;
  },
};

// ============================================================================
// Floor Node
// ============================================================================

export const FloorNode: NodeTemplate = {
  type: 'math-floor',
  name: 'Floor',
  category: 'math',
  description: 'Round down to nearest integer',
  icon: '⌊x⌋',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'value', type: 'float', value: 3.7 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const value = inputs.value || '3.7';
    return `float ${node.id}_result = floor(${value});`;
  },
};

// ============================================================================
// Ceil Node
// ============================================================================

export const CeilNode: NodeTemplate = {
  type: 'math-ceil',
  name: 'Ceiling',
  category: 'math',
  description: 'Round up to nearest integer',
  icon: '⌈x⌉',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'value', type: 'float', value: 3.2 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const value = inputs.value || '3.2';
    return `float ${node.id}_result = ceil(${value});`;
  },
};

// ============================================================================
// Fract Node
// ============================================================================

export const FractNode: NodeTemplate = {
  type: 'math-fract',
  name: 'Fraction',
  category: 'math',
  description: 'Get fractional part of value',
  icon: '{ }',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'value', type: 'float', value: 3.7 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const value = inputs.value || '3.7';
    return `float ${node.id}_result = fract(${value});`;
  },
};

// ============================================================================
// Modulo Node
// ============================================================================

export const ModNode: NodeTemplate = {
  type: 'math-mod',
  name: 'Modulo',
  category: 'math',
  description: 'Modulo operation (a % b)',
  icon: '%',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'a', type: 'float', value: 5.0 },
    { name: 'b', type: 'float', value: 2.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '5.0';
    const b = inputs.b || '2.0';
    return `float ${node.id}_result = mod(${a}, ${b});`;
  },
};

// ============================================================================
// Min Node
// ============================================================================

export const MinNode: NodeTemplate = {
  type: 'math-min',
  name: 'Minimum',
  category: 'math',
  description: 'Return minimum of two values',
  icon: '⊓',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'a', type: 'float', value: 0.0 },
    { name: 'b', type: 'float', value: 1.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '0.0';
    const b = inputs.b || '1.0';
    return `float ${node.id}_result = min(${a}, ${b});`;
  },
};

// ============================================================================
// Max Node
// ============================================================================

export const MaxNode: NodeTemplate = {
  type: 'math-max',
  name: 'Maximum',
  category: 'math',
  description: 'Return maximum of two values',
  icon: '⊔',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'a', type: 'float', value: 0.0 },
    { name: 'b', type: 'float', value: 1.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const a = inputs.a || '0.0';
    const b = inputs.b || '1.0';
    return `float ${node.id}_result = max(${a}, ${b});`;
  },
};

// ============================================================================
// Step Node
// ============================================================================

export const StepNode: NodeTemplate = {
  type: 'math-step',
  name: 'Step',
  category: 'math',
  description: 'Step function (0 if x < edge, 1 if x >= edge)',
  icon: '⎿',
  color: '#8b5cf6',
  
  inputs: [
    { name: 'edge', type: 'float', value: 0.5 },
    { name: 'x', type: 'float', value: 0.0 },
  ],
  outputs: [
    { name: 'result', type: 'float' },
  ],
  
  generateGLSL: (node, inputs) => {
    const edge = inputs.edge || '0.5';
    const x = inputs.x || '0.0';
    return `float ${node.id}_result = step(${edge}, ${x});`;
  },
};

// ============================================================================
// Export all math nodes
// ============================================================================

export const MathNodes: NodeTemplate[] = [
  AddNode,
  SubtractNode,
  MultiplyNode,
  DivideNode,
  MixNode,
  PowerNode,
  SqrtNode,
  AbsNode,
  ClampNode,
  FloorNode,
  CeilNode,
  FractNode,
  ModNode,
  MinNode,
  MaxNode,
  StepNode,
];

