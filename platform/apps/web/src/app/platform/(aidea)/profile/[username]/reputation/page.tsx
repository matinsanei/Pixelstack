// profile/[username]/reputation/page.tsx
'use client';

import { useMemo } from 'react';
import {
  ThumbsUp, CheckCircle, Lightbulb, Award,
  Flame, Users, TrendingUp, Info,
} from 'lucide-react';
import {
  MOCK_PROFILE_USER,
  MOCK_REPUTATION_EVENTS,
  REPUTATION_LEVELS,
} from '../_data/mock';
import type { ReputationEvent } from '../_components/types';

const EVENT_CONFIG: Record<
  ReputationEvent['type'],
  { label: string; icon: React.ElementType; color: string }
> = {
  post_upvote: { label: 'Post Upvoted', icon: ThumbsUp, color: 'text-blue-400 bg-blue-500/10' },
  solution_accepted: { label: 'Solution Accepted', icon: CheckCircle, color: 'text-emerald-400 bg-emerald-500/10' },
  idea_approved: { label: 'Idea Approved', icon: Lightbulb, color: 'text-amber-400 bg-amber-500/10' },
  badge_earned: { label: 'Badge Earned', icon: Award, color: 'text-violet-400 bg-violet-500/10' },
  streak: { label: 'Streak Bonus', icon: Flame, color: 'text-orange-400 bg-orange-500/10' },
  referral: { label: 'Referral Bonus', icon: Users, color: 'text-teal-400 bg-teal-500/10' },
};

function EventRow({ event }: { event: ReputationEvent }) {
  const cfg = EVENT_CONFIG[event.type];
  const Icon = cfg.icon;

  return (
    <div className="flex items-center gap-3 py-3 border-b border-gray-800 last:border-0">
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 ${cfg.color}`}>
        <Icon size={16} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-white leading-tight">
          {event.meta?.postTitle ?? event.meta?.badgeName ?? cfg.label}
        </p>
        <p className="text-xs text-gray-500 mt-0.5">
          {cfg.label} · {new Date(event.createdAt).toLocaleDateString('en-US', {
            month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
          })}
        </p>
      </div>
      <span className={`text-sm font-bold flex-shrink-0 ${event.points > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
        +{event.points}
      </span>
    </div>
  );
}

function LevelProgress({ reputation, level }: { reputation: number; level: number }) {
  const currentLevel = REPUTATION_LEVELS.find(l => l.level === level) ?? REPUTATION_LEVELS[0];
  const nextLevel = REPUTATION_LEVELS.find(l => l.level === level + 1);

  const progress = nextLevel
    ? ((reputation - currentLevel.minPoints) / (nextLevel.minPoints - currentLevel.minPoints)) * 100
    : 100;

  const pointsToNext = nextLevel ? nextLevel.minPoints - reputation : 0;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm text-gray-500">Current Level</p>
          <h3 className="text-2xl font-bold text-white mt-0.5">
            Level {currentLevel.level} · {currentLevel.title}
          </h3>
        </div>
        <div className="text-right">
          <p className="text-3xl font-bold text-white">{reputation.toLocaleString()}</p>
          <p className="text-xs text-gray-500">total reputation</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{currentLevel.minPoints.toLocaleString()}</span>
          {nextLevel && <span>{nextLevel.minPoints.toLocaleString()}</span>}
        </div>
        <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${Math.min(progress, 100)}%`,
              backgroundColor: currentLevel.color,
            }}
          />
        </div>
        {nextLevel ? (
          <p className="text-xs text-gray-500">
            <span className="text-white font-medium">{pointsToNext.toLocaleString()}</span> points to Level {nextLevel.level} ({nextLevel.title})
          </p>
        ) : (
          <p className="text-xs text-amber-400 font-medium">Maximum level reached</p>
        )}
      </div>
    </div>
  );
}

function BreakdownChart({ events }: { events: ReputationEvent[] }) {
  const breakdown = useMemo(() => {
    const map: Record<string, { label: string; points: number; color: string }> = {};
    events.forEach(e => {
      if (!map[e.type]) {
        map[e.type] = {
          label: EVENT_CONFIG[e.type].label,
          points: 0,
          color: EVENT_CONFIG[e.type].color.split(' ')[0],
        };
      }
      map[e.type].points += e.points;
    });
    return Object.values(map).sort((a, b) => b.points - a.points);
  }, [events]);

  const total = breakdown.reduce((s, i) => s + i.points, 0);

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
      <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Points Breakdown</h3>
      <div className="space-y-3">
        {breakdown.map(item => (
          <div key={item.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-gray-400">{item.label}</span>
              <span className="text-white font-medium">+{item.points}</span>
            </div>
            <div className="h-1.5 bg-gray-800 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${item.color.replace('text-', 'bg-').replace('/10', '')}`}
                style={{ width: `${(item.points / total) * 100}%`, opacity: 0.8 }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function LevelsList() {
  const user = MOCK_PROFILE_USER;

  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-5 space-y-4">
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">All Levels</h3>
        <Info size={13} className="text-gray-600" />
      </div>
      <div className="space-y-2">
        {REPUTATION_LEVELS.slice(0, 8).map(lvl => {
          const isUnlocked = user.reputation >= lvl.minPoints;
          const isCurrent = user.level === lvl.level;
          return (
            <div
              key={lvl.level}
              className={`flex items-center gap-3 px-3 py-2 rounded-lg transition-colors ${
                isCurrent
                  ? 'bg-gray-800 border border-gray-700'
                  : isUnlocked
                  ? 'opacity-80'
                  : 'opacity-35'
              }`}
            >
              <div className="w-6 h-6 rounded-full flex-shrink-0" style={{ backgroundColor: lvl.color }} />
              <div className="flex-1 flex items-center justify-between">
                <div>
                  <span className="text-sm font-medium text-white">Level {lvl.level}</span>
                  <span className="text-xs text-gray-500 ml-2">{lvl.title}</span>
                </div>
                <span className="text-xs text-gray-600">{lvl.minPoints.toLocaleString()} pts</span>
              </div>
              {isCurrent && (
                <span className="text-xs bg-violet-500/20 text-violet-400 px-2 py-0.5 rounded-full">
                  Current
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default function ReputationPage() {
  const user = MOCK_PROFILE_USER;
  const events = MOCK_REPUTATION_EVENTS;

  const weeklyTotal = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 7);
    return events
      .filter(e => new Date(e.createdAt) >= cutoff)
      .reduce((s, e) => s + e.points, 0);
  }, [events]);

  return (
    <div className="pb-12 space-y-6">

      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-white">Reputation</h2>
          <p className="text-sm text-gray-500 flex items-center gap-1.5">
            <TrendingUp size={13} className="text-emerald-400" />
            <span className="text-emerald-400 font-medium">+{weeklyTotal}</span> this week
          </p>
        </div>
      </div>

      {/* Level Progress */}
      <LevelProgress reputation={user.reputation} level={user.level} />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Left — history */}
        <div className="bg-gray-900 border border-gray-800 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-1">
            Recent Activity
          </h3>
          <p className="text-xs text-gray-600 mb-4">Last {events.length} reputation events</p>
          <div>
            {events.map(e => <EventRow key={e.id} event={e} />)}
          </div>
        </div>

        {/* Right — stats */}
        <div className="space-y-4">
          <BreakdownChart events={events} />
          <LevelsList />
        </div>
      </div>
    </div>
  );
}
