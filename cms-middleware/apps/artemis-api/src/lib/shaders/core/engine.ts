/**
 * Shader Engine
 * Zustand store for shader system state management
 * 
 * @author Matin Sanei
 * @version 1.0.0
 */

import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { enableMapSet } from 'immer';

enableMapSet();

import type {
  ShaderEngineState,
  ShaderGraph,
  ShaderNode,
  Connection,
  NodeTemplate,
  ShaderPreset,
  CompilationResult,
} from './types';
import { getShaderCompiler } from './shader-compiler';
import { getWebGLContextManager } from './webgl-context';

interface ShaderEngineActions {
  // Graph management
  createGraph: (name: string) => string;
  deleteGraph: (id: string) => void;
  setActiveGraph: (id: string) => void;
  getGraph: (id: string) => ShaderGraph | undefined;
  
  // Node management
  addNode: (graphId: string, nodeType: string, position: { x: number; y: number }) => string;
  removeNode: (graphId: string, nodeId: string) => void;
  updateNode: (graphId: string, nodeId: string, updates: Partial<ShaderNode>) => void;
  
  // Connection management
  addConnection: (graphId: string, from: { nodeId: string; socketId: string }, to: { nodeId: string; socketId: string }) => string;
  removeConnection: (graphId: string, connectionId: string) => void;
  
  // Node template management
  registerNodeTemplate: (template: NodeTemplate) => void;
  getNodeTemplate: (type: string) => NodeTemplate | undefined;
  
  // Shader preset management
  registerShaderPreset: (preset: ShaderPreset) => void;
  getShaderPreset: (id: string) => ShaderPreset | undefined;
  
  // Compilation
  compileGraph: (graphId: string) => CompilationResult;
  
  // Performance
  updatePerformance: (metrics: Partial<ShaderEngineState['performance']>) => void;
  
  // Cleanup
  cleanup: () => void;
}

