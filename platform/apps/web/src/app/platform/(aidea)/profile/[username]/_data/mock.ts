// profile/_data/mock.ts

import type {
  ProfileUser,
  Connection,
  IdeaItem,
  ReputationEvent,
  ReputationLevel,
  ActivityDay,
} from '../_components/types';

export const MOCK_PROFILE_USER: ProfileUser = {
  id: 'usr-001',
  username: 'alex.morgan',
  name: 'Alex Morgan',
  avatar: null,
  coverImage: null,
  bio: 'Senior Product Designer & Developer. Passionate about building enterprise-grade tools that help teams scale. Open source contributor and community advocate.',
  location: 'San Francisco, CA',
  website: 'https://alexmorgan.dev',
  joinedAt: '2022-03-15T00:00:00Z',
  status: 'online',
  role: 'Core Contributor',
  reputation: 12450,
  level: 8,
  levelTitle: 'Expert',
  isVerified: true,
  isFollowing: false,
  stats: {
    posts: 234,
    ideas: 47,
    connections: 312,
    following: 189,
    followers: 445,
    upvotesReceived: 1820,
    solutionsAccepted: 67,
    streakDays: 24,
  },
  badges: [
    { id: 'b1', name: 'Early Adopter', description: 'Joined in the first 1000 members', icon: 'Star', rarity: 'legendary', earnedAt: '2022-03-15T00:00:00Z' },
    { id: 'b2', name: 'Problem Solver', description: '50+ accepted solutions', icon: 'CheckCircle', rarity: 'epic', earnedAt: '2023-01-10T00:00:00Z' },
    { id: 'b3', name: 'Idea Machine', description: '25+ approved ideas', icon: 'Lightbulb', rarity: 'rare', earnedAt: '2023-06-20T00:00:00Z' },
    { id: 'b4', name: 'Streak Master', description: '30-day activity streak', icon: 'Flame', rarity: 'rare', earnedAt: '2024-02-01T00:00:00Z' },
    { id: 'b5', name: 'Connector', description: '300+ connections', icon: 'Users', rarity: 'common', earnedAt: '2024-05-12T00:00:00Z' },
  ],
  skills: [
    { id: 'sk1', name: 'Product Design', level: 95, endorsements: 128 },
    { id: 'sk2', name: 'React / Next.js', level: 88, endorsements: 97 },
    { id: 'sk3', name: 'System Architecture', level: 75, endorsements: 64 },
    { id: 'sk4', name: 'TypeScript', level: 82, endorsements: 83 },
    { id: 'sk5', name: 'API Design', level: 70, endorsements: 52 },
  ],
  socialLinks: [
    { platform: 'GitHub', url: 'https://github.com/alexmorgan', icon: 'Github' },
    { platform: 'Twitter', url: 'https://twitter.com/alexmorgan', icon: 'Twitter' },
    { platform: 'LinkedIn', url: 'https://linkedin.com/in/alexmorgan', icon: 'Linkedin' },
  ],
};

export const MOCK_CONNECTIONS: Connection[] = [
  { id: 'c1', username: 'sarah.chen', name: 'Sarah Chen', avatar: null, role: 'Staff Engineer', reputation: 8920, isFollowing: true, mutualConnections: 24, joinedAt: '2022-05-10T00:00:00Z', status: 'online' },
  { id: 'c2', username: 'james.walker', name: 'James Walker', avatar: null, role: 'Product Manager', reputation: 6340, isFollowing: false, mutualConnections: 18, joinedAt: '2022-07-22T00:00:00Z', status: 'away' },
  { id: 'c3', username: 'nina.patel', name: 'Nina Patel', avatar: null, role: 'UX Researcher', reputation: 5120, isFollowing: true, mutualConnections: 31, joinedAt: '2022-09-01T00:00:00Z', status: 'offline' },
  { id: 'c4', username: 'tom.lee', name: 'Tom Lee', avatar: null, role: 'DevOps Lead', reputation: 9870, isFollowing: false, mutualConnections: 8, joinedAt: '2022-04-18T00:00:00Z', status: 'online' },
  { id: 'c5', username: 'mia.johnson', name: 'Mia Johnson', avatar: null, role: 'Data Scientist', reputation: 7250, isFollowing: true, mutualConnections: 15, joinedAt: '2023-01-05T00:00:00Z', status: 'online' },
  { id: 'c6', username: 'carlos.m', name: 'Carlos Martinez', avatar: null, role: 'Frontend Engineer', reputation: 4560, isFollowing: false, mutualConnections: 6, joinedAt: '2023-03-14T00:00:00Z', status: 'offline' },
];

