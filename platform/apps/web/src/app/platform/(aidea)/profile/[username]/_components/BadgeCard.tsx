// profile/_components/BadgeCard.tsx
'use client';

import {
  Star, CheckCircle, Lightbulb, Flame, Users,
  Trophy, Shield, Zap, Award, type LucideIcon,
} from 'lucide-react';

const ICON_MAP: Record<string, LucideIcon> = {
  Star, CheckCircle, Lightbulb, Flame, Users,
  Trophy, Shield, Zap, Award,
};

const RARITY_CONFIG = {
  common: { label: 'Common', classes: 'bg-gray-800 border-gray-700 text-gray-300' },
  rare: { label: 'Rare', classes: 'bg-blue-500/10 border-blue-500/30 text-blue-300' },
  epic: { label: 'Epic', classes: 'bg-violet-500/10 border-violet-500/30 text-violet-300' },
  legendary: { label: 'Legendary', classes: 'bg-amber-500/10 border-amber-500/40 text-amber-300' },
};

interface BadgeCardProps {
  badge: {
    id: string;
    name: string;
    description: string;
    icon: string;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    earnedAt: string;
  };
  size?: 'sm' | 'md';
}

export function BadgeCard({ badge, size = 'md' }: BadgeCardProps) {
  const Icon = ICON_MAP[badge.icon] ?? Award;
  const cfg = RARITY_CONFIG[badge.rarity];

  if (size === 'sm') {
    return (
      <div title={`${badge.name}: ${badge.description}`}
        className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-default ${cfg.classes}`}>
        <Icon size={16} />
      </div>
    );
  }

  return (
    <div className={`border rounded-xl p-3 flex items-center gap-3 ${cfg.classes}`}>
      <div className="w-10 h-10 rounded-lg bg-black/20 flex items-center justify-center flex-shrink-0">
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold leading-tight truncate">{badge.name}</p>
        <p className="text-xs opacity-70 truncate">{badge.description}</p>
        <p className="text-xs opacity-50 mt-0.5">
          {cfg.label} · {new Date(badge.earnedAt).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
}
