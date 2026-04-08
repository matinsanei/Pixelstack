// community/_components/types.ts

export type CommunityRole = 'owner' | 'admin' | 'moderator' | 'member' | 'guest';
export type MemberStatus = 'online' | 'away' | 'offline';
export type SpaceType = 'public' | 'private' | 'secret';
export type DiscussionStatus = 'open' | 'closed' | 'pinned' | 'featured';
export type IdeaStatus = 'draft' | 'submitted' | 'under_review' | 'approved' | 'rejected' | 'implemented';
export type VoteType = 'upvote' | 'downvote';

export interface Member {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  role: CommunityRole;
  status: MemberStatus;
  bio?: string;
  joinedAt: string;
  reputation: number;
  badges: Badge[];
  stats: {
    posts: number;
    ideas: number;
    comments: number;
    helpfulVotes: number;
    replies: number;
  };
}

export interface Badge {
  id: string;
  label: string;
  icon: string;
  name: string;
  color: string;
  earnedAt: string;
}

export interface Space {
  id: string;
  slug: string;
  name: string;
  description: string;
  icon: string;
  coverImage?: string;
  type: SpaceType;
  category: string;
  memberCount: number;
  postCount: number;
  isJoined: boolean;
  isFeatured: boolean;
  createdAt: string;
  lastActivityAt: string;
  moderators: Pick<Member, 'id' | 'name' | 'avatar'>[];
  tags: string[];
}

export interface Discussion {
  id: string;
  title: string;
  excerpt: string;
  content?: string;
  author: Pick<Member, 'id' | 'name' | 'avatar' | 'role' | 'reputation'>;
  space: Pick<Space, 'id' | 'name' | 'icon' | 'slug'>;
  status: DiscussionStatus;
  tags: string[];
  stats: {
    views: number;
    replies: number;
    upvotes: number;
    participants: number;
  };
  createdAt: string;
  lastReplyAt: string;
  isBookmarked: boolean;
  isVoted: boolean;
}

export interface Idea {
  id: string;
  title: string;
  description: string;
  author: Pick<Member, 'id' | 'name' | 'avatar'>;
  status: IdeaStatus;
  category: string;
  votes: { up: number; down: number; userVote?: VoteType };
  commentCount: number;
  createdAt: string;
  tags: string[];
  implementationProgress?: number;
}

export interface ActivityItem {
  id: string;
  type: 'new_member' | 'new_post' | 'new_idea' | 'milestone' | 'achievement';
  actor: Pick<Member, 'id' | 'name' | 'avatar'>;
  target?: { label: string; href: string };
  timestamp: string;
}

export interface CommunityStats {
  totalMembers: number;
  activeToday: number;
  totalPosts: number;
  totalSpaces: number;
  totalIdeas: number;
  weeklyGrowth: number;
}

// ─── Mock Data ────────────────────────────────────────────────

export const MOCK_STATS: CommunityStats = {
  totalMembers: 12847,
  activeToday: 1243,
  totalPosts: 89432,
  totalSpaces: 64,
  totalIdeas: 3218,
  weeklyGrowth: 8.4,
};

export const MOCK_MEMBERS: Member[] = [
  {
    id: 'm1',
    name: 'Sara Ahmadi',
    username: 'sara.a',
    role: 'admin',
    status: 'online',
    reputation: 4820,
    joinedAt: '2024-01-10',
    badges: [
      {
        id: 'b1',
        label: 'Top Contributor',
        name: 'Top Contributor', // اضافه شد
        icon: '🏆',
        color: 'amber',
        earnedAt: '2024-06'
      }
    ],
    stats: {
      posts: 312,
      ideas: 47,
      comments: 891,
      helpfulVotes: 1203,
      replies: 250 // اضافه شد
    },
  },

  {
    id: 'm2',
    name: 'Ali Rezaei',
    username: 'ali.r',
    role: 'moderator',
    status: 'away',
    reputation: 3140,
    joinedAt: '2024-03-22',
    badges: [
      {
        id: 'b2',
        label: 'Innovator',
        name: 'Innovator', // اضافه شد
        icon: '💡',
        color: 'blue',
        earnedAt: '2024-09'
      }
    ],
    stats: {
      posts: 198,
      ideas: 31,
      comments: 540,
      helpfulVotes: 876,
      replies: 143 // اضافه شد
    },
  },
];


