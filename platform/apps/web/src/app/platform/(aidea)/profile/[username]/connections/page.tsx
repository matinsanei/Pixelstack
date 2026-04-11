// profile/[username]/connections/page.tsx
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { Search, UserPlus, UserCheck, Users } from 'lucide-react';
import { MOCK_CONNECTIONS } from '../_data/mock';
import type { Connection } from '../_components/types';

const SORT_OPTIONS = [
  { value: 'reputation', label: 'Reputation' },
  { value: 'name', label: 'Name' },
  { value: 'recent', label: 'Recently Joined' },
  { value: 'mutual', label: 'Mutual Connections' },
];

function ConnectionCard({ connection }: { connection: Connection }) {
  const [following, setFollowing] = useState(connection.isFollowing);

  const statusColor = {
    online: 'bg-emerald-400',
    away: 'bg-amber-400',
    offline: 'bg-gray-600',
  }[connection.status];

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex items-start gap-4 hover:border-gray-700 transition-colors">
      <Link href={`/profile/${connection.username}`} className="relative flex-shrink-0">
        <img
          src={connection.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${connection.name}&backgroundColor=4c1d95&textColor=ffffff`}
          alt={connection.name}
          className="w-12 h-12 rounded-xl"
        />
        <span className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-gray-900 ${statusColor}`} />
      </Link>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <Link href={`/profile/${connection.username}`}
              className="text-sm font-semibold text-white hover:text-violet-300 transition-colors truncate block">
              {connection.name}
            </Link>
            <p className="text-xs text-gray-500 truncate">@{connection.username} · {connection.role}</p>
          </div>
          <button
            onClick={() => setFollowing(v => !v)}
            className={`flex-shrink-0 flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              following
                ? 'border-gray-700 text-gray-400 hover:border-gray-500'
                : 'border-violet-500/50 text-violet-400 hover:bg-violet-500/10'
            }`}
          >
            {following ? <UserCheck size={13} /> : <UserPlus size={13} />}
            {following ? 'Following' : 'Follow'}
          </button>
        </div>

        <div className="flex items-center gap-4 mt-2 text-xs text-gray-600">
          <span className="text-violet-400 font-medium">{connection.reputation.toLocaleString()} rep</span>
          <span>{connection.mutualConnections} mutual</span>
        </div>
      </div>
    </div>
  );
}

export default function ConnectionsPage() {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('reputation');
  const [filter, setFilter] = useState<'all' | 'following' | 'not_following'>('all');

  const filtered = useMemo(() => {
    let list = [...MOCK_CONNECTIONS];

    if (query) {
      const q = query.toLowerCase();
      list = list.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.username.toLowerCase().includes(q) ||
        c.role.toLowerCase().includes(q)
      );
    }

    if (filter === 'following') list = list.filter(c => c.isFollowing);
    if (filter === 'not_following') list = list.filter(c => !c.isFollowing);

    list.sort((a, b) => {
      if (sort === 'reputation') return b.reputation - a.reputation;
      if (sort === 'name') return a.name.localeCompare(b.name);
      if (sort === 'recent') return new Date(b.joinedAt).getTime() - new Date(a.joinedAt).getTime();
      if (sort === 'mutual') return b.mutualConnections - a.mutualConnections;
      return 0;
    });

    return list;
  }, [query, sort, filter]);

  return (
    <div className="pb-12 space-y-6">

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Connections</h2>
          <p className="text-sm text-gray-500">{MOCK_CONNECTIONS.length} total connections</p>
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search connections..."
            className="w-full pl-9 pr-4 py-2.5 bg-gray-900 border border-gray-800 rounded-xl text-sm text-white placeholder-gray-600 focus:outline-none focus:border-violet-500/50 transition-colors"
          />
        </div>

        <div className="flex items-center gap-2">
          {(['all', 'following', 'not_following'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                filter === f
                  ? 'bg-violet-600 border-violet-600 text-white'
                  : 'border-gray-800 text-gray-400 hover:border-gray-600'
              }`}
            >
              {f === 'all' ? 'All' : f === 'following' ? 'Following' : 'Not Following'}
            </button>
          ))}
        </div>

        <select
          value={sort}
          onChange={e => setSort(e.target.value)}
          className="px-3 py-2 bg-gray-900 border border-gray-800 rounded-xl text-sm text-gray-300 focus:outline-none focus:border-violet-500/50"
        >
          {SORT_OPTIONS.map(o => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      </div>

      {/* List */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map(c => <ConnectionCard key={c.id} connection={c} />)}
        </div>
      ) : (
        <div className="text-center py-16 bg-gray-900 border border-gray-800 rounded-xl">
          <Users size={40} className="mx-auto text-gray-700 mb-3" />
          <p className="text-gray-400 text-sm">No connections match your search</p>
        </div>
      )}
    </div>
  );
}
