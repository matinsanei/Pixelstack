import React, { useCallback, useRef, useState, useEffect } from 'react';
import ReactFlow, {
  MiniMap,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  ConnectionLineType,
  Panel,
} from 'reactflow';
import 'reactflow/dist/style.css';
import Icon from '../../../components/AppIcon';
import Button from '../../../components/ui/Button';
import CustomNode from './CustomNode';

const nodeTypes = {
  custom: CustomNode,
};

const NodeCanvas = ({ onNodeSelect, selectedNode, className = "" }) => {
  const reactFlowWrapper = useRef(null);
  const [reactFlowInstance, setReactFlowInstance] = useState(null);
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [isValidConnection, setIsValidConnection] = useState(true);

  // Initial nodes for demonstration
  const initialNodes = [
    {
      id: '1',
      type: 'custom',
      position: { x: 250, y: 100 },
      data: {
        label: 'API GET Request',
        type: 'api-get',
        icon: 'Download',
        color: 'bg-blue-500',
        inputs: [{ id: 'url', label: 'URL', type: 'string' }],
        outputs: [{ id: 'data', label: 'Response Data', type: 'object' }],
        config: { url: 'https://api.example.com/data', method: 'GET' }
      }
    },
    {
      id: '2',
      type: 'custom',
      position: { x: 250, y: 300 },
      data: {
        label: 'Data Filter',
        type: 'filter',
        icon: 'Filter',
        color: 'bg-green-500',
        inputs: [
          { id: 'data', label: 'Input Data', type: 'array' },
          { id: 'condition', label: 'Filter Condition', type: 'function' }
        ],
        outputs: [{ id: 'filtered', label: 'Filtered Data', type: 'array' }],
        config: { condition: 'item => item.active === true' }
      }
    },
    {
      id: '3',
      type: 'custom',
      position: { x: 550, y: 200 },
      data: {
        label: 'Update UI Component',
        type: 'ui-update',
        icon: 'RefreshCw',
        color: 'bg-purple-500',
        inputs: [{ id: 'data', label: 'Display Data', type: 'any' }],
        outputs: [],
        config: { component: 'DataTable', property: 'data' }
      }
    }
  ];

  const initialEdges = [
    {
      id: 'e1-2',
      source: '1',
      target: '2',
      sourceHandle: 'data',
      targetHandle: 'data',
      type: 'smoothstep',
      animated: true,
      style: { stroke: '#3b82f6', strokeWidth: 2 }
    },
    {
      id: 'e2-3',
      source: '2',
      target: '3',
      sourceHandle: 'filtered',
      targetHandle: 'data',
      type: 'smoothstep',
      animated: true,
      style: { stroke: '#10b981', strokeWidth: 2 }
    }
  ];

  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, []);

  const onConnect = useCallback((params) => {
    const newEdge = {
      ...params,
      type: 'smoothstep',
      animated: true,
      style: { stroke: '#6366f1', strokeWidth: 2 }
    };
    setEdges((eds) => addEdge(newEdge, eds));
  }, [setEdges]);

  const onDragOver = useCallback((event) => {
    event?.preventDefault();
    event.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (event) => {
      event?.preventDefault();

      const reactFlowBounds = reactFlowWrapper?.current?.getBoundingClientRect();
      const nodeData = JSON.parse(event?.dataTransfer?.getData('application/reactflow'));

      if (typeof nodeData === 'undefined' || !nodeData) {
        return;
      }

      const position = reactFlowInstance?.project({
        x: event?.clientX - reactFlowBounds?.left,
        y: event?.clientY - reactFlowBounds?.top,
      });

      const newNode = {
        id: `node_${Date.now()}`,
        type: 'custom',
        position,
        data: {
          label: nodeData?.label,
          type: nodeData?.id,
          icon: nodeData?.icon,
          color: getNodeColor(nodeData?.id),
          inputs: getNodeInputs(nodeData?.id),
          outputs: getNodeOutputs(nodeData?.id),
          config: {}
        }
      };

      setNodes((nds) => nds?.concat(newNode));
    },
    [reactFlowInstance, setNodes]
  );

  const getNodeColor = (nodeType) => {
    const colorMap = {
      'api-get': 'bg-blue-500',
      'api-post': 'bg-blue-600',
      'database': 'bg-indigo-500',
      'condition': 'bg-green-500',
      'loop': 'bg-green-600',
      'filter': 'bg-green-400',
      'button-click': 'bg-purple-500',
      'form-submit': 'bg-purple-600',
      'javascript': 'bg-orange-500',
      'validation': 'bg-orange-600'
    };
    return colorMap?.[nodeType] || 'bg-gray-500';
  };

  const getNodeInputs = (nodeType) => {
    const inputMap = {
      'api-get': [{ id: 'url', label: 'URL', type: 'string' }],
      'api-post': [
        { id: 'url', label: 'URL', type: 'string' },
        { id: 'data', label: 'Data', type: 'object' }
      ],
      'condition': [
        { id: 'input', label: 'Input', type: 'any' },
        { id: 'condition', label: 'Condition', type: 'boolean' }
      ],
      'filter': [
        { id: 'data', label: 'Data Array', type: 'array' },
        { id: 'condition', label: 'Filter Function', type: 'function' }
      ]
    };
    return inputMap?.[nodeType] || [{ id: 'input', label: 'Input', type: 'any' }];
  };

  const getNodeOutputs = (nodeType) => {
    const outputMap = {
      'api-get': [{ id: 'data', label: 'Response', type: 'object' }],
      'api-post': [{ id: 'response', label: 'Response', type: 'object' }],
      'condition': [
        { id: 'true', label: 'True', type: 'any' },
        { id: 'false', label: 'False', type: 'any' }
      ],
      'filter': [{ id: 'filtered', label: 'Filtered Data', type: 'array' }]
    };
    return outputMap?.[nodeType] || [{ id: 'output', label: 'Output', type: 'any' }];
  };

  const onNodeClick = useCallback((event, node) => {
    if (onNodeSelect) {
      onNodeSelect(node);
    }
  }, [onNodeSelect]);

  const handleClearCanvas = () => {
    setNodes([]);
    setEdges([]);
  };

  const handleAutoLayout = () => {
    // Simple auto-layout algorithm
    const layoutedNodes = nodes?.map((node, index) => ({
      ...node,
      position: {
        x: (index % 3) * 300 + 100,
        y: Math.floor(index / 3) * 200 + 100
      }
    }));
    setNodes(layoutedNodes);
  };

  const handleZoomToFit = () => {
    if (reactFlowInstance) {
      reactFlowInstance?.fitView({ padding: 0.2 });
    }
  };

  return (
    <div className={`h-full bg-workspace-panel relative ${className}`} ref={reactFlowWrapper}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onInit={setReactFlowInstance}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onNodeClick={onNodeClick}
        nodeTypes={nodeTypes}
        connectionLineType={ConnectionLineType?.SmoothStep}
        fitView
        attributionPosition="bottom-left"
        className="bg-workspace-panel"
      >
        <Controls 
          className="bg-workspace-surface border border-workspace-border rounded-md shadow-md"
          showInteractive={false}
        />
        <MiniMap 
          className="bg-workspace-surface border border-workspace-border rounded-md"
          nodeColor={(node) => {
            const colorClass = node?.data?.color || 'bg-gray-500';
            const colorMap = {
              'bg-blue-500': '#3b82f6',
              'bg-green-500': '#10b981',
              'bg-purple-500': '#8b5cf6',
              'bg-orange-500': '#f59e0b',
              'bg-gray-500': '#6b7280'
            };
            return colorMap?.[colorClass] || '#6b7280';
          }}
          maskColor="rgba(0, 0, 0, 0.1)"
        />
        <Background 
          variant="dots" 
          gap={20} 
          size={1} 
          color="#e2e8f0"
        />
        
        {/* Canvas Controls Panel */}
        <Panel position="top-right" className="space-y-2">
          <div className="bg-workspace-surface border border-workspace-border rounded-md shadow-md p-2">
            <div className="flex flex-col space-y-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={handleZoomToFit}
                iconName="Maximize2"
                iconSize={14}
                className="w-full justify-start"
              >
                Fit View
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleAutoLayout}
                iconName="Grid3x3"
                iconSize={14}
                className="w-full justify-start"
              >
                Auto Layout
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClearCanvas}
                iconName="Trash2"
                iconSize={14}
                className="w-full justify-start text-destructive hover:text-destructive"
              >
                Clear All
              </Button>
            </div>
          </div>
        </Panel>

        {/* Canvas Info Panel */}
        <Panel position="top-left">
          <div className="bg-workspace-surface border border-workspace-border rounded-md shadow-md p-3">
            <div className="flex items-center space-x-2 text-sm text-muted-foreground">
              <Icon name="Info" size={14} />
              <span>Nodes: {nodes?.length}</span>
              <span>•</span>
              <span>Connections: {edges?.length}</span>
            </div>
          </div>
        </Panel>

        {/* Empty State */}
        {nodes?.length === 0 && (
          <Panel position="center">
            <div className="bg-workspace-surface border border-workspace-border rounded-lg shadow-md p-8 text-center max-w-md">
              <Icon name="GitBranch" size={48} className="mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold text-foreground mb-2">Start Building Logic</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Drag nodes from the palette to create your logic flow. Connect nodes to define data flow and interactions.
              </p>
              <div className="flex items-center justify-center space-x-2 text-xs text-muted-foreground">
                <Icon name="Mouse" size={14} />
                <span>Drag to add • Click to select • Scroll to zoom</span>
              </div>
            </div>
          </Panel>
        )}
      </ReactFlow>
    </div>
  );
};

export default NodeCanvas;