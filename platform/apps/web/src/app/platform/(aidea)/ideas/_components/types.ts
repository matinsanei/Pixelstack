// src/app/(dashboard)/ideas/_components/types.ts

export type IdeaStatus = 'draft' | 'pending' | 'under_review' | 'approved' | 'rejected' | 'implemented';
export type IdeaPriority = 'low' | 'medium' | 'high' | 'critical';
export type IdeaCategory = 'feature' | 'improvement' | 'bug_fix' | 'integration' | 'ui_ux' | 'performance' | 'security' | 'other';
export type SortOption = 'newest' | 'oldest' | 'most_voted' | 'trending' | 'most_discussed';

export interface IdeaAuthor {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  role: string | null;
  reputation: number;
}

export interface IdeaTag {
  id: string;
  label: string;
  color: string;
}

export interface IdeaAttachment {
  id: string;
  name: string;
  url: string;
  type: 'image' | 'doc' | 'link';
  size?: string;
}

export interface IdeaComment {
  id: string;
  content: string;
  author: IdeaAuthor;
  createdAt: string;
  upvotes: number;
  isOfficial?: boolean;
  replies?: IdeaComment[];
}

export interface IdeaMilestone {
  id: string;
  title: string;
  description: string;
  completedAt: string | null;
  status: 'pending' | 'in_progress' | 'done';
}

export interface IdeaAIAnalysis {
  feasibility: number;       // 0–100
  impact: number;            // 0–100
  complexity: number;        // 0–100
  similarIdeas: string[];
  suggestedTags: string[];
  refinedTitle?: string;
  refinedDescription?: string;
  estimatedEffort: 'small' | 'medium' | 'large' | 'epic';
  pros: string[];
  cons: string[];
}

export interface Idea {
  id: string;
  title: string;
  description: string;
  shortDescription: string;
  status: IdeaStatus;
  priority: IdeaPriority;
  category: IdeaCategory;
  author: IdeaAuthor;
  tags: IdeaTag[];
  votes: number;
  hasVoted: boolean;
  commentsCount: number;
  viewsCount: number;
  comments: IdeaComment[];
  attachments: IdeaAttachment[];
  milestones: IdeaMilestone[];
  aiAnalysis: IdeaAIAnalysis | null;
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
  implementedAt: string | null;
  roadmapPosition: number | null;
}

// ── Status config ─────────────────────────────────────────────

