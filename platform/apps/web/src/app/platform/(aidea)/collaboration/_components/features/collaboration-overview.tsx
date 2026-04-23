'use client';

import { useQuery } from '../../_hooks/use-query';
import { apiClient } from '../../_lib/api-client';
import { Card } from '../ui/card';

interface OverviewStats {
  activeBoards: number;
  sharedDocuments: number;
  pendingTasks: number;
  upcomingMeetings: number;
}

async function fetchOverviewStats(): Promise<OverviewStats> {
  return apiClient.get<OverviewStats>('/collaboration/stats');
}

export function CollaborationOverview() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['collaboration-stats'],
    queryFn: fetchOverviewStats,
  });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <Card key={i} className="p-6">
            <div className="animate-pulse">
              <div className="h-4 bg-slate-800 rounded w-24 mb-3"></div>
              <div className="h-8 bg-slate-800 rounded w-16"></div>
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card className="p-6">
        <p className="text-red-400">Failed to load overview stats</p>
      </Card>
    );
  }

  const stats = [
    {
      label: 'Active Boards',
      value: data.activeBoards,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
        </svg>
      ),
      color: 'text-blue-400',
    },
    {
      label: 'Shared Documents',
      value: data.sharedDocuments,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      color: 'text-green-400',
    },
    {
      label: 'Pending Tasks',
      value: data.pendingTasks,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      ),
      color: 'text-orange-400',
    },
    {
      label: 'Upcoming Meetings',
      value: data.upcomingMeetings,
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      color: 'text-purple-400',
    },
  ];

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {stats.map((stat) => (
        <Card key={stat.label} className="p-6 hover:border-slate-700 transition-colors">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm text-slate-400">{stat.label}</span>
            <div className={stat.color}>{stat.icon}</div>
          </div>
          <div className="text-3xl font-bold text-white">{stat.value}</div>
        </Card>
      ))}
    </div>
  );
}
