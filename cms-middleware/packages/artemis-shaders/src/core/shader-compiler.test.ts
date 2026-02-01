/**
 * Shader Compiler Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { ShaderCompiler } from './shader-compiler';
import { ShaderGraph, NodeTemplate } from './types';

// Mock node template
const mockNodeTemplate: NodeTemplate = {
  type: 'test-node',
  name: 'Test Node',
  category: 'math',
  description: 'Test',
  inputs: [{ name: 'in', type: 'float' }],
  outputs: [{ name: 'out', type: 'float' }],
  generateGLSL: (node, inputs) => `float ${node.id}_out = ${inputs.in || '0.0'};`,
};

const outputNodeTemplate: NodeTemplate = {
  type: 'output-node',
  name: 'Output',
  category: 'output',
  description: 'Output',
  inputs: [{ name: 'color', type: 'vec4' }],
  outputs: [],
  generateGLSL: (_node, inputs) => `gl_FragColor = ${inputs.color || 'vec4(0.0)'};`,
};

describe('Shader Compiler', () => {
  let compiler: ShaderCompiler;

  beforeEach(() => {
    compiler = new ShaderCompiler();
    compiler.registerNodeTemplate(mockNodeTemplate);
    compiler.registerNodeTemplate(outputNodeTemplate);
  });

  it('should validate empty graph', () => {
    const graph: ShaderGraph = {
      id: 'test',
      name: 'Test',
      nodes: [],
      connections: [],
      createdAt: 0,
      updatedAt: 0,
    };

    const result = compiler.compile(graph);
    expect(result.success).toBe(false);
    expect(result.errors).toBeDefined();
    expect(result.errors![0].message).toContain('No output node');
  });

  it('should compile simple graph', () => {
    const graph: ShaderGraph = {
      id: 'test',
      name: 'Test',
      nodes: [
        {
          id: 'out',
          type: 'output-node',
          name: 'Output',
          category: 'output',
          position: { x: 0, y: 0 },
          inputs: [{ id: 'in1', name: 'color', type: 'vec4', value: { x: 0, y: 0, z: 0, w: 1 } }],
          outputs: [],
          properties: {},
        },
      ],
      connections: [],
      createdAt: 0,
      updatedAt: 0,
    };

    const result = compiler.compile(graph);
    if (!result.success) {
      console.error('Compilation errors:', result.errors);
    }
    expect(result.success).toBe(true);
    expect(result.fragmentShader).toContain('gl_FragColor');
    expect(result.vertexShader).toBeDefined();
  });

  it('should detect cycles', () => {
    const graph: ShaderGraph = {
      id: 'test',
      name: 'Test',
      nodes: [
        {
          id: 'n1',
          type: 'test-node',
          name: 'Node 1',
          category: 'math',
          position: { x: 0, y: 0 },
          inputs: [{ id: 'n1_in', name: 'in', type: 'float' }],
          outputs: [{ id: 'n1_out', name: 'out', type: 'float' }],
          properties: {},
        },
        {
          id: 'n2',
          type: 'test-node',
          name: 'Node 2',
          category: 'math',
          position: { x: 0, y: 0 },
          inputs: [{ id: 'n2_in', name: 'in', type: 'float' }],
          outputs: [{ id: 'n2_out', name: 'out', type: 'float' }],
          properties: {},
        },
        {
          id: 'out',
          type: 'output-node',
          name: 'Output',
          category: 'output',
          position: { x: 0, y: 0 },
          inputs: [{ id: 'out_in', name: 'color', type: 'vec4' }],
          outputs: [],
          properties: {},
        },
      ],
      connections: [
        // Cycle: n1 -> n2 -> n1
        { id: 'c1', from: { nodeId: 'n1', socketId: 'n1_out' }, to: { nodeId: 'n2', socketId: 'n2_in' } },
        { id: 'c2', from: { nodeId: 'n2', socketId: 'n2_out' }, to: { nodeId: 'n1', socketId: 'n1_in' } },
        // Connect to output so they are reachable
        { id: 'c3', from: { nodeId: 'n2', socketId: 'n2_out' }, to: { nodeId: 'out', socketId: 'out_in' } },
      ],
      createdAt: 0,
      updatedAt: 0,
    };

    const result = compiler.compile(graph);
    expect(result.success).toBe(false);
    expect(result.errors![0].message).toContain('Cyclic dependency');
  });
});
