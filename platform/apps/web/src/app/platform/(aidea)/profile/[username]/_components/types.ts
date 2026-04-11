// profile/_components/types.ts

export interface ProfileUser {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  coverImage: string | null;
  bio: string;
  location: string;
  website: string;
  joinedAt: string;
  status: 'online' | 'away' | 'offline';
  role: string;
  reputation: number;
  level: number;
  levelTitle: string;
  isVerified: boolean;
  isFollowing: boolean;
  stats: ProfileStats;
  badges: Badge[];
  skills: Skill[];
  socialLinks: SocialLink[];
}

export interface ProfileStats {
  posts: number;
  ideas: number;
  connections: number;
  following: number;
  followers: number;
  upvotesReceived: number;
  solutionsAccepted: number;
  streakDays: number;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  earnedAt: string;
}

export interface Skill {
  id: string;
  name: string;
  level: number;
  endorsements: number;
}

export interface SocialLink {
  platform: string;
  url: string;
  icon: string;
}

export interface Connection {
  id: string;
  username: string;
  name: string;
  avatar: string | null;
  role: string;
  reputation: number;
  isFollowing: boolean;
  mutualConnections: number;
  joinedAt: string;
  status: 'online' | 'away' | 'offline';
}

export interface IdeaItem {
  id: string;
  title: string;
  description: string;
  category: string;
  status: 'pending' | 'approved' | 'rejected' | 'in_progress' | 'shipped';
  votes: number;
  comments: number;
  hasVoted: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  aiScore?: number;
  aiSummary?: string;
}

export interface ReputationEvent {
  id: string;
  type: 'post_upvote' | 'solution_accepted' | 'idea_approved' | 'badge_earned' | 'streak' | 'referral';
  label: string;
  points: number;
  createdAt: string;
  meta?: {
    postTitle?: string;
    badgeName?: string;
  };
}

export interface ReputationLevel {
  level: number;
  title: string;
  minPoints: number;
  maxPoints: number;
  color: string;
}

export interface ActivityDay {
  date: string;
  count: number;
}
