/**
 * Shader Engine Tests
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { useShaderEngine } from './engine';
import { NodeTemplate } from './types';

// Mock node template
const mockNodeTemplate: NodeTemplate = {
  type: 'test-node',
  name: 'Test Node',
  category: 'math',
  description: 'Test',
  inputs: [],
  outputs: [],
  generateGLSL: () => '',
};

describe('Shader Engine', () => {
  beforeEach(() => {
    // useShaderEngine.getState().cleanup();
    useShaderEngine.getState().registerNodeTemplate(mockNodeTemplate);
  });

  it('should create and manage graphs', () => {
    const { createGraph, getGraph, deleteGraph } = useShaderEngine.getState();
    
    const id = createGraph('Test Graph');
    const graph = getGraph(id);
    
    expect(graph).toBeDefined();
    expect(graph?.name).toBe('Test Graph');
    
    deleteGraph(id);
    expect(getGraph(id)).toBeUndefined();
  });

  it('should add and remove nodes', () => {
    const { createGraph, addNode, removeNode, getGraph } = useShaderEngine.getState();
    
    const graphId = createGraph('Test Graph');
    const nodeId = addNode(graphId, 'test-node', { x: 0, y: 0 });
    
    let graph = getGraph(graphId);
    expect(graph?.nodes).toHaveLength(1);
    expect(graph?.nodes[0].id).toBe(nodeId);
    
    removeNode(graphId, nodeId);
    
    graph = getGraph(graphId);
    expect(graph?.nodes).toHaveLength(0);
  });

  it('should manage connections', () => {
    const { createGraph, addNode, addConnection, removeConnection, getGraph } = useShaderEngine.getState();
    
    const graphId = createGraph('Test Graph');
    const n1 = addNode(graphId, 'test-node', { x: 0, y: 0 });
    const n2 = addNode(graphId, 'test-node', { x: 100, y: 0 });
    
    const connId = addConnection(
      graphId,
      { nodeId: n1, socketId: 'out' },
      { nodeId: n2, socketId: 'in' }
    );
    
    let graph = getGraph(graphId);
    expect(graph?.connections).toHaveLength(1);
    
    removeConnection(graphId, connId);
    
    graph = getGraph(graphId);
    expect(graph?.connections).toHaveLength(0);
  });
});
