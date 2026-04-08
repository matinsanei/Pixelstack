'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Search,
  Filter,
  TrendingUp,
  Users,
  MessageSquare,
  Compass,
  Star,
  Check,
  Shield,
  Lock,
  Cpu,
  Atom,
  Sprout,
  Globe,
  Dna,
  Grid,
  List,
} from 'lucide-react';

// ---- تعریف Mock Data به صورت موقتی ----
type Space = {
  id: number;
  slug: string;
  // به جای اموجی، یک کلید نمادین برای آیکن
  icon: string;
  name: string;
  description: string;
  memberCount: number;
  postCount: number;
  tags: string[];
  isFeatured: boolean;
  isJoined: boolean;
};

// مپ کردن کلید آیکن‌ها به Lucide React icons
const spaceIconMap: Record<string, React.ElementType> = {
  ai: Cpu,
  web3: Globe,
  quantum: Atom,
  sustainable: Sprout,
  security: Lock,
  bio: Dna,
};

const getSpaceIcon = (key: string): React.ElementType => {
  // fallback عمومی اگر کلید شناخته نشد
  return spaceIconMap[key] ?? Shield;
};

const MOCK_SPACES: Space[] = [
  {
    id: 1,
    slug: 'ai-ethics',
    icon: 'ai',
    name: 'AI Ethics',
    description:
      'Discussing the ethical implications of artificial intelligence and its impact on society.',
    memberCount: 1250,
    postCount: 340,
    tags: ['AI', 'Ethics', 'Society'],
    isFeatured: true,
    isJoined: false,
  },
  {
    id: 2,
    slug: 'web3-dev',
    icon: 'web3',
    name: 'Web3 Development',
    description: 'A space for developers building on decentralized technologies.',
    memberCount: 5800,
    postCount: 1200,
    tags: ['Web3', 'Blockchain', 'DeFi', 'Dev'],
    isFeatured: false,
    isJoined: true,
  },
  {
    id: 3,
    slug: 'quantum-computing',
    icon: 'quantum',
    name: 'Quantum Computing',
    description: 'Exploring the frontiers of quantum computing and its potential applications.',
    memberCount: 850,
    postCount: 210,
    tags: ['Quantum', 'Physics', 'Computation'],
    isFeatured: false,
    isJoined: false,
  },
  {
    id: 4,
    slug: 'sustainable-tech',
    icon: 'sustainable',
    name: 'Sustainable Tech',
    description: 'Innovations and discussions on technology for a sustainable future.',
    memberCount: 2100,
    postCount: 550,
    tags: ['Sustainability', 'GreenTech', 'Environment'],
    isFeatured: true,
    isJoined: true,
  },
  {
    id: 5,
    slug: 'cybersecurity-experts',
    icon: 'security',
    name: 'Cybersecurity Experts',
    description: 'Sharing insights, news, and best practices in cybersecurity.',
    memberCount: 3500,
    postCount: 950,
    tags: ['Security', 'Cyber', 'Privacy'],
    isFeatured: false,
    isJoined: false,
  },
  {
    id: 6,
    slug: 'biohacking-lab',
    icon: 'bio',
    name: 'Biohacking Lab',
    description: 'The intersection of biology, technology, and self-optimization.',
    memberCount: 1800,
    postCount: 420,
    tags: ['Biohacking', 'Health', 'Optimization'],
    isFeatured: false,
    isJoined: true,
  },
];
// ---- پایان Mock Data ----

// ─── Space Card (Grid View) ───────────────────────────────────
function SpaceCardGrid({ space }: { space: Space }) {
  const Icon = getSpaceIcon(space.icon);

  return (
    <Link
      href={`/community/${space.slug}`}
      className="bg-[#141419] border border-gray-800 rounded-xl p-6 hover:border-violet-500/50 transition-all group"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="w-12 h-12 rounded-lg bg-gray-800/60 flex items-center justify-center">
          <Icon size={22} className="text-violet-300" />
        </div>
        <div className="flex flex-col items-end gap-1">
          {space.isFeatured && (
            <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-1 rounded-full font-medium inline-flex items-center gap-1">
              <Star size={12} /> Featured
            </span>
          )}
          {space.isJoined && (
            <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-1 rounded-full font-medium inline-flex items-center gap-1">
              <Check size={12} /> Joined
            </span>
          )}
        </div>
      </div>

      <h3 className="font-bold text-white text-lg group-hover:text-violet-300 transition-colors mb-2">
        {space.name}
      </h3>
      <p className="text-sm text-gray-400 line-clamp-2 mb-4">{space.description}</p>

      <div className="flex items-center gap-4 text-xs text-gray-500 mb-4">
        <span className="flex items-center gap-1">
          <Users size={14} /> {space.memberCount.toLocaleString()}
        </span>
        <span className="flex items-center gap-1">
          <MessageSquare size={14} /> {space.postCount.toLocaleString()}
        </span>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {space.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="text-xs bg-gray-800 text-gray-400 px-2 py-1 rounded">
            {tag}
          </span>
        ))}
      </div>
    </Link>
  );
}

