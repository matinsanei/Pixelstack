 export type NodeType =
   | 'idea'
   | 'process'
   | 'decision'
   | 'ai'
   | 'milestone'
   | 'risk'
   | 'entry'         // Added
   | 'delivery'      // Added
   | 'app'           // Added
   | 'core'          // Added
   | 'data'          // Added
   | 'obs'           // Added
   | 'rust';         // Added

export type EdgeType = 
  | 'default' 
  | 'dependency' 
  | 'flow' 
  | 'reference';

export interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  description?: string;
  status?: 'active' | 'pending' | 'completed' | 'blocked';
  priority?: 'low' | 'medium' | 'high' | 'critical';
  tags?: string[];
  createdAt: Date;
  updatedAt: Date;
  metadata?: Record<string, unknown>;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  type: EdgeType;
  label?: string;
  weight?: number;
}

export interface GraphData {
  id: string;
  name: string;
  description?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  direction: 'TB' | 'LR' | 'BT' | 'RL';
  createdAt: Date;
  updatedAt: Date;
}

export interface GraphHistory {
  past: GraphData[];
  present: GraphData;
  future: GraphData[];
}
