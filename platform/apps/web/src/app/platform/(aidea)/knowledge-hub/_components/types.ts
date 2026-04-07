// Knowledge Hub Types & Interfaces

export interface Article {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content?: string;
  coverImage: string;
  author: {
    id: string;
    name: string;
    avatar: string;
    role: string;
    verified: boolean;
  };
  category: ArticleCategory;
  tags: string[];
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  readTime: number; // minutes
  publishedAt: Date;
  updatedAt?: Date;
  stats: {
    views: number;
    likes: number;
    comments: number;
    bookmarks: number;
  };
  relatedIdeas: string[];
  featured: boolean;
}

export type ArticleCategory =
  | 'AI & Machine Learning'
  | 'Blockchain & Web3'
  | 'IoT & Hardware'
  | 'Cloud & DevOps'
  | 'Product Design'
  | 'Business Strategy'
  | 'Research & Innovation'
  | 'Sustainability'
  | 'HealthTech';

export interface Trend {
  id: string;
  name: string;
  category: string;
  description: string;
  growthRate: number; // percentage
  momentum: 'Rising' | 'Stable' | 'Declining';
  dataPoints: { date: string; value: number }[];
  relatedArticles: string[];
  relatedIdeas: string[];
  tags: string[];
  prediction?: string;
  industry: string[];
}

export interface KnowledgeStats {
  totalArticles: number;
  totalTrends: number;
  totalCategories: number;
  totalContributors: number;
  weeklyGrowth: number;
  monthlyReads: number;
}

export interface Contributor {
  id: string;
  name: string;
  avatar: string;
  role: string;
  articlesCount: number;
  totalViews: number;
  verified: boolean;
}

// Mock Data
export const mockStats: KnowledgeStats = {
  totalArticles: 1247,
  totalTrends: 89,
  totalCategories: 9,
  totalContributors: 342,
  weeklyGrowth: 12.5,
  monthlyReads: 45230,
};

