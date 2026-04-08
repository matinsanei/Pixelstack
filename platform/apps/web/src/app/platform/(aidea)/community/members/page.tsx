// community/members/page.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Search,
  TrendingUp,
  Users,
  Award,
  Crown,
  Medal,
  Star,
  Filter,
  Trophy,
  Flame,
  Lightbulb,
  Shield,
  Zap
} from 'lucide-react';

import { MOCK_MEMBERS, type Member } from '../_components/types';



/* Badge Icon Map (جایگزین emoji ها) */
const badgeIcons: Record<string, React.ElementType> = {
  trophy: Trophy,
  flame: Flame,
  idea: Lightbulb,
  shield: Shield,
  power: Zap
};



/* ─── Member Card ───────────────────────── */
function MemberCard({ member, rank }: { member: Member; rank: number }) {

  const statusColors: Record<string, string> = {
    online: 'bg-emerald-400',
    away: 'bg-amber-400',
    offline: 'bg-gray-600'
  };

  const rankIcons = [
    <Crown key="1" size={20} className="text-amber-400" />,
    <Medal key="2" size={20} className="text-gray-300" />,
    <Medal key="3" size={20} className="text-orange-400" />
  ];

  return (
    <div className="bg-[#141419] border border-white/10 rounded-xl p-6 hover:border-violet-500/50 transition-all duration-200">

      <div className="flex items-start gap-4">

        {/* Rank */}
        <div className="flex-shrink-0">
          {rank <= 3 ? (
            <div className="w-10 h-10 rounded-full bg-[#141419] flex items-center justify-center">
              {rankIcons[rank - 1]}
            </div>
          ) : (
            <div className="w-10 h-10 rounded-full bg-[#141419] flex items-center justify-center text-sm font-bold text-gray-400">
              #{rank}
            </div>
          )}
        </div>


        {/* Avatar */}
        <div className="relative flex-shrink-0">
          <img
            src={member.avatar ?? `https://api.dicebear.com/7.x/initials/svg?seed=${member.name}`}
            alt={member.name}
            className="w-16 h-16 rounded-full"
          />

          <span
            className={`absolute bottom-0 right-0 w-4 h-4 rounded-full border-2 border-[#141419] ${statusColors[member.status]}`}
          />
        </div>


        {/* Info */}
        <div className="flex-1 min-w-0">

          <Link
            href={`/community/members/${member.username}`}
            className="font-semibold text-white hover:text-purple-300 transition-colors"
          >
            {member.name}
          </Link>

          <p className="text-sm text-gray-500">@{member.username}</p>

          {member.bio && (
            <p className="text-sm text-gray-400 mt-2 line-clamp-2">
              {member.bio}
            </p>
          )}


          {/* Stats */}
          <div className="flex items-center gap-4 mt-3 text-xs text-gray-500">

            <span className="flex items-center gap-1">
              <Star size={14} className="text-purple-400" />
              {member.reputation.toLocaleString()} rep
            </span>

            <span>{member.stats.posts} posts</span>

            <span>{member.stats.replies} replies</span>

          </div>


          {/* Badges */}
          {member.badges && member.badges.length > 0 && (
            <div className="flex items-center gap-2 mt-3">

              {member.badges.slice(0, 3).map(badge => {

                const Icon = badgeIcons[badge.icon] ?? Award;

                return (
                  <span
                    key={badge.id}
                    className="text-violet-400"
                    title={badge.name}
                  >
                    <Icon size={16} />
                  </span>
                );
              })}

              {member.badges.length > 3 && (
                <span className="text-xs text-gray-600">
                  +{member.badges.length - 3} more
                </span>
              )}

            </div>
          )}

        </div>

      </div>

    </div>
  );
}



/* ─── Stat Card ───────────────────────── */
function StatCard({
  label,
  value,
  icon: Icon,
  color
}: {
  label: string
  value: string
  icon: React.ElementType
  color: string
}) {

  return (
    <div className="bg-[#141419] border border-white/10 rounded-xl p-5 flex items-center gap-4">

      <div className={`p-3 rounded-lg ${color.replace('600', '300')}`}>
        <Icon size={20} className="text-white" />
      </div>

      <div>
        <p className="text-2xl font-bold text-white">{value}</p>
        <p className="text-sm text-gray-400">{label}</p>
      </div>

    </div>
  );
}



/* ─── Page ───────────────────────── */
export default function MembersPage() {

  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] =
    useState<'reputation' | 'posts' | 'recent'>('reputation');



  const sorted = [...MOCK_MEMBERS].sort((a, b) => {

    if (sortBy === 'reputation')
      return b.reputation - a.reputation;

    if (sortBy === 'posts')
      return b.stats.posts - a.stats.posts;

    return new Date(b.joinedAt).getTime()
      - new Date(a.joinedAt).getTime();
  });



  const filtered = sorted.filter(m =>
    m.name.toLowerCase().includes(search.toLowerCase()) ||
    m.username.toLowerCase().includes(search.toLowerCase())
  );



  const totalMembers = MOCK_MEMBERS.length;

  const onlineMembers =
    MOCK_MEMBERS.filter(m => m.status === 'online').length;

  const totalReputation =
    MOCK_MEMBERS.reduce((sum, m) => sum + m.reputation, 0);



  return (
    <div className="max-w-7xl mx-auto px-6 py-8 space-y-8 bg-[#0c0c0e] text-gray-300">


      {/* Header */}
      <div>

        <div className="flex items-center gap-2 mb-3">

          <Users size={20} className="text-purple-400" />

          <h1 className="text-2xl font-bold text-white">
            Community Members
          </h1>

        </div>

        <p className="text-gray-400">
          Meet the innovators shaping our community
        </p>

      </div>



      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">

        <StatCard
          label="Total Members"
          value={totalMembers.toLocaleString()}
          icon={Users}
          color="bg-violet-600"
        />

        <StatCard
          label="Online Now"
          value={onlineMembers.toLocaleString()}
          icon={TrendingUp}
          color="bg-emerald-600"
        />

        <StatCard
          label="Total Reputation"
          value={totalReputation.toLocaleString()}
          icon={Award}
          color="bg-amber-600"
        />

      </div>



      {/* Controls */}
      <div className="flex flex-col sm:flex-row gap-4">

        <div className="relative flex-1">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500"
          />

          <input
            type="text"
            placeholder="Search members..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#141419] border border-white/10 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-purple-500/50"
          />

        </div>



        <div className="flex items-center gap-2">

          <Filter size={18} className="text-gray-500" />

          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as any)}
            className="px-4 py-2.5 bg-[#141419] border border-white/10 rounded-lg text-sm text-white focus:outline-none focus:border-purple-500/50"
          >

            <option value="reputation">Top Reputation</option>
            <option value="posts">Most Posts</option>
            <option value="recent">Recently Joined</option>

          </select>

        </div>

      </div>



      {/* Results */}
      <div className="flex items-center justify-between">

        <p className="text-sm text-gray-400">
          {filtered.length} {filtered.length === 1 ? 'member' : 'members'} found
        </p>

      </div>



      {/* Members */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {filtered.map((member, idx) => (
          <MemberCard
            key={member.id}
            member={member}
            rank={idx + 1}
          />
        ))}

      </div>



      {/* Empty */}
      {filtered.length === 0 && (

        <div className="text-center py-16">

          <Users size={48} className="mx-auto text-gray-700 mb-4" />

          <p className="text-gray-400 mb-2">
            No members found
          </p>

          <p className="text-sm text-gray-600">
            Try adjusting your search
          </p>

        </div>

      )}

    </div>
  );
}
