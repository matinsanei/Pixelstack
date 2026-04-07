'use client';

import { KnowledgeStats } from './types';
import {
  BookOpen,
  LineChart,
  Layers,
  Users,
  TrendingUp,
  LucideIcon,
} from 'lucide-react';

interface StatsHeaderProps {
  stats: KnowledgeStats;
}

export function StatsHeader({ stats }: StatsHeaderProps) {
  return (
    <div className="bg-gradient-to-r from-purple-600 to-blue-600 dark:from-gray-800 dark:to-gray-900 text-white rounded-2xl p-8 shadow-md mb-10 transition-colors">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">Knowledge Hub</h1>
          <p className="text-purple-100 dark:text-gray-300 text-sm">
            Structured knowledge for innovation, research, and idea creation
          </p>
        </div>
        <TrendingUp className="w-10 h-10 opacity-80" />
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-6">
        <StatBox icon={BookOpen} label="Articles" value={stats.totalArticles} />
        <StatBox icon={LineChart} label="Trends" value={stats.totalTrends} />
        <StatBox icon={Layers} label="Categories" value={stats.totalCategories} />
        <StatBox icon={Users} label="Contributors" value={stats.totalContributors} />
        <StatBox
          icon={TrendingUp}
          label="Weekly Growth"
          value={`${stats.weeklyGrowth}%`}
        />
      </div>
    </div>
  );
}

interface StatBoxProps {
  icon: LucideIcon;
  label: string;
  value: string | number;
}

function StatBox({ icon: Icon, label, value }: StatBoxProps) {
  return (
    <div className="flex flex-col items-start">
      <div className="flex items-center gap-2 mb-2">
        <Icon className="w-5 h-5 opacity-80" />
        <span className="text-sm opacity-90 dark:text-gray-300">{label}</span>
      </div>
      <span className="text-2xl font-bold dark:text-white">{value}</span>
    </div>
  );
}
