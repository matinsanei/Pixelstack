'use client';

import {
  MapPin, Globe, Calendar, MessageSquare,
  Lightbulb, Users, ThumbsUp, CheckCircle,
  Flame, Github, Twitter, Linkedin,
} from 'lucide-react';

import { MOCK_PROFILE_USER, MOCK_ACTIVITY_GRID } from './_data/mock';
import { StatCard } from './_components/StatCard';
import { BadgeCard } from './_components/BadgeCard';
import { SkillBar } from './_components/SkillBar';
import { ActivityGrid } from './_components/ActivityGrid';

const SOCIAL_ICON_MAP = { Github, Twitter, Linkedin } as const;

const STAT_ITEMS = (stats: typeof MOCK_PROFILE_USER.stats) => [
  { label: 'Total Posts', value: stats.posts, icon: MessageSquare, color: 'bg-blue-500/20' },
  { label: 'Ideas Submitted', value: stats.ideas, icon: Lightbulb, color: 'bg-amber-500/20' },
  { label: 'Connections', value: stats.connections, icon: Users, color: 'bg-emerald-500/20' },
  { label: 'Upvotes Received', value: stats.upvotesReceived, icon: ThumbsUp, color: 'bg-violet-500/20' },
  { label: 'Solutions Accepted', value: stats.solutionsAccepted, icon: CheckCircle, color: 'bg-teal-500/20' },
  { label: 'Day Streak', value: stats.streakDays, icon: Flame, color: 'bg-orange-500/20' },
];

export default function ProfileOverviewPage() {
  const user = MOCK_PROFILE_USER;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pb-12">

      {/* Left */}
      <div className="lg:col-span-1 space-y-4">

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">About</h3>
          <p className="text-sm text-gray-300 leading-relaxed">{user.bio}</p>

          <div className="space-y-2 pt-2 border-t border-gray-800">
            {user.location && (
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <MapPin size={14} className="text-gray-600 flex-shrink-0" />
                {user.location}
              </div>
            )}

            {user.website && (
              <div className="flex items-center gap-2 text-sm">
                <Globe size={14} className="text-gray-600 flex-shrink-0" />
                <a
                  href={user.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-violet-400 hover:underline truncate"
                >
                  {user.website.replace('https://', '')}
                </a>
              </div>
            )}

            <div className="flex items-center gap-2 text-sm text-gray-400">
              <Calendar size={14} className="text-gray-600 flex-shrink-0" />
              Joined{' '}
              {new Date(user.joinedAt).toLocaleDateString('en-US', {
                month: 'long',
                year: 'numeric',
              })}
            </div>
          </div>

          {user.socialLinks.length > 0 && (
            <div className="flex items-center gap-2 pt-2 border-t border-gray-800">
              {user.socialLinks.map(link => {
                const Icon = SOCIAL_ICON_MAP[link.icon as keyof typeof SOCIAL_ICON_MAP];
                if (!Icon) return null;

                return (
                  <a
                    key={link.platform}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-9 h-9 rounded-lg bg-gray-800 hover:bg-gray-700 border border-gray-700 flex items-center justify-center text-gray-400 hover:text-white transition-colors"
                  >
                    <Icon size={16} />
                  </a>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Skills</h3>
          <div className="space-y-4">
            {user.skills.map(skill => (
              <SkillBar key={skill.id} skill={skill} />
            ))}
          </div>
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Badges</h3>
          <div className="flex flex-wrap gap-2">
            {user.badges.map(badge => (
              <BadgeCard key={badge.id} badge={badge} size="sm" />
            ))}
          </div>
        </div>
      </div>

      {/* Right */}
      <div className="lg:col-span-2 space-y-6">

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {STAT_ITEMS(user.stats).map(item => (
            <StatCard key={item.label} {...item} />
          ))}
        </div>

        {/* Activity Grid */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 overflow-hidden">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">
            Activity
          </h3>
          <ActivityGrid data={MOCK_ACTIVITY_GRID} />
        </div>

        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">
            All Badges
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {user.badges.map(badge => (
              <BadgeCard key={badge.id} badge={badge} size="md" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
