// app/platform/graph-editor/_components/types.ts

export type NodeType =
  | 'idea'
  | 'process'
  | 'decision'
  | 'ai_suggestion'
  | 'group'
  | 'milestone'
  | 'resource'
  | 'risk';

export type EdgeType = 'smart' | 'animated' | 'dependency' | 'flow';

export type GraphStatus = 'draft' | 'active' | 'archived' | 'published';

export type NodeStatus =
  | 'pending'
  | 'in_progress'
  | 'completed'
  | 'blocked'
  | 'cancelled';

export type Priority = 'critical' | 'high' | 'medium' | 'low';

export interface NodeData {
  id: string;
  label: string;
  description?: string;
  type: NodeType;
  status: NodeStatus;
  priority: Priority;
  assignee?: {
    id: string;
    name: string;
    avatar: string | null;
    role: string ;
  };
  tags: string[];
  aiScore?: number;
  aiGenerated: boolean;
  progress?: number;
  dueDate?: string;
  attachments: number;
  comments: number;
  color?: string;
  locked: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EdgeData {
  id: string;
  label?: string;
  type: EdgeType;
  animated: boolean;
  weight?: number;
  description?: string;
}

export interface GraphNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: NodeData;
  width?: number;
  height?: number;
  selected?: boolean;
  dragging?: boolean;
  parentId?: string;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string;
  targetHandle?: string;
  type: EdgeType;
  data: EdgeData;
  animated?: boolean;
  selected?: boolean;
}

export interface GraphVersion {
  id: string;
  version: string;
  label: string;
  createdAt: string;
  createdBy: string;
  nodeCount: number;
  edgeCount: number;
}

export interface GraphCollaborator {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  role: 'owner' | 'editor' | 'viewer';
  cursor?: { x: number; y: number };
  color: string;
  online: boolean;
}

export interface GraphStats {
  totalNodes: number;
  totalEdges: number;
  completedNodes: number;
  blockedNodes: number;
  aiGeneratedNodes: number;
  avgAiScore: number;
  lastEditedAt: string;
}

export interface Graph {
  id: string;
  title: string;
  description: string;
  status: GraphStatus;
  thumbnail?: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  collaborators: GraphCollaborator[];
  versions: GraphVersion[];
  stats: GraphStats;
  tags: string[];
  workspaceId: string;
  createdAt: string;
  updatedAt: string;
  isTemplate: boolean;
  templateCategory?: string;
}

export interface GraphTemplate {
  id: string;
  title: string;
  description: string;
  category: string;
  nodeCount: number;
  edgeCount: number;
  thumbnail?: string;
  tags: string[];
}

export type PanelTab = 'nodes' | 'properties' | 'layers' | 'ai';

export interface CanvasSettings {
  snapToGrid: boolean;
  gridSize: number;
  showGrid: boolean;
  showMinimap: boolean;
  showControls: boolean;
  theme: 'dark' | 'light';
  autoLayout: boolean;
}
