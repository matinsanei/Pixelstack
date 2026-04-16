// app/platform/workspace/_components/types.ts

export type WorkspaceStatus = 'active' | 'archived' | 'draft';
export type IdeaStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'in_progress' | 'completed';
export type MemberRole = 'owner' | 'admin' | 'editor' | 'viewer';
export type Priority = 'critical' | 'high' | 'medium' | 'low';

export interface WorkspaceMember {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  role: MemberRole;
  joinedAt: string;
  lastActive: string;
  status: 'online' | 'away' | 'offline';
}

export interface WorkspaceIntegration {
  id: string;
  name: string;
  description: string;
  icon: string;
  connected: boolean;
  connectedAt?: string;
  category: 'productivity' | 'communication' | 'analytics' | 'storage';
}

export interface IdeaTag {
  id: string;
  label: string;
  color: string;
}

export interface IdeaComment {
  id: string;
  content: string;
  author: Pick<WorkspaceMember, 'id' | 'name' | 'username' | 'avatar'>;
  createdAt: string;
  upvotes: number;
}

export interface Idea {
  id: string;
  title: string;
  description: string;
  status: IdeaStatus;
  priority: Priority;
  tags: IdeaTag[];
  author: Pick<WorkspaceMember, 'id' | 'name' | 'username' | 'avatar'>;
  assignee?: Pick<WorkspaceMember, 'id' | 'name' | 'username' | 'avatar'>;
  votes: number;
  comments: IdeaComment[];
  createdAt: string;
  updatedAt: string;
  aiGenerated: boolean;
  aiScore?: number;
  attachments: number;
}

export interface WorkspaceActivity {
  id: string;
  type: 'idea_created' | 'idea_approved' | 'member_joined' | 'comment_added' | 'status_changed' | 'integration_connected';
  actor: Pick<WorkspaceMember, 'id' | 'name' | 'avatar'>;
  target: string;
  targetId: string;
  createdAt: string;
}

export interface WorkspaceStats {
  totalIdeas: number;
  approvedIdeas: number;
  pendingIdeas: number;
  totalMembers: number;
  activeToday: number;
  aiGeneratedIdeas: number;
  avgIdeaScore: number;
  completionRate: number;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string;
  status: WorkspaceStatus;
  icon: string;
  color: string;
  members: WorkspaceMember[];
  stats: WorkspaceStats;
  integrations: WorkspaceIntegration[];
  ideas: Idea[];
  activity: WorkspaceActivity[];
  createdAt: string;
  updatedAt: string;
  plan: 'free' | 'pro' | 'enterprise';
}
