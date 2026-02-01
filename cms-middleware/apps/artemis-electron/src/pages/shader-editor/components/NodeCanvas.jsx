/**
 * Node Canvas - React Flow Integration
 * Main canvas for visual shader graph editing
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  MarkerType,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { getShaderCompiler } from '@artemis/shaders';

// Import custom node components
import { UVNode, TimeNode, MouseNode, ColorNode, TextureNode } from './nodes/InputNodes';
import { AddNode, SubtractNode, MultiplyNode, DivideNode, SinNode, CosNode } from './nodes/MathNodes';
import { OutputNode } from './nodes/OutputNode';

// Custom node types
const nodeTypes = {
  // Input nodes
  uv: UVNode,
  time: TimeNode,
  mouse: MouseNode,
  color: ColorNode,
  texture: TextureNode,
  // Math nodes
  add: AddNode,
  subtract: SubtractNode,
  multiply: MultiplyNode,
  divide: DivideNode,
  sin: SinNode,
  cos: CosNode,
  // Output node
  output: OutputNode,
};

const defaultEdgeOptions = {
  animated: true,
  style: { stroke: '#a78bfa', strokeWidth: 2 },
  markerEnd: {
    type: MarkerType.ArrowClosed,
    color: '#a78bfa',
  },
};

const NodeCanvas = React.forwardRef(({ showGrid, onNodeSelect, onCodeGenerate }, ref) => {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [compiler] = useState(() => getShaderCompiler());

  // Expose methods to parent
  React.useImperativeHandle(ref, () => ({
    loadPreset: (preset) => {
      setNodes(preset.nodes);
      setEdges(preset.edges);
    },
    updateNodeProperties: (nodeId, properties) => {
      setNodes((nds) =>
        nds.map((node) =>
          node.id === nodeId
            ? {
                ...node,
                data: {
                  ...node.data,
                  properties: {
                    ...node.data.properties,
                    ...properties,
                  },
                },
              }
            : node
        )
      );
    },
  }));

  const onConnect = useCallback(
    (params) => {
      setEdges((eds) => addEdge({
        ...params,
        ...defaultEdgeOptions,
      }, eds));
    },
    [setEdges]
  );

  const onNodeClick = useCallback(
    (event, node) => {
      onNodeSelect?.(node);
    },
    [onNodeSelect]
  );

  // Compile shader graph whenever nodes/edges change
  useEffect(() => {
    if (nodes.length === 0) {
      onCodeGenerate?.('// Add nodes to canvas to generate shader code\n// Try dragging UV → Output for a simple example');
      return;
    }

    try {
      // Convert React Flow graph to ShaderGraph format
      const shaderGraph = {
        id: 'shader-1',
        name: 'Custom Shader',
        nodes: nodes.map(node => ({
          id: node.id,
          type: node.type,
          name: node.data.label || node.type,
          category: node.data.category || 'math',
          position: node.position,
          inputs: node.data.inputs || [],
          outputs: node.data.outputs || [],
          properties: node.data.properties || {},
        })),
        connections: edges.map(edge => ({
          id: edge.id,
          from: {
            nodeId: edge.source,
            socketId: edge.sourceHandle || 'output',
          },
          to: {
            nodeId: edge.target,
            socketId: edge.targetHandle || 'input',
          },
        })),
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      // Compile to GLSL
      const result = compiler.compile(shaderGraph);
      
      if (result.success) {
        const fullShader = `// Vertex Shader\n${result.vertexShader}\n\n// Fragment Shader\n${result.fragmentShader}`;
        onCodeGenerate?.(fullShader);
      } else {
        const errorMsg = '// Shader compilation in progress...\n// ' + 
          (result.errors?.map(e => e.message).join('\n// ') || 'Building shader graph...');
        onCodeGenerate?.(errorMsg);
      }
    } catch (error) {
      onCodeGenerate?.('// Building shader graph...\n// Add more nodes and connections');
    }
  }, [nodes, edges, compiler, onCodeGenerate]);

  // Handle drag and drop from node library
  const onDragOver = useCallback((event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event.preventDefault();

      const type = event.dataTransfer.getData('application/reactflow');
      if (!type) return;

      const position = {
        x: event.clientX - event.currentTarget.getBoundingClientRect().left,
        y: event.clientY - event.currentTarget.getBoundingClientRect().top,
      };

      const newNode = {
        id: `${type}-${Date.now()}`,
        type,
        position,
        data: {
          label: type.charAt(0).toUpperCase() + type.slice(1),
          category: 'input',
          inputs: [],
          outputs: [],
        },
      };

      setNodes((nds) => nds.concat(newNode));
    },
    [setNodes]
  );

  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onDragOver={onDragOver}
        onDrop={onDrop}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        fitView
        className="bg-slate-900"
        proOptions={{ hideAttribution: true }}
      >
        {showGrid && (
          <Background
            color="#475569"
            gap={16}
            size={1}
            variant="dots"
          />
        )}
        <Controls
          className="bg-slate-800 border border-slate-700 rounded-lg"
          showInteractive={false}
        />
        <MiniMap
          className="bg-slate-800 border border-slate-700 rounded-lg"
          nodeColor="#8b5cf6"
          maskColor="rgba(0, 0, 0, 0.6)"
        />
      </ReactFlow>
    </div>
  );
});

NodeCanvas.displayName = 'NodeCanvas';

export default NodeCanvas;
