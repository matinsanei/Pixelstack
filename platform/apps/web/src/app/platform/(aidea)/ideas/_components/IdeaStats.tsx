// src/app/(dashboard)/ideas/_components/IdeaStats.tsx
'use client';

import { Lightbulb, CheckCircle, Eye, TrendingUp, Users, Zap } from 'lucide-react';
import { IDEAS_STATS } from './types';

export function IdeaStats() {
  const stats = [
    { label: 'Total Ideas',     value: IDEAS_STATS.total.toLocaleString(),         icon: Lightbulb,     color: 'text-purple-400',   bg: 'bg-purple-500/10'   },
    { label: 'Implemented',     value: IDEAS_STATS.implemented.toLocaleString(),   icon: CheckCircle,   color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Under Review',    value: IDEAS_STATS.underReview.toLocaleString(),   icon: Eye,           color: 'text-purple-400',    bg: 'bg-purple-500/10'    },
    { label: 'Total Votes',     value: IDEAS_STATS.totalVotes.toLocaleString(),    icon: TrendingUp,    color: 'text-purple-400',  bg: 'bg-purple-500/10'  },
    { label: 'Avg Votes/Idea',  value: IDEAS_STATS.avgVotesPerIdea.toString(),     icon: Zap,           color: 'text-purple-400',    bg: 'bg-purple-500/10'    },
    { label: 'Top Contributors',value: IDEAS_STATS.topContributors.toString(),      icon: Users,         color: 'text-purple-400',    bg: 'bg-purple-500/10'    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
      {stats.map(({ label, value, icon: Icon, color, bg }) => (
        <div key={label} className="bg-[#141419] border border-white/10 rounded-xl p-4 flex flex-col items-center gap-2 text-center shadow-sm">
          <div className={`w-9 h-9 rounded-lg ${bg} flex items-center justify-center`}>
            <Icon size={18} className={color} />
          </div>
          <p className="text-xl font-bold text-white leading-none">{value}</p>
          <p className="text-xs text-gray-400">{label}</p>
        </div>
      ))}
    </div>
  );
}