export const useShaderEngine = create<ShaderEngineState & ShaderEngineActions>()(
  immer((set, get) => ({
    // Initial state
    graphs: new Map(),
    activeGraph: null as any,
    nodeTemplates: new Map(),
    shaderPresets: new Map(),
    webglContext: null as any,
    performance: {
      fps: 60,
      compileTime: 0,
      drawCalls: 0,
    },

    // Graph management
    createGraph: (name: string) => {
      const id = `graph_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const graph: ShaderGraph = {
        id,
        name,
        nodes: [],
        connections: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      set((state) => {
        state.graphs.set(id, graph);
        if (!state.activeGraph) {
          state.activeGraph = id;
        }
      });

      console.log(`✅ Shader graph created: ${name} (${id})`);
      return id;
    },

    deleteGraph: (id: string) => {
      set((state) => {
        state.graphs.delete(id);
        if (state.activeGraph === id) {
          const keys = Array.from(state.graphs.keys());
          state.activeGraph = keys.length > 0 ? keys[0] || null : null;
        }
      });
      console.log(`🗑️ Shader graph deleted: ${id}`);
    },

    setActiveGraph: (id: string) => {
      set((state) => {
        if (state.graphs.has(id)) {
          state.activeGraph = id;
        }
      });
    },

    getGraph: (id: string) => {
      return get().graphs.get(id);
    },

    // Node management
    addNode: (graphId: string, nodeType: string, position: { x: number; y: number }) => {
      const template = get().nodeTemplates.get(nodeType);
      if (!template) {
        console.error(`❌ Node template not found: ${nodeType}`);
        return '';
      }

      const nodeId = `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const node: ShaderNode = {
        id: nodeId,
        type: nodeType,
        name: template.name,
        category: template.category,
        position,
        inputs: template.inputs.map((input, i) => ({
          ...input,
          id: `${nodeId}_in_${i}`,
          connected: false,
        })),
        outputs: template.outputs.map((output, i) => ({
          ...output,
          id: `${nodeId}_out_${i}`,
          connected: false,
        })),
        properties: template.defaultProperties || {},
      };

      set((state) => {
        const graph = state.graphs.get(graphId);
        if (graph) {
          graph.nodes.push(node);
          graph.updatedAt = Date.now();
        }
      });

      console.log(`✅ Node added: ${template.name} (${nodeId})`);
      return nodeId;
    },

    removeNode: (graphId: string, nodeId: string) => {
      set((state) => {
        const graph = state.graphs.get(graphId);
        if (graph) {
          // Remove node
          graph.nodes = graph.nodes.filter(n => n.id !== nodeId);
          
          // Remove connections to/from this node
          graph.connections = graph.connections.filter(
            c => c.from.nodeId !== nodeId && c.to.nodeId !== nodeId
          );
          
          graph.updatedAt = Date.now();
        }
      });
      console.log(`🗑️ Node removed: ${nodeId}`);
    },

    updateNode: (graphId: string, nodeId: string, updates: Partial<ShaderNode>) => {
      set((state) => {
        const graph = state.graphs.get(graphId);
        if (graph) {
          const node = graph.nodes.find(n => n.id === nodeId);
          if (node) {
            Object.assign(node, updates);
            graph.updatedAt = Date.now();
          }
        }
      });
    },

    // Connection management
    addConnection: (graphId: string, from: { nodeId: string; socketId: string }, to: { nodeId: string; socketId: string }) => {
      const connectionId = `conn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const connection: Connection = {
        id: connectionId,
        from,
        to,
      };

      set((state) => {
        const graph = state.graphs.get(graphId);
        if (graph) {
          // Remove existing connection to the same input
          graph.connections = graph.connections.filter(
            c => !(c.to.nodeId === to.nodeId && c.to.socketId === to.socketId)
          );
          
          graph.connections.push(connection);
          graph.updatedAt = Date.now();
        }
      });

      console.log(`✅ Connection added: ${connectionId}`);
      return connectionId;
    },

    removeConnection: (graphId: string, connectionId: string) => {
      set((state) => {
        const graph = state.graphs.get(graphId);
        if (graph) {
          graph.connections = graph.connections.filter(c => c.id !== connectionId);
          graph.updatedAt = Date.now();
        }
      });
      console.log(`🗑️ Connection removed: ${connectionId}`);
    },

    // Node template management
    registerNodeTemplate: (template: NodeTemplate) => {
      set((state) => {
        state.nodeTemplates.set(template.type, template);
      });
      
      // Also register with compiler
      const compiler = getShaderCompiler();
      compiler.registerNodeTemplate(template);
      
      console.log(`📦 Node template registered: ${template.name}`);
    },

    getNodeTemplate: (type: string) => {
      return get().nodeTemplates.get(type);
    },

    // Shader preset management
    registerShaderPreset: (preset: ShaderPreset) => {
      set((state) => {
        state.shaderPresets.set(preset.id, preset);
      });
      console.log(`🎨 Shader preset registered: ${preset.name}`);
    },

    getShaderPreset: (id: string) => {
      return get().shaderPresets.get(id);
    },

    // Compilation
    compileGraph: (graphId: string) => {
      const graph = get().graphs.get(graphId);
      if (!graph) {
        return {
          success: false,
          errors: [{ type: 'error', message: `Graph not found: ${graphId}` }],
        };
      }

      const startTime = performance.now();
      const compiler = getShaderCompiler();
      const result = compiler.compile(graph);
      const compileTime = performance.now() - startTime;

      // Update performance metrics
      set((state) => {
        state.performance.compileTime = compileTime;
      });

      if (result.success) {
        // Store compiled result in graph
        set((state) => {
          const g = state.graphs.get(graphId);
          if (g) {
            g.compiledGLSL = {
              vertex: result.vertexShader!,
              fragment: result.fragmentShader!,
              uniforms: result.uniforms || [],
            };
          }
        });

        console.log(`✅ Graph compiled successfully in ${compileTime.toFixed(2)}ms`);
      } else {
        console.error('❌ Graph compilation failed:', result.errors);
      }

      return result;
    },

    // Performance
    updatePerformance: (metrics: Partial<ShaderEngineState['performance']>) => {
      set((state) => {
        Object.assign(state.performance, metrics);
      });
    },

    // Cleanup
    cleanup: () => {
      const contextManager = getWebGLContextManager();
      contextManager.cleanup();
      
      set((state) => {
        state.graphs.clear();
        state.activeGraph = null;
        state.webglContext = null;
      });
      
      console.log('✅ Shader engine cleaned up');
    },
  }))
);
