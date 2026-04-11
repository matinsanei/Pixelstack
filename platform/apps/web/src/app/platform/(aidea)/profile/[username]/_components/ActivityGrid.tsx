'use client';

import type { ActivityDay } from './types';

const CELL_COLOR = (count: number): string => {
  if (count === 0) return 'bg-gray-800';
  if (count <= 2) return 'bg-violet-900';
  if (count <= 4) return 'bg-violet-700';
  if (count <= 6) return 'bg-violet-500';
  return 'bg-violet-400';
};

interface ActivityGridProps {
  data: ActivityDay[];
}

export function ActivityGrid({ data }: ActivityGridProps) {
  const weeks: ActivityDay[][] = [];
  for (let i = 0; i < data.length; i += 7) {
    weeks.push(data.slice(i, i + 7));
  }

  const totalContributions = data.reduce((acc, d) => acc + d.count, 0);

  return (
    <div className="space-y-3 select-none">
      <div className="flex items-center justify-between">
        <p className="text-sm text-gray-400">
          <span className="text-white font-semibold">{totalContributions.toLocaleString()}</span>{' '}
          contributions in the last year
        </p>

        <div className="flex items-center gap-1.5 text-xs text-gray-600">
          <span>Less</span>
          {['bg-gray-800', 'bg-violet-900', 'bg-violet-700', 'bg-violet-500', 'bg-violet-400'].map(c => (
            <div key={c} className={`w-3 h-3 rounded-sm ${c}`} />
          ))}
          <span>More</span>
        </div>
      </div>

      {/* scaling wrapper */}
      <div className="w-full overflow-hidden">
        <div
          className="
            flex gap-1 
            origin-left 
            inline-flex
            scale-[0.95] md:scale-100
          "
          style={{ maxWidth: '100%' }}
        >
          {weeks.map((week, wi) => (
            <div key={wi} className="flex flex-col gap-1">
              {week.map((day, di) => (
                <div
                  key={di}
                  title={`${day.date}: ${day.count} contributions`}
                  className={`w-3 h-3 rounded-sm cursor-default transition-opacity hover:opacity-80 ${CELL_COLOR(day.count)}`}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