export const mockArticles: Article[] = [
  {
    id: '1',
    title: 'The Future of AI Agents: From Reactive to Proactive Intelligence',
    slug: 'future-of-ai-agents',
    summary:
      'Exploring how AI agents are evolving from simple task executors to proactive problem solvers that anticipate user needs.',
    coverImage: 'https://images.unsplash.com/photo-1677442136019-21780ecad995?w=800',
    author: {
      id: 'u1',
      name: 'Dr. Sarah Chen',
      avatar: 'https://i.pravatar.cc/150?img=1',
      role: 'AI Research Lead',
      verified: true,
    },
    category: 'AI & Machine Learning',
    tags: ['AI Agents', 'Machine Learning', 'Automation', 'Future Tech'],
    level: 'Advanced',
    readTime: 12,
    publishedAt: new Date('2026-04-05'),
    stats: {
      views: 8542,
      likes: 423,
      comments: 67,
      bookmarks: 234,
    },
    relatedIdeas: ['idea-1', 'idea-2'],
    featured: true,
  },
  {
    id: '2',
    title: 'Decentralized Identity: Building Trust in Web3',
    slug: 'decentralized-identity-web3',
    summary:
      'How blockchain-based identity systems are revolutionizing digital trust and privacy in the decentralized web.',
    coverImage: 'https://images.unsplash.com/photo-1639762681485-074b7f938ba0?w=800',
    author: {
      id: 'u2',
      name: 'Alex Kumar',
      avatar: 'https://i.pravatar.cc/150?img=2',
      role: 'Blockchain Architect',
      verified: true,
    },
    category: 'Blockchain & Web3',
    tags: ['Web3', 'Identity', 'Privacy', 'Blockchain'],
    level: 'Intermediate',
    readTime: 8,
    publishedAt: new Date('2026-04-03'),
    stats: {
      views: 5234,
      likes: 312,
      comments: 45,
      bookmarks: 178,
    },
    relatedIdeas: ['idea-3'],
    featured: true,
  },
  {
    id: '3',
    title: 'IoT Security: Protecting the Connected World',
    slug: 'iot-security-best-practices',
    summary:
      'Essential security practices for IoT devices and networks in an increasingly connected ecosystem.',
    coverImage: 'https://images.unsplash.com/photo-1558346490-a72e53ae2d4f?w=800',
    author: {
      id: 'u3',
      name: 'Maria Rodriguez',
      avatar: 'https://i.pravatar.cc/150?img=3',
      role: 'IoT Security Expert',
      verified: true,
    },
    category: 'IoT & Hardware',
    tags: ['IoT', 'Security', 'Hardware', 'Best Practices'],
    level: 'Intermediate',
    readTime: 10,
    publishedAt: new Date('2026-04-01'),
    stats: {
      views: 4123,
      likes: 267,
      comments: 34,
      bookmarks: 145,
    },
    relatedIdeas: [],
    featured: false,
  },
  {
    id: '4',
    title: 'Sustainable Tech: Green Computing for a Better Tomorrow',
    slug: 'sustainable-tech-green-computing',
    summary:
      'How technology companies are reducing carbon footprint and building sustainable infrastructure.',
    coverImage: 'https://images.unsplash.com/photo-1473341304170-971dccb5ac1e?w=800',
    author: {
      id: 'u4',
      name: 'James Wilson',
      avatar: 'https://i.pravatar.cc/150?img=4',
      role: 'Sustainability Consultant',
      verified: false,
    },
    category: 'Sustainability',
    tags: ['Green Tech', 'Sustainability', 'Environment', 'Innovation'],
    level: 'Beginner',
    readTime: 6,
    publishedAt: new Date('2026-03-30'),
    stats: {
      views: 3456,
      likes: 198,
      comments: 28,
      bookmarks: 112,
    },
    relatedIdeas: ['idea-4'],
    featured: false,
  },
  {
    id: '5',
    title: 'HealthTech Revolution: AI in Medical Diagnosis',
    slug: 'healthtech-ai-diagnosis',
    summary:
      'Exploring how artificial intelligence is transforming medical diagnosis and patient care.',
    coverImage: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800',
    author: {
      id: 'u5',
      name: 'Dr. Emily Zhang',
      avatar: 'https://i.pravatar.cc/150?img=5',
      role: 'Medical AI Researcher',
      verified: true,
    },
    category: 'HealthTech',
    tags: ['HealthTech', 'AI', 'Medical', 'Diagnosis'],
    level: 'Advanced',
    readTime: 15,
    publishedAt: new Date('2026-03-28'),
    stats: {
      views: 6789,
      likes: 445,
      comments: 89,
      bookmarks: 267,
    },
    relatedIdeas: ['idea-5', 'idea-6'],
    featured: true,
  },
  {
    id: '6',
    title: 'Product Design Thinking: From Idea to Market',
    slug: 'product-design-thinking',
    summary:
      'A comprehensive guide to design thinking methodology and its application in product development.',
    coverImage: 'https://images.unsplash.com/photo-1581291518633-83b4ebd1d83e?w=800',
    author: {
      id: 'u6',
      name: 'Lisa Anderson',
      avatar: 'https://i.pravatar.cc/150?img=6',
      role: 'Product Designer',
      verified: true,
    },
    category: 'Product Design',
    tags: ['Design Thinking', 'UX', 'Product', 'Innovation'],
    level: 'Beginner',
    readTime: 7,
    publishedAt: new Date('2026-03-25'),
    stats: {
      views: 5678,
      likes: 334,
      comments: 56,
      bookmarks: 223,
    },
    relatedIdeas: [],
    featured: false,
  },
];

