// community/layout.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Users,
  MessageSquare,
  Lightbulb,
  Compass,
  Bell,
  Search,
  Plus,
  ChevronRight,
  TrendingUp,
  Shield,
  Settings,
  Hash,
  Code,
  Palette
} from 'lucide-react';

type Space = {
  id: string;
  slug: string;
  name: string;
  icon: React.ElementType;
  memberCount: number;
  isJoined: boolean;
};

const MOCK_SPACES: Space[] = [
  {
    id: '1',
    slug: 'general',
    name: 'General Discussion',
    icon: MessageSquare,
    memberCount: 15000,
    isJoined: true
  },
  {
    id: '2',
    slug: 'dev',
    name: 'Development',
    icon: Code,
    memberCount: 8500,
    isJoined: true
  },
  {
    id: '3',
    slug: 'design',
    name: 'Design Showcase',
    icon: Palette,
    memberCount: 12000,
    isJoined: false
  }
];

const MOCK_STATS = { activeToday: 2345 };

const NAV = [
  { label: 'Hub', href: '/platform/community', icon: Home },
  { label: 'Spaces', href: '/platform/community/spaces', icon: Compass },
  { label: 'Discussions', href: '/platform/community/discussions', icon: MessageSquare },
  { label: 'Members', href: '/platform/community/members', icon: Users },
  { label: 'Ideas', href: '/platform/community/ideas', icon: Lightbulb },
  { label: 'Trending', href: '/platform/community/trending', icon: TrendingUp }
];

const MY_SPACES = MOCK_SPACES.filter(s => s.isJoined);

export default function CommunityLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <div className="flex h-screen bg-[#0c0c0e] text-gray-300 overflow-hidden">

      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 flex flex-col border-r border-white/10 bg-[#141419]">

        {/* Brand */}
        <div className="h-16 flex items-center gap-3 px-5 border-b border-white/10">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-purple-600/30 to-indigo-500/30 flex items-center justify-center text-sm font-bold text-purple-400">
            C
          </div>
          <span className="font-semibold text-white">Community</span>
          <span className="ml-auto text-xs bg-purple-600/30 text-purple-400 px-2 py-0.5 rounded-full">
            Beta
          </span>
        </div>

        {/* Search */}
        <div className="px-3 py-3 border-b border-white/10">
          <button
            onClick={() => setSearchOpen(true)}
            className="w-full flex items-center gap-2 px-3 py-2 rounded-lg bg-[#1e1e24] text-gray-400 text-sm hover:bg-[#2a2a33] transition-colors"
          >
            <Search size={14} className="text-gray-500" />
            <span>Search community...</span>
            <kbd className="ml-auto text-xs bg-[#2a2a33] px-1.5 py-0.5 rounded">⌘K</kbd>
          </button>
        </div>

        {/* Navigation */}
        <nav className="px-3 py-3 space-y-0.5">
          {NAV.map(({ label, href, icon: Icon }) => {
            const active = pathname === href;

            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                  active
                    ? 'bg-purple-600/20 text-purple-400 font-medium'
                    : 'text-gray-400 hover:text-gray-200 hover:bg-[#1e1e24]'
                }`}
              >
                <Icon size={16} className={active ? 'text-purple-400' : 'text-gray-500'} />
                {label}

                {active && (
                  <ChevronRight size={12} className="ml-auto text-purple-400" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* My Spaces */}
        <div className="px-3 py-3 border-t border-white/10 flex-1 overflow-y-auto">

          <div className="flex items-center justify-between mb-2 px-1">
            <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              My Spaces
            </span>

            <button className="text-gray-500 hover:text-gray-300 transition-colors">
              <Plus size={14} />
            </button>
          </div>

          <div className="space-y-0.5">
            {MY_SPACES.map(space => {
              const Icon = space.icon;

              return (
                <Link
                  key={space.id}
                  href={`/community/${space.slug}`}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-gray-400 hover:text-gray-200 hover:bg-[#1e1e24] transition-colors"
                >
                  <Icon size={16} className="text-gray-400" />

                  <span className="truncate">{space.name}</span>

                  <span className="ml-auto text-xs text-gray-600">
                    {(space.memberCount / 1000).toFixed(1)}k
                  </span>
                </Link>
              );
            })}
          </div>

        </div>

        {/* Footer */}
        <div className="px-3 py-3 border-t border-white/10 space-y-0.5">

          <Link
            href="/community/moderation"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-500 hover:text-gray-300 hover:bg-[#1e1e24] transition-colors"
          >
            <Shield size={15} className="text-gray-500" />
            Moderation
          </Link>

          <Link
            href="/community/settings"
            className="flex items-center gap-3 px-3 py-2 rounded-lg text-sm text-gray-500 hover:text-gray-300 hover:bg-[#1e1e24] transition-colors"
          >
            <Settings size={15} className="text-gray-500" />
            Settings
          </Link>

        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col overflow-hidden">

        {/* Top Bar */}
        <header className="h-16 flex-shrink-0 flex items-center justify-between px-6 bg-[#0c0c0e]/90 backdrop-blur-sm border-b border-white/10">

          <div className="flex items-center gap-2 text-sm text-gray-400">
            <Hash size={14} className="text-gray-500" />
            <span>community</span>
          </div>

          <div className="flex items-center gap-3">

            <div className="flex items-center gap-1.5 text-xs text-emerald-400">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {MOCK_STATS.activeToday.toLocaleString()} online
            </div>

            <button className="relative p-2 rounded-lg text-gray-400 hover:text-gray-200 hover1e1e24] transition-colors">
              <Bell size={18} />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-purple-500" />
            </button>

            <button className="flex items-center gap-2 px-4 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-colors">
              <Plus size={15} />
              New Post
            </button>

          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6">
          {children}
        </main>

      </div>
    </div>
  );
}
