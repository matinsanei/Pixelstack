// app/platform/workspace/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Plus, Search, Filter, LayoutGrid, List,
  Users, Lightbulb, TrendingUp, MoreHorizontal,
  CheckCircle2, Clock, Archive, Sparkles, Crown,
} from 'lucide-react';
import { MOCK_WORKSPACES } from './_components/mock-data';
import { WorkspaceIcon } from './_components/WorkspaceIcon';
import { MemberAvatar } from './_components/MemberAvatar';
import type { Workspace, WorkspaceStatus } from './_components/types';

const FILTER_TABS: { label: string; value: WorkspaceStatus | 'all' }[] = [
  { label: 'All',      value: 'all' },
  { label: 'Active',   value: 'active' },
  { label: 'Archived', value: 'archived' },
  { label: 'Draft',    value: 'draft' },
];

const PLAN_BADGE: Record<string, { label: string; className: string }> = {
  enterprise: { label: 'Enterprise', className: 'bg-violet-500/15 text-violet-400 border border-violet-500/30' },
  pro:        { label: 'Pro',        className: 'bg-blue-500/15 text-blue-400 border border-blue-500/30' },
  free:       { label: 'Free',       className: 'bg-gray-800 text-gray-400 border border-gray-700' },
};

function WorkspaceCard({ workspace }: { workspace: Workspace }) {
  const plan = PLAN_BADGE[workspace.plan];
  const completionWidth = `${workspace.stats.completionRate}%`;

  return (
    <Link href={`/platform/workspace/${workspace.id}`}>
      <div className="group bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 hover:bg-gray-900/80 transition-all duration-200 cursor-pointer">
        <div className="flex items-start justify-between mb-4">
          <div className="flex items-center gap-3">
            <WorkspaceIcon icon={workspace.icon} color={workspace.color} size="md" />
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-white font-semibold text-sm leading-tight">{workspace.name}</h3>
                {workspace.plan === 'enterprise' && (
                  <Crown size={12} className="text-violet-400" />
                )}
              </div>
              <p className="text-gray-500 text-xs mt-0.5">/{workspace.slug}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${plan.className}`}>
              {plan.label}
            </span>
            <button
              onClick={e => e.preventDefault()}
              className="opacity-0 group-hover:opacity-100 w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-all"
            >
              <MoreHorizontal size={14} />
            </button>
          </div>
        </div>

        <p className="text-gray-400 text-xs leading-relaxed mb-5 line-clamp-2">
          {workspace.description}
        </p>

        <div className="grid grid-cols-3 gap-3 mb-5">
          <div className="bg-gray-800/60 rounded-xl p-3 text-center">
            <p className="text-white font-bold text-lg">{workspace.stats.totalIdeas}</p>
            <p className="text-gray-500 text-xs mt-0.5">Ideas</p>
          </div>
          <div className="bg-gray-800/60 rounded-xl p-3 text-center">
            <p className="text-white font-bold text-lg">{workspace.stats.totalMembers}</p>
            <p className="text-gray-500 text-xs mt-0.5">Members</p>
          </div>
          <div className="bg-gray-800/60 rounded-xl p-3 text-center">
            <p className="text-white font-bold text-lg">{workspace.stats.completionRate}%</p>
            <p className="text-gray-500 text-xs mt-0.5">Done</p>
          </div>
        </div>

        <div className="mb-5">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-xs text-gray-500">Completion rate</span>
            <span className="text-xs text-gray-400 font-medium">{workspace.stats.completionRate}%</span>
          </div>
          <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{ width: completionWidth, backgroundColor: workspace.color }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex -space-x-2">
            {workspace.members.slice(0, 4).map(m => (
              <MemberAvatar key={m.id} name={m.name} avatar={m.avatar} size="xs" />
            ))}
            {workspace.members.length > 4 && (
              <div className="w-6 h-6 rounded-full bg-gray-800 border border-gray-700 flex items-center justify-center text-xs text-gray-400">
                +{workspace.members.length - 4}
              </div>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-gray-500">
            <Sparkles size={11} className="text-violet-400" />
            <span>{workspace.stats.aiGeneratedIdeas} AI ideas</span>
          </div>
        </div>
      </div>
    </Link>
  );
}

function WorkspaceRow({ workspace }: { workspace: Workspace }) {
  const plan = PLAN_BADGE[workspace.plan];

  return (
    <Link href={`/platform/workspace/${workspace.id}`}>
      <div className="group flex items-center gap-4 px-5 py-4 border-b border-gray-800/60 hover:bg-gray-900/60 transition-colors cursor-pointer">
        <WorkspaceIcon icon={workspace.icon} color={workspace.color} size="sm" />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-white text-sm font-medium">{workspace.name}</span>
            {workspace.plan === 'enterprise' && <Crown size={11} className="text-violet-400" />}
          </div>
          <p className="text-gray-500 text-xs truncate mt-0.5">{workspace.description}</p>
        </div>

        <span className={`text-xs px-2 py-0.5 rounded-full font-medium hidden md:inline-flex ${plan.className}`}>
          {plan.label}
        </span>

        <div className="hidden lg:flex items-center gap-6 text-xs text-gray-400">
          <span className="flex items-center gap-1.5">
            <Lightbulb size={12} className="text-gray-600" />
            {workspace.stats.totalIdeas}
          </span>
          <span className="flex items-center gap-1.5">
            <Users size={12} className="text-gray-600" />
            {workspace.stats.totalMembers}
          </span>
          <span className="flex items-center gap-1.5">
            <TrendingUp size={12} className="text-gray-600" />
            {workspace.stats.completionRate}%
          </span>
        </div>

        <div className="flex -space-x-1.5">
          {workspace.members.slice(0, 3).map(m => (
            <MemberAvatar key={m.id} name={m.name} avatar={m.avatar} size="xs" />
          ))}
        </div>

        <button
          onClick={e => e.preventDefault()}
          className="opacity-0 group-hover:opacity-100 w-7 h-7 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-all"
        >
          <MoreHorizontal size={14} />
        </button>
      </div>
    </Link>
  );
}

export default function WorkspacesPage() {
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState<WorkspaceStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const filtered = MOCK_WORKSPACES.filter(ws => {
    const matchSearch =
      ws.name.toLowerCase().includes(search.toLowerCase()) ||
      ws.description.toLowerCase().includes(search.toLowerCase());
    const matchFilter = activeFilter === 'all' || ws.status === activeFilter;
    return matchSearch && matchFilter;
  });

  const totalIdeas   = MOCK_WORKSPACES.reduce((s, w) => s + w.stats.totalIdeas, 0);
  const totalMembers = MOCK_WORKSPACES.reduce((s, w) => s + w.stats.totalMembers, 0);
  const totalAI      = MOCK_WORKSPACES.reduce((s, w) => s + w.stats.aiGeneratedIdeas, 0);

  return (
    <div className="min-h-screen bg-gray-950 text-white">
      <div className="max-w-7xl mx-auto px-6 py-10">

        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Workspaces</h1>
            <p className="text-gray-400 text-sm mt-1">
              Manage your idea workspaces and collaborate with your team.
            </p>
          </div>
          <button className="flex items-center gap-2 px-4 py-2.5 bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium rounded-xl transition-colors">
            <Plus size={16} />
            New Workspace
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[
            { label: 'Total Workspaces', value: MOCK_WORKSPACES.length, icon: LayoutGrid, color: '#7c3aed' },
            { label: 'Total Ideas',      value: totalIdeas,              icon: Lightbulb,  color: '#0ea5e9' },
            { label: 'AI-Generated',     value: totalAI,                 icon: Sparkles,   color: '#10b981' },
          ].map(item => (
            <div key={item.label} className="bg-gray-900 border border-gray-800 rounded-xl px-5 py-4 flex items-center gap-4">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ backgroundColor: `${item.color}20` }}>
                <item.icon size={18} style={{ color: item.color }} />
              </div>
              <div>
                <p className="text-xl font-bold text-white">{item.value}</p>
                <p className="text-xs text-gray-500">{item.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="flex items-center gap-3 mb-6">
          <div className="relative flex-1 max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              type="text"
              placeholder="Search workspaces..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              className="w-full bg-gray-900 border border-gray-800 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-gray-600 transition-colors"
            />
          </div>

          <div className="flex items-center bg-gray-900 border border-gray-800 rounded-xl p-1">
            {FILTER_TABS.map(tab => (
              <button
                key={tab.value}
                onClick={() => setActiveFilter(tab.value)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                  activeFilter === tab.value
                    ? 'bg-gray-800 text-white'
                    : 'text-gray-500 hover:text-gray-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center bg-gray-900 border border-gray-800 rounded-xl p-1 ml-auto">
            <button
              onClick={() => setViewMode('grid')}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                viewMode === 'grid' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              <LayoutGrid size={14} />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
                viewMode === 'list' ? 'bg-gray-800 text-white' : 'text-gray-500 hover:text-gray-300'
              }`}
            >
              <List size={14} />
            </button>
          </div>
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-center">
            <div className="w-14 h-14 rounded-2xl bg-gray-900 border border-gray-800 flex items-center justify-center mb-4">
              <Search size={24} className="text-gray-600" />
            </div>
            <p className="text-gray-400 font-medium">No workspaces found</p>
            <p className="text-gray-600 text-sm mt-1">Try adjusting your search or filters.</p>
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map(ws => <WorkspaceCard key={ws.id} workspace={ws} />)}
            <button className="border-2 border-dashed border-gray-800 rounded-2xl p-6 flex flex-col items-center justify-center gap-3 text-gray-600 hover:text-gray-400 hover:border-gray-700 transition-colors min-h-[280px]">
              <div className="w-10 h-10 rounded-xl bg-gray-900 flex items-center justify-center">
                <Plus size={20} />
              </div>
              <span className="text-sm font-medium">Create Workspace</span>
            </button>
          </div>
        ) : (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl overflow-hidden">
            <div className="flex items-center gap-4 px-5 py-3 border-b border-gray-800 bg-gray-900/80">
              <span className="flex-1 text-xs font-medium text-gray-500 uppercase tracking-wider">Workspace</span>
              <span className="hidden md:block text-xs font-medium text-gray-500 uppercase tracking-wider w-24">Plan</span>
              <span className="hidden lg:flex items-center gap-6 text-xs font-medium text-gray-500 uppercase tracking-wider">
                <span className="w-12 text-center">Ideas</span>
                <span className="w-16 text-center">Members</span>
                <span className="w-12 text-center">Done</span>
              </span>
              <span className="w-20" />
            </div>
            {filtered.map(ws => <WorkspaceRow key={ws.id} workspace={ws} />)}
          </div>
        )}
      </div>
    </div>
  );
}
