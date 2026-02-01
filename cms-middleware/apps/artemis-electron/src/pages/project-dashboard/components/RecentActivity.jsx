import React from 'react';
import { Clock } from 'lucide-react';

const RecentActivity = ({ activities }) => {
  return (
    <div className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3">
      <div className="flex items-center gap-1.5 mb-2">
        <Clock className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
        <h3 className="text-xs font-semibold text-slate-900 dark:text-white">
          Recent Activity
        </h3>
      </div>
      <div className="space-y-2">
        {activities.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-3">
            No recent activity
          </p>
        ) : (
          activities.map((activity) => {
            const Icon = activity.icon;
            return (
              <div key={activity.id} className="flex gap-2">
                <div className={`w-6 h-6 rounded flex items-center justify-center shrink-0 bg-slate-100 dark:bg-slate-900`}>
                  <Icon className={`w-3 h-3 ${activity.color}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-slate-900 dark:text-white font-medium truncate">
                    {activity.project}
                  </p>
                  <p className="text-[10px] text-slate-600 dark:text-slate-400 truncate">
                    {activity.action}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-500">
                    {activity.time}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

export default RecentActivity;