// ─── Space Row (List View) ────────────────────────────────────
function SpaceRowList({ space }: { space: Space }) {
  const Icon = getSpaceIcon(space.icon);

  return (
    <Link
      href={`/community/${space.slug}`}
      className="flex items-center gap-4 p-4 rounded-xl hover:bg-gray-800/60 transition-colors group"
    >
      <div className="w-10 h-10 rounded-lg bg-gray-800/60 flex items-center justify-center flex-shrink-0">
        <Icon size={18} className="text-violet-300" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <h3 className="font-semibold text-white group-hover:text-violet-300 transition-colors">
            {space.name}
          </h3>
          {space.isFeatured && <Star size={14} className="text-amber-400" />}
          {space.isJoined && (
            <span className="text-xs text-emerald-400 inline-flex items-center gap-1">
              <Check size={14} /> Joined
            </span>
          )}
        </div>
        <p className="text-sm text-gray-400 truncate">{space.description}</p>
      </div>

      <div className="flex items-center gap-6 text-sm text-gray-500">
        <span className="flex items-center gap-1">
          <Users size={16} /> {space.memberCount.toLocaleString()}
        </span>
        <span className="flex items-center gap-1">
          <MessageSquare size={16} /> {space.postCount.toLocaleString()}
        </span>
      </div>
    </Link>
  );
}

// ─── Page ─────────────────────────────────────────────────────
export default function SpacesPage() {
  const [view, setView] = useState<'grid' | 'list'>('grid');
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'joined' | 'featured'>('all');

  const filtered = MOCK_SPACES.filter((s) => {
    const matchSearch =
      s.name.toLowerCase().includes(search.toLowerCase()) ||
      s.description.toLowerCase().includes(search.toLowerCase());
    const matchFilter =
      filter === 'all' || (filter === 'joined' && s.isJoined) || (filter === 'featured' && s.isFeatured);
    return matchSearch && matchFilter;
  });

  return (
    <div className="font-sans antialiased text-gray-300 bg-[#0c0c0e] min-h-screen px-6 py-8 space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <Compass size={20} className="text-violet-400" />
          <h1 className="text-2xl font-bold text-white">Explore Spaces</h1>
        </div>
        <p className="text-gray-400">Join specialized communities and connect with like-minded innovators</p>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            type="text"
            placeholder="Search spaces..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#141419] border border-gray-800 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-violet-500/50"
          />
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              filter === 'all' ? 'bg-violet-600 text-white' : 'bg-[#141419] text-gray-400 hover:text-gray-200'
            }`}
          >
            All
          </button>
          <button
            onClick={() => setFilter('joined')}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              filter === 'joined' ? 'bg-violet-600 text-white' : 'bg-[#141419] text-gray-400 hover:text-gray-200'
            }`}
          >
            Joined
          </button>
          <button
            onClick={() => setFilter('featured')}
            className={`px-4 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              filter === 'featured' ? 'bg-violet-600 text-white' : 'bg-[#141419] text-gray-400 hover:text-gray-200'
            }`}
          >
            Featured
          </button>
        </div>

        {/* View Toggle */}
        <div className="flex items-center gap-1 bg-[#141419] rounded-lg p-1">
          <button
            onClick={() => setView('grid')}
            className={`p-2 rounded transition-colors ${
              view === 'grid' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <Grid size={18} />
          </button>
          <button
            onClick={() => setView('list')}
            className={`p-2 rounded transition-colors ${
              view === 'list' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
            }`}
          >
            <List size={18} />
          </button>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-400">
          {filtered.length} {filtered.length === 1 ? 'space' : 'spaces'} found
        </p>
      </div>

      {/* Spaces Grid/List */}
      {view === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((space) => (
            <SpaceCardGrid key={space.id} space={space} />
          ))}
        </div>
      ) : (
        <div className="bg-[#141419] border border-gray-800 rounded-xl divide-y divide-gray-800">
          {filtered.map((space) => (
            <SpaceRowList key={space.id} space={space} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {filtered.length === 0 && (
        <div className="text-center py-16">
          <Compass size={48} className="mx-auto text-gray-700 mb-4" />
          <p className="text-gray-400 mb-2">No spaces found</p>
          <p className="text-sm text-gray-600">Try adjusting your search or filters</p>
        </div>
      )}
    </div>
  );
}
