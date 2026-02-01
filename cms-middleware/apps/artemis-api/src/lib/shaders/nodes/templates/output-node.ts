/**
 * Output Node Template
 * Final output node for fragment color
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import type { NodeTemplate } from '../../core/types';

// ============================================================================
// Fragment Color Output Node
// ============================================================================

export const FragmentColorNode: NodeTemplate = {
  type: 'output-fragment-color',
  name: 'Fragment Color',
  category: 'output',
  description: 'Final fragment color output (gl_FragColor)',
  icon: '🎯',
  color: '#ef4444', // red-500
  
  inputs: [
    { name: 'color', type: 'vec4', value: { x: 1, y: 1, z: 1, w: 1 } },
  ],
  outputs: [],
  
  generateGLSL: (_node, inputs) => {
    const color = inputs.color || 'vec4(1.0)';
    return `gl_FragColor = ${color};`;
  },
};

export const OutputNodes: NodeTemplate[] = [
  FragmentColorNode,
];
