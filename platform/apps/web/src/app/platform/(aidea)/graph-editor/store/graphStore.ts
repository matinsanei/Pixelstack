import { create } from 'zustand';
import { immer } from 'zustand/middleware/immer';
import { devtools } from 'zustand/middleware';
import { GraphData, GraphNode, GraphEdge } from '../lib/graph-types';
import { nanoid } from 'nanoid';

// Mock initial data
const INITIAL_GRAPH: GraphData = {
  id: 'graph-001',
  name: 'Product Roadmap Q2',
  description: 'AI-powered product development flow',
  direction: 'LR',
  nodes: [
    {
      id: 'n1', type: 'idea', label: 'AI Assistant Core',
      status: 'active', priority: 'critical',
      createdAt: new Date(), updatedAt: new Date(),
    },
    {
      id: 'n2', type: 'process', label: 'Data Pipeline',
      status: 'active', priority: 'high',
      createdAt: new Date(), updatedAt: new Date(),
    },
    {
      id: 'n3', type: 'ai', label: 'Model Training',
      status: 'pending', priority: 'high',
      createdAt: new Date(), updatedAt: new Date(),
    },
    {
      id: 'n4', type: 'decision', label: 'Deploy Strategy',
      status: 'pending', priority: 'medium',
      createdAt: new Date(), updatedAt: new Date(),
    },
    {
      id: 'n5', type: 'milestone', label: 'Beta Release',
      status: 'pending', priority: 'critical',
      createdAt: new Date(), updatedAt: new Date(),
    },
    {
      id: 'n6', type: 'risk', label: 'Data Privacy',
      status: 'blocked', priority: 'critical',
      createdAt: new Date(), updatedAt: new Date(),
    },
  ],
  edges: [
    { id: 'e1', source: 'n1', target: 'n2', type: 'flow' },
    { id: 'e2', source: 'n2', target: 'n3', type: 'dependency' },
    { id: 'e3', source: 'n3', target: 'n4', type: 'flow' },
    { id: 'e4', source: 'n4', target: 'n5', type: 'flow', label: 'approved' },
    { id: 'e5', source: 'n6', target: 'n4', type: 'reference', label: 'blocks' },
    { id: 'e6', source: 'n1', target: 'n3', type: 'dependency' },
  ],
  createdAt: new Date(),
  updatedAt: new Date(),
};

interface GraphState {
  graph: GraphData;
  selectedNodeId: string | null;
  selectedEdgeId: string | null;
  isAddNodeOpen: boolean;
  isAddEdgeOpen: boolean;
  isExportOpen: boolean;
  history: { past: GraphData[]; future: GraphData[] };
  
  // Actions
  selectNode: (id: string | null) => void;
  selectEdge: (id: string | null) => void;
  addNode: (node: Omit<GraphNode, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateNode: (id: string, updates: Partial<GraphNode>) => void;
  removeNode: (id: string) => void;
  addEdge: (edge: Omit<GraphEdge, 'id'>) => void;
  updateEdge: (id: string, updates: Partial<GraphEdge>) => void;
  removeEdge: (id: string) => void;
  setDirection: (direction: GraphData['direction']) => void;
  toggleAddNode: () => void;
  toggleAddEdge: () => void;
  toggleExport: () => void;
  undo: () => void;
  redo: () => void;
  resetGraph: () => void;
}

export const useGraphStore = create<GraphState>()(
  devtools(
    immer((set, get) => ({
      graph: INITIAL_GRAPH,
      selectedNodeId: null,
      selectedEdgeId: null,
      isAddNodeOpen: false,
      isAddEdgeOpen: false,
      isExportOpen: false,
      history: { past: [], future: [] },

      selectNode: (id) => set(state => { state.selectedNodeId = id; }),
      selectEdge: (id) => set(state => { state.selectedEdgeId = id; }),

      addNode: (nodeData) => set(state => {
        const snapshot = JSON.parse(JSON.stringify(state.graph));
        state.history.past.push(snapshot);
        state.history.future = [];
        
        const newNode: GraphNode = {
          ...nodeData,
          id: `n${nanoid(6)}`,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        state.graph.nodes.push(newNode);
        state.graph.updatedAt = new Date();
      }),

      updateNode: (id, updates) => set(state => {
        const snapshot = JSON.parse(JSON.stringify(state.graph));
        state.history.past.push(snapshot);
        state.history.future = [];
        
        const idx = state.graph.nodes.findIndex(n => n.id === id);
        if (idx !== -1) {
          Object.assign(state.graph.nodes[idx], updates, { updatedAt: new Date() });
        }
      }),

      removeNode: (id) => set(state => {
        const snapshot = JSON.parse(JSON.stringify(state.graph));
        state.history.past.push(snapshot);
        state.history.future = [];
        
        state.graph.nodes = state.graph.nodes.filter(n => n.id !== id);
        state.graph.edges = state.graph.edges.filter(
          e => e.source !== id && e.target !== id
        );
        if (state.selectedNodeId === id) state.selectedNodeId = null;
      }),

      addEdge: (edgeData) => set(state => {
        const snapshot = JSON.parse(JSON.stringify(state.graph));
        state.history.past.push(snapshot);
        state.history.future = [];
        
        state.graph.edges.push({ ...edgeData, id: `e${nanoid(6)}` });
      }),

      updateEdge: (id, updates) => set(state => {
        const idx = state.graph.edges.findIndex(e => e.id === id);
        if (idx !== -1) Object.assign(state.graph.edges[idx], updates);
      }),

      removeEdge: (id) => set(state => {
        state.graph.edges = state.graph.edges.filter(e => e.id !== id);
      }),

      setDirection: (direction) => set(state => {
        state.graph.direction = direction;
      }),

      toggleAddNode: () => set(state => { 
        state.isAddNodeOpen = !state.isAddNodeOpen; 
      }),
      
      toggleAddEdge: () => set(state => { 
        state.isAddEdgeOpen = !state.isAddEdgeOpen; 
      }),
      
      toggleExport: () => set(state => { 
        state.isExportOpen = !state.isExportOpen; 
      }),

      undo: () => set(state => {
        if (state.history.past.length === 0) return;
        const previous = state.history.past[state.history.past.length - 1];
        state.history.future.unshift(JSON.parse(JSON.stringify(state.graph)));
        state.history.past.pop();
        state.graph = previous;
      }),

      redo: () => set(state => {
        if (state.history.future.length === 0) return;
        const next = state.history.future[0];
        state.history.past.push(JSON.parse(JSON.stringify(state.graph)));
        state.history.future.shift();
        state.graph = next;
      }),

      resetGraph: () => set(state => {
        state.graph = INITIAL_GRAPH;
        state.history = { past: [], future: [] };
        state.selectedNodeId = null;
      }),
    }))
  )
);
