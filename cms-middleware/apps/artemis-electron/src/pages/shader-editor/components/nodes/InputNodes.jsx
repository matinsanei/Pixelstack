/**
 * Input Nodes - UV, Time, Mouse, Color, Texture
 */

import React from 'react';
import BaseShaderNode from './BaseShaderNode';

// UV Node
export function UVNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'UV',
        category: 'input',
        inputs: [],
        outputs: [{ name: 'uv', type: 'vec2' }],
      }}
      type="uv"
    />
  );
}

// Time Node
export function TimeNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Time',
        category: 'input',
        inputs: [],
        outputs: [{ name: 'time', type: 'float' }],
      }}
      type="time"
    />
  );
}

// Mouse Node
export function MouseNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Mouse',
        category: 'input',
        inputs: [],
        outputs: [{ name: 'mouse', type: 'vec2' }],
      }}
      type="mouse"
    />
  );
}

// Color Node
export function ColorNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Color',
        category: 'input',
        inputs: [],
        outputs: [{ name: 'color', type: 'vec4' }],
      }}
      type="color"
    />
  );
}

// Texture Node
export function TextureNode({ data }) {
  return (
    <BaseShaderNode
      data={{
        ...data,
        label: data.label || 'Texture',
        category: 'input',
        inputs: [{ name: 'uv', type: 'vec2' }],
        outputs: [{ name: 'color', type: 'vec4' }],
      }}
      type="texture"
    />
  );
}