export const STATUS_CONFIG: Record<IdeaStatus, {
  label: string;
  color: string;
  bg: string;
  border: string;
  icon: string;
  description: string;
}> = {
  draft:        { label: 'Draft',        color: 'text-gray-400',    bg: 'bg-gray-500/10',    border: 'border-gray-700',    icon: '✏️',  description: 'Not yet submitted' },
  pending:      { label: 'Pending',      color: 'text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-amber-700',   icon: '⏳',  description: 'Awaiting review' },
  under_review: { label: 'Under Review', color: 'text-blue-400',    bg: 'bg-blue-500/10',    border: 'border-blue-700',    icon: '🔍',  description: 'Being evaluated' },
  approved:     { label: 'Approved',     color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-700', icon: '✅',  description: 'Accepted for roadmap' },
  rejected:     { label: 'Rejected',     color: 'text-red-400',     bg: 'bg-red-500/10',     border: 'border-red-700',     icon: '❌',  description: 'Not accepted' },
  implemented:  { label: 'Implemented',  color: 'text-violet-400',  bg: 'bg-violet-500/10',  border: 'border-violet-700',  icon: '🚀',  description: 'Live in product' },
};

export const PRIORITY_CONFIG: Record<IdeaPriority, {
  label: string; color: string; bg: string;
}> = {
  low:      { label: 'Low',      color: 'text-gray-400',   bg: 'bg-gray-500/10'   },
  medium:   { label: 'Medium',   color: 'text-blue-400',   bg: 'bg-blue-500/10'   },
  high:     { label: 'High',     color: 'text-amber-400',  bg: 'bg-amber-500/10'  },
  critical: { label: 'Critical', color: 'text-red-400',    bg: 'bg-red-500/10'    },
};

export const CATEGORY_CONFIG: Record<IdeaCategory, { label: string; icon: string }> = {
  feature:     { label: 'New Feature',   icon: '✨' },
  improvement: { label: 'Improvement',   icon: '⬆️'  },
  bug_fix:     { label: 'Bug Fix',       icon: '🐛' },
  integration: { label: 'Integration',   icon: '🔗' },
  ui_ux:       { label: 'UI / UX',       icon: '🎨' },
  performance: { label: 'Performance',   icon: '⚡' },
  security:    { label: 'Security',      icon: '🔒' },
  other:       { label: 'Other',         icon: '💡' },
};

// ── Mock data ─────────────────────────────────────────────────

export const MOCK_IDEAS: Idea[] = [
  {
    id: 'idea-1',
    title: 'AI-powered Smart Dashboard Widgets',
    description: `We should add AI-powered widgets to the dashboard that can automatically analyze user behavior and surface the most relevant KPIs and insights. These widgets would use machine learning to understand what data matters most to each user and present it proactively.\n\nThe system could track which reports users visit most frequently, what filters they apply, and adapt the dashboard layout accordingly. This would dramatically reduce the time spent searching for relevant information.`,
    shortDescription: 'AI widgets that automatically surface the most relevant KPIs for each user based on their behavior.',
    status: 'approved',
    priority: 'high',
    category: 'feature',
    author: {
      id: 'u1', name: 'Sarah Chen', username: 'sarah_c',
      avatar: null, role: 'Product Manager', reputation: 4820,
    },
    tags: [
      { id: 't1', label: 'AI/ML',      color: 'violet' },
      { id: 't2', label: 'Dashboard',  color: 'blue'   },
      { id: 't3', label: 'UX',         color: 'pink'   },
    ],
    votes: 342,
    hasVoted: false,
    commentsCount: 28,
    viewsCount: 1840,
    comments: [
      {
        id: 'c1',
        content: 'This would be a game-changer. Our team spends 30 min every morning configuring dashboards.',
        author: { id: 'u2', name: 'Alex Kim', username: 'alex_k', avatar: null, role: null, reputation: 1200 },
        createdAt: '2026-03-15T10:00:00Z',
        upvotes: 45,
        isOfficial: false,
        replies: [],
      },
      {
        id: 'c2',
        content: 'We\'ve reviewed this idea internally and it aligns with our Q3 roadmap. Expect updates soon!',
        author: { id: 'u3', name: 'Jordan Lee', username: 'jordan_l', avatar: null, role: 'Core Team', reputation: 9999 },
        createdAt: '2026-03-20T14:30:00Z',
        upvotes: 120,
        isOfficial: true,
        replies: [],
      },
    ],
    attachments: [
      { id: 'a1', name: 'Wireframe_v2.png', url: '#', type: 'image', size: '2.4 MB' },
      { id: 'a2', name: 'Technical Spec', url: '#', type: 'doc', size: '340 KB' },
    ],
    milestones: [
      { id: 'm1', title: 'Design approved',        description: 'UI/UX finalized', completedAt: '2026-03-25T00:00:00Z', status: 'done'        },
      { id: 'm2', title: 'Backend API ready',      description: 'ML endpoints live', completedAt: null,                  status: 'in_progress' },
      { id: 'm3', title: 'Beta release',           description: 'Limited rollout', completedAt: null,                   status: 'pending'     },
      { id: 'm4', title: 'General availability',   description: 'Full release',    completedAt: null,                   status: 'pending'     },
    ],
    aiAnalysis: {
      feasibility: 78,
      impact: 92,
      complexity: 65,
      estimatedEffort: 'large',
      similarIdeas: ['Smart Report Suggestions', 'Personalized Home Screen'],
      suggestedTags: ['personalization', 'machine-learning', 'dashboard'],
      pros: ['High user retention impact', 'Differentiates from competitors', 'Aligns with AI strategy'],
      cons: ['High engineering cost', 'Requires substantial training data', 'Privacy considerations'],
    },
    createdAt: '2026-03-10T08:00:00Z',
    updatedAt: '2026-03-25T12:00:00Z',
    publishedAt: '2026-03-10T09:00:00Z',
    implementedAt: null,
    roadmapPosition: 2,
  },
  {
    id: 'idea-2',
    title: 'Dark Mode for Mobile App',
    description: 'Add full dark mode support across the entire mobile application. Currently only the web version supports dark mode which creates an inconsistent experience.',
    shortDescription: 'Full dark mode support for the mobile app to match the web experience.',
    status: 'implemented',
    priority: 'medium',
    category: 'ui_ux',
    author: {
      id: 'u4', name: 'Mike Torres', username: 'mike_t',
      avatar: null, role: null, reputation: 2100,
    },
    tags: [
      { id: 't4', label: 'Mobile',    color: 'blue'  },
      { id: 't5', label: 'Dark Mode', color: 'gray'  },
    ],
    votes: 518,
    hasVoted: true,
    commentsCount: 42,
    viewsCount: 3200,
    comments: [],
    attachments: [],
    milestones: [
      { id: 'm5', title: 'iOS dark mode',     description: '', completedAt: '2026-02-01T00:00:00Z', status: 'done' },
      { id: 'm6', title: 'Android dark mode', description: '', completedAt: '2026-02-15T00:00:00Z', status: 'done' },
    ],
    aiAnalysis: {
      feasibility: 95,
      impact: 72,
      complexity: 30,
      estimatedEffort: 'medium',
      similarIdeas: ['Theme customization'],
      suggestedTags: ['mobile', 'accessibility', 'theming'],
      pros: ['Quick win', 'High demand', 'Accessibility benefit'],
      cons: ['Requires design system update', 'Testing overhead'],
    },
    createdAt: '2026-01-05T00:00:00Z',
    updatedAt: '2026-02-15T00:00:00Z',
    publishedAt: '2026-01-05T00:00:00Z',
    implementedAt: '2026-02-15T00:00:00Z',
    roadmapPosition: null,
  },
  {
    id: 'idea-3',
    title: 'Bulk Export to Multiple Formats',
    description: 'Allow users to export data in multiple formats simultaneously (CSV, Excel, PDF, JSON) with a single action, including scheduling exports.',
    shortDescription: 'Export data to CSV, Excel, PDF and JSON simultaneously with scheduling support.',
    status: 'under_review',
    priority: 'high',
    category: 'feature',
    author: {
      id: 'u5', name: 'Priya Patel', username: 'priya_p',
      avatar: null, role: 'Data Analyst', reputation: 3400,
    },
    tags: [
      { id: 't6', label: 'Export',      color: 'green'  },
      { id: 't7', label: 'Automation',  color: 'orange' },
    ],
    votes: 187,
    hasVoted: false,
    commentsCount: 15,
    viewsCount: 920,
    comments: [],
    attachments: [],
    milestones: [],
    aiAnalysis: {
      feasibility: 88,
      impact: 68,
      complexity: 45,
      estimatedEffort: 'medium',
      similarIdeas: ['Scheduled Reports', 'Data Export Center'],
      suggestedTags: ['export', 'productivity', 'automation'],
      pros: ['Saves time for power users', 'High feasibility'],
      cons: ['Edge cases with large datasets', 'Format consistency'],
    },
    createdAt: '2026-02-20T00:00:00Z',
    updatedAt: '2026-03-28T00:00:00Z',
    publishedAt: '2026-02-20T00:00:00Z',
    implementedAt: null,
    roadmapPosition: 5,
  },
  {
    id: 'idea-4',
    title: 'Two-Factor Authentication via Hardware Keys',
    description: 'Support FIDO2/WebAuthn hardware security keys (YubiKey, etc.) as a 2FA method for enhanced enterprise security.',
    shortDescription: 'FIDO2/WebAuthn hardware key support for enterprise-grade 2FA.',
    status: 'pending',
    priority: 'critical',
    category: 'security',
    author: {
      id: 'u6', name: 'David Wong', username: 'david_w',
      avatar: null, role: 'Security Engineer', reputation: 5100,
    },
    tags: [
      { id: 't8', label: 'Security',  color: 'red'    },
      { id: 't9', label: 'Enterprise', color: 'violet' },
    ],
    votes: 95,
    hasVoted: false,
    commentsCount: 8,
    viewsCount: 560,
    comments: [],
    attachments: [],
    milestones: [],
    aiAnalysis: null,
    createdAt: '2026-04-01T00:00:00Z',
    updatedAt: '2026-04-01T00:00:00Z',
    publishedAt: '2026-04-01T00:00:00Z',
    implementedAt: null,
    roadmapPosition: null,
  },
];

export const IDEAS_STATS = {
  total: 248,
  implemented: 34,
  underReview: 18,
  approved: 27,
  totalVotes: 12840,
  avgVotesPerIdea: 51,
  topContributors: 12,
};
