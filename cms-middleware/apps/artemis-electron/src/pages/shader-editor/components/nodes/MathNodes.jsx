/**
 * Math Nodes - Add, Subtract, Multiply, Divide, Sin, Cos
 */

import React from 'react';
import BaseShaderNode from './BaseShaderNode';

// Add Node
export function AddNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Add',
        category: 'math',
        inputs: [
          { name: 'a', type: 'float' },
          { name: 'b', type: 'float' },
        ],
        outputs: [{ name: 'result', type: 'float' }],
      }}
      type="add"
    />
  );
}

// Subtract Node
export function SubtractNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Subtract',
        category: 'math',
        inputs: [
          { name: 'a', type: 'float' },
          { name: 'b', type: 'float' },
        ],
        outputs: [{ name: 'result', type: 'float' }],
      }}
      type="subtract"
    />
  );
}

// Multiply Node
export function MultiplyNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Multiply',
        category: 'math',
        inputs: [
          { name: 'a', type: 'float' },
          { name: 'b', type: 'float' },
        ],
        outputs: [{ name: 'result', type: 'float' }],
      }}
      type="multiply"
    />
  );
}

// Divide Node
export function DivideNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Divide',
        category: 'math',
        inputs: [
          { name: 'a', type: 'float' },
          { name: 'b', type: 'float' },
        ],
        outputs: [{ name: 'result', type: 'float' }],
      }}
      type="divide"
    />
  );
}

// Sin Node
export function SinNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Sin',
        category: 'math',
        inputs: [{ name: 'value', type: 'float' }],
        outputs: [{ name: 'result', type: 'float' }],
      }}
      type="sin"
    />
  );
}

// Cos Node
export function CosNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Cos',
        category: 'math',
        inputs: [{ name: 'value', type: 'float' }],
        outputs: [{ name: 'result', type: 'float' }],
      }}
      type="cos"
    />
  );
}