export const MOCK_IDEAS: IdeaItem[] = [
  {
    id: 'i1',
    title: 'AI-powered code review assistant',
    description: 'Integrate an AI assistant directly into the discussion threads to provide automated code review suggestions and identify potential bugs before human review.',
    category: 'Developer Tools',
    status: 'approved',
    votes: 342,
    comments: 28,
    hasVoted: true,
    tags: ['ai', 'code-review', 'automation'],
    createdAt: '2024-01-15T00:00:00Z',
    updatedAt: '2024-02-01T00:00:00Z',
    aiScore: 92,
    aiSummary: 'High feasibility. Aligns with current roadmap. Strong community interest detected.',
  },
  {
    id: 'i2',
    title: 'Real-time collaboration on idea boards',
    description: 'Allow multiple team members to collaboratively edit and vote on ideas simultaneously with real-time cursor presence.',
    category: 'Collaboration',
    status: 'in_progress',
    votes: 218,
    comments: 41,
    hasVoted: false,
    tags: ['realtime', 'collaboration', 'team'],
    createdAt: '2024-02-20T00:00:00Z',
    updatedAt: '2024-03-10T00:00:00Z',
    aiScore: 85,
    aiSummary: 'Technically complex. Phased implementation recommended. High user value.',
  },
  {
    id: 'i3',
    title: 'Reputation leaderboard with seasonal resets',
    description: 'Introduce a competitive seasonal leaderboard that resets quarterly to give new members a fair chance to compete.',
    category: 'Gamification',
    status: 'pending',
    votes: 97,
    comments: 14,
    hasVoted: false,
    tags: ['gamification', 'leaderboard', 'reputation'],
    createdAt: '2024-04-05T00:00:00Z',
    updatedAt: '2024-04-05T00:00:00Z',
    aiScore: 78,
    aiSummary: 'Moderate community interest. Consider engagement impact carefully.',
  },
  {
    id: 'i4',
    title: 'Dark mode for mobile app',
    description: 'Implement a fully supported dark mode across all screens of the mobile application with system preference sync.',
    category: 'UI / UX',
    status: 'shipped',
    votes: 489,
    comments: 62,
    hasVoted: true,
    tags: ['mobile', 'dark-mode', 'ui'],
    createdAt: '2023-11-10T00:00:00Z',
    updatedAt: '2024-01-20T00:00:00Z',
  },
];

export const MOCK_REPUTATION_EVENTS: ReputationEvent[] = [
  { id: 're1', type: 'solution_accepted', label: 'Solution accepted', points: 50, createdAt: '2026-04-09T14:23:00Z', meta: { postTitle: 'How to optimize Zustand store performance' } },
  { id: 're2', type: 'post_upvote', label: 'Post upvoted', points: 5, createdAt: '2026-04-09T10:11:00Z', meta: { postTitle: 'Enterprise state management patterns' } },
  { id: 're3', type: 'streak', label: 'Daily streak bonus', points: 10, createdAt: '2026-04-09T00:00:00Z' },
  { id: 're4', type: 'post_upvote', label: 'Post upvoted', points: 5, createdAt: '2026-04-08T18:45:00Z', meta: { postTitle: 'WebSocket reconnection strategies' } },
  { id: 're5', type: 'idea_approved', label: 'Idea approved', points: 100, createdAt: '2026-04-07T09:30:00Z', meta: { postTitle: 'AI-powered code review assistant' } },
  { id: 're6', type: 'badge_earned', label: 'Badge earned', points: 200, createdAt: '2026-04-06T16:20:00Z', meta: { badgeName: 'Streak Master' } },
  { id: 're7', type: 'post_upvote', label: 'Post upvoted', points: 5, createdAt: '2026-04-05T11:05:00Z', meta: { postTitle: 'TypeScript strict mode migration guide' } },
  { id: 're8', type: 'referral', label: 'New member referred', points: 75, createdAt: '2026-04-04T13:00:00Z' },
  { id: 're9', type: 'solution_accepted', label: 'Solution accepted', points: 50, createdAt: '2026-04-03T08:55:00Z', meta: { postTitle: 'Next.js App Router data fetching' } },
  { id: 're10', type: 'streak', label: 'Daily streak bonus', points: 10, createdAt: '2026-04-03T00:00:00Z' },
];

export const REPUTATION_LEVELS: ReputationLevel[] = [
  { level: 1, title: 'Newcomer', minPoints: 0, maxPoints: 499, color: '#6b7280' },
  { level: 2, title: 'Member', minPoints: 500, maxPoints: 1499, color: '#60a5fa' },
  { level: 3, title: 'Contributor', minPoints: 1500, maxPoints: 3499, color: '#34d399' },
  { level: 4, title: 'Active Member', minPoints: 3500, maxPoints: 6999, color: '#a78bfa' },
  { level: 5, title: 'Veteran', minPoints: 7000, maxPoints: 12499, color: '#f59e0b' },
  { level: 6, title: 'Trusted', minPoints: 12500, maxPoints: 19999, color: '#f97316' },
  { level: 7, title: 'Expert', minPoints: 20000, maxPoints: 34999, color: '#ec4899' },
  { level: 8, title: 'Master', minPoints: 35000, maxPoints: 59999, color: '#8b5cf6' },
  { level: 9, title: 'Legend', minPoints: 60000, maxPoints: 99999, color: '#06b6d4' },
  { level: 10, title: 'Mythic', minPoints: 100000, maxPoints: Infinity, color: '#fbbf24' },
];

export const MOCK_ACTIVITY_GRID: ActivityDay[] = Array.from({ length: 365 }, (_, i) => {
  const date = new Date('2025-04-10');
  date.setDate(date.getDate() - (364 - i));
  return {
    date: date.toISOString().split('T')[0],
    count: Math.random() < 0.35 ? 0 : Math.floor(Math.random() * 8),
  };
});
