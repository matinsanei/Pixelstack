export type NodeType = 
  | 'idea' 
  | 'process' 
  | 'decision' 
  | 'ai' 
  | 'milestone' 
  | 'risk';

export interface GraphNode {
  id: string;
  label: string;
  type: NodeType;
  description?: string;
  status?: 'active' | 'pending' | 'completed' | 'failed';
  metadata?: Record<string, unknown>;
}

export interface GraphEdge {
  from: string;
  to: string;
  label?: string;
  type?: 'default' | 'dashed' | 'thick';
}

export interface GraphData {
  id: string;
  title: string;
  description?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  createdAt: string;
  updatedAt: string;
}

export interface SidebarItem {
  id: string;
  title: string;
  icon: string;
  badge?: number;
}