export const MOCK_SPACES: Space[] = [
  {
    id: 's1', slug: 'product-design', name: 'Product Design', icon: '🎨',
    description: 'UX, UI, and product thinking discussions.',
    type: 'public', category: 'Design', memberCount: 2341, postCount: 8920,
    isJoined: true, isFeatured: true, createdAt: '2024-01-01',
    lastActivityAt: '2026-04-07T18:00:00Z', moderators: [], tags: ['ux', 'ui', 'design'],
  },
  {
    id: 's2', slug: 'ai-ml', name: 'AI & Machine Learning', icon: '🤖',
    description: 'Explore the frontier of AI together.',
    type: 'public', category: 'Technology', memberCount: 4102, postCount: 15300,
    isJoined: false, isFeatured: true, createdAt: '2024-01-01',
    lastActivityAt: '2026-04-07T20:30:00Z', moderators: [], tags: ['ai', 'ml', 'llm'],
  },
];

export const MOCK_DISCUSSIONS: Discussion[] = [
  {
    id: 'd1', title: 'How do you approach design systems at scale?',
    excerpt: 'Looking for best practices when your design system needs to serve 10+ product teams...',
    author: MOCK_MEMBERS[0], space: MOCK_SPACES[0],
    status: 'featured', tags: ['design-system', 'scale'],
    stats: { views: 3420, replies: 87, upvotes: 234, participants: 41 },
    createdAt: '2026-04-05T10:00:00Z', lastReplyAt: '2026-04-07T19:45:00Z',
    isBookmarked: false, isVoted: false,
  },
  {
    id: 'd2', title: 'GPT-5 vs Gemini Ultra — real-world benchmarks',
    excerpt: 'I ran both models on 200 real tasks. Here are the surprising results...',
    author: MOCK_MEMBERS[1], space: MOCK_SPACES[1],
    status: 'pinned', tags: ['llm', 'benchmark'],
    stats: { views: 8910, replies: 203, upvotes: 891, participants: 156 },
    createdAt: '2026-04-06T08:00:00Z', lastReplyAt: '2026-04-07T21:00:00Z',
    isBookmarked: true, isVoted: true,
  },
];

export const MOCK_ACTIVITY: ActivityItem[] = [
  { id: 'a1', type: 'new_post', actor: MOCK_MEMBERS[0],
    target: { label: 'Design Systems at Scale', href: '/community/discussions/d1' },
    timestamp: '2026-04-07T21:30:00Z' },
  { id: 'a2', type: 'new_member', actor: MOCK_MEMBERS[1], timestamp: '2026-04-07T21:10:00Z' },
];


export const MOCK_IDEAS: Idea[] = [
  {
    id: 'i1',
    title: 'AI assistant for community moderation',
    description: 'Use AI to automatically flag spam, toxic comments and rule violations.',
    author: MOCK_MEMBERS[0],
    status: 'under_review',
    category: 'AI',
    votes: { up: 128, down: 12 },
    commentCount: 34,
    createdAt: '2026-04-05T12:00:00Z',
    tags: ['ai', 'moderation', 'automation'],
    implementationProgress: 20,
  },
  {
    id: 'i2',
    title: 'Community reputation leaderboard',
    description: 'A public leaderboard showing top contributors by reputation.',
    author: MOCK_MEMBERS[1],
    status: 'approved',
    category: 'Community',
    votes: { up: 342, down: 9 },
    commentCount: 56,
    createdAt: '2026-04-04T15:30:00Z',
    tags: ['leaderboard', 'gamification'],
    implementationProgress: 60,
  },
  {
    id: 'i3',
    title: 'Idea voting with weighted reputation',
    description: 'Users with higher reputation should have stronger voting power.',
    author: MOCK_MEMBERS[0],
    status: 'submitted',
    category: 'Governance',
    votes: { up: 89, down: 4 },
    commentCount: 12,
    createdAt: '2026-04-06T10:20:00Z',
    tags: ['voting', 'reputation'],
  },
];
