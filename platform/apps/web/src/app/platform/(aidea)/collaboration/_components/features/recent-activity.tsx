'use client';

import { useQuery } from '../../_hooks/use-query';
import { apiClient } from '../../_lib/api-client';
import { formatDistanceToNow } from '../../_lib/utils';
import { Card } from '../ui/card';
import { Avatar } from '../ui/avatar';
import type { Activity } from '../../_types';

async function fetchRecentActivity(): Promise<Activity[]> {
  return apiClient.get<Activity[]>('/collaboration/activity');
}

export function RecentActivity() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['recent-activity'],
    queryFn: fetchRecentActivity,
    refetchInterval: 30000,
  });

  if (isLoading) {
    return (
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="flex items-start gap-3 animate-pulse">
              <div className="w-10 h-10 bg-slate-800 rounded-full"></div>
              <div className="flex-1">
                <div className="h-4 bg-slate-800 rounded w-3/4 mb-2"></div>
                <div className="h-3 bg-slate-800 rounded w-1/2"></div>
              </div>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (isError || !data) {
    return (
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
        <p className="text-red-400">Failed to load recent activity</p>
      </Card>
    );
  }

  const getActivityIcon = (type: Activity['targetType']) => {
    switch (type) {
      case 'board':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
          </svg>
        );
      case 'document':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        );
      case 'task':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
        );
      case 'meeting':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        );
    }
  };

  return (
    <Card className="p-6">
      <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
      <div className="space-y-4">
        {data.length === 0 ? (
          <p className="text-slate-400 text-sm">No recent activity</p>
        ) : (
          data.map((activity) => (
            <div key={activity.id} className="flex items-start gap-3 group">
              <Avatar src={activity.userAvatar} alt={activity.userName} size="md" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-sm font-medium text-white truncate">
                    {activity.userName}
                  </span>
                  <span className="text-slate-500">{getActivityIcon(activity.targetType)}</span>
                </div>
                <p className="text-sm text-slate-400 mb-1">
                  {activity.action}{' '}
                  <span className="text-slate-300 font-medium">{activity.targetName}</span>
                </p>
                <span className="text-xs text-slate-500">
                  {formatDistanceToNow(new Date(activity.timestamp))}
                </span>
              </div>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
