export type UserStatus = 'active' | 'idle' | 'away' | 'offline';

export interface User {
  id: string;
  name: string;
  email: string;
  avatar?: string;
  status: UserStatus;
}

export interface CollaborationSpace {
  id: string;
  name: string;
  type: 'board' | 'document' | 'task' | 'meeting';
  members: User[];
  createdAt: Date;
  updatedAt: Date;
  ownerId: string;
}

export interface Activity {
  id: string;
  userId: string;
  userName: string;
  userAvatar?: string;
  action: string;
  targetType: 'board' | 'document' | 'task' | 'meeting';
  targetId: string;
  targetName: string;
  timestamp: Date;
}

export interface PresenceData {
  userId: string;
  location: string;
  action?: string;
  timestamp: Date;
}
