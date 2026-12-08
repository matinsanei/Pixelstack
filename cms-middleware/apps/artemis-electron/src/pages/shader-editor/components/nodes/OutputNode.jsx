/**
 * Output Node - Fragment Color
 */

import React from 'react';
import BaseShaderNode from './BaseShaderNode';

export function OutputNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Output',
        category: 'output',
        inputs: [{ name: 'color', type: 'vec4' }],
        outputs: [],
      }}
      type="output"
    />
  );
}