export const mockTrends: Trend[] = [
  {
    id: 't1',
    name: 'Generative AI',
    category: 'AI & Machine Learning',
    description:
      'Explosive growth in generative AI applications across text, image, video, and code generation.',
    growthRate: 245,
    momentum: 'Rising',
    dataPoints: [
      { date: '2026-01', value: 45 },
      { date: '2026-02', value: 67 },
      { date: '2026-03', value: 89 },
      { date: '2026-04', value: 98 },
    ],
    relatedArticles: ['1', '5'],
    relatedIdeas: ['idea-1', 'idea-2'],
    tags: ['AI', 'Generative', 'LLM', 'ChatGPT'],
    prediction: 'Expected to reach mainstream adoption by Q3 2026',
    industry: ['Tech', 'Media', 'Education'],
  },
  {
    id: 't2',
    name: 'Quantum Computing',
    category: 'Research & Innovation',
    description:
      'Quantum computers moving from research labs to practical applications in cryptography and optimization.',
    growthRate: 78,
    momentum: 'Rising',
    dataPoints: [
      { date: '2026-01', value: 23 },
      { date: '2026-02', value: 34 },
      { date: '2026-03', value: 45 },
      { date: '2026-04', value: 56 },
    ],
    relatedArticles: [],
    relatedIdeas: ['idea-7'],
    tags: ['Quantum', 'Computing', 'Research'],
    prediction: 'Commercial applications expected by 2027',
    industry: ['Finance', 'Pharma', 'Security'],
  },
  {
    id: 't3',
    name: 'Edge Computing',
    category: 'Cloud & DevOps',
    description:
      'Processing data closer to the source for reduced latency and improved privacy.',
    growthRate: 56,
    momentum: 'Stable',
    dataPoints: [
      { date: '2026-01', value: 56 },
      { date: '2026-02', value: 61 },
      { date: '2026-03', value: 64 },
      { date: '2026-04', value: 67 },
    ],
    relatedArticles: ['3'],
    relatedIdeas: [],
    tags: ['Edge', 'Cloud', 'IoT'],
    industry: ['IoT', 'Telecom', 'Manufacturing'],
  },
  {
    id: 't4',
    name: 'Sustainable Tech',
    category: 'Sustainability',
    description:
      'Green technology initiatives focusing on carbon-neutral computing and renewable energy.',
    growthRate: 92,
    momentum: 'Rising',
    dataPoints: [
      { date: '2026-01', value: 34 },
      { date: '2026-02', value: 48 },
      { date: '2026-03', value: 62 },
      { date: '2026-04', value: 78 },
    ],
    relatedArticles: ['4'],
    relatedIdeas: ['idea-4'],
    tags: ['Green Tech', 'Sustainability', 'Climate'],
    prediction: 'Will become mandatory for enterprise by 2028',
    industry: ['Energy', 'Tech', 'Manufacturing'],
  },
  {
    id: 't5',
    name: 'Web3 & DeFi',
    category: 'Blockchain & Web3',
    description:
      'Decentralized finance and Web3 applications reshaping traditional financial systems.',
    growthRate: 34,
    momentum: 'Stable',
    dataPoints: [
      { date: '2026-01', value: 67 },
      { date: '2026-02', value: 71 },
      { date: '2026-03', value: 73 },
      { date: '2026-04', value: 75 },
    ],
    relatedArticles: ['2'],
    relatedIdeas: ['idea-3'],
    tags: ['Web3', 'DeFi', 'Blockchain'],
    industry: ['Finance', 'Tech', 'Gaming'],
  },
];

export const mockContributors: Contributor[] = [
  {
    id: 'u1',
    name: 'Dr. Sarah Chen',
    avatar: 'https://i.pravatar.cc/150?img=1',
    role: 'AI Research Lead',
    articlesCount: 23,
    totalViews: 145230,
    verified: true,
  },
  {
    id: 'u2',
    name: 'Alex Kumar',
    avatar: 'https://i.pravatar.cc/150?img=2',
    role: 'Blockchain Architect',
    articlesCount: 18,
    totalViews: 98450,
    verified: true,
  },
  {
    id: 'u3',
    name: 'Maria Rodriguez',
    avatar: 'https://i.pravatar.cc/150?img=3',
    role: 'IoT Security Expert',
    articlesCount: 15,
    totalViews: 76340,
    verified: true,
  },
  {
    id: 'u5',
    name: 'Dr. Emily Zhang',
    avatar: 'https://i.pravatar.cc/150?img=5',
    role: 'Medical AI Researcher',
    articlesCount: 12,
    totalViews: 67890,
    verified: true,
  },
];