// src/app/(dashboard)/ideas/_components/IdeaTimeline.tsx
'use client';

import { CheckCircle, Circle, Clock } from 'lucide-react';
import type { IdeaMilestone } from './types';

interface IdeaTimelineProps {
  milestones: IdeaMilestone[];
}

export function IdeaTimeline({ milestones }: IdeaTimelineProps) {
  if (!milestones || milestones.length === 0) {
    return (
      <div className="text-center py-6 text-gray-500 text-sm">No milestones defined yet</div>
    );
  }

  return (
    <div className="relative">
      {/* Vertical line */}
      <div className="absolute left-4 top-0 bottom-0 w-px bg-gray-700" />

      <div className="space-y-4">
        {milestones.map((m, idx) => {
          const isDone = m.status === 'done';
          const isActive = m.status === 'in_progress';

          return (
            <div key={m.id} className="flex gap-4 relative">
              {/* Icon */}
              <div className={`
                relative z-10 w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 border-2
                ${isDone   ? 'bg-purple-500/20 border-purple-500 text-purple-400' : ''}
                ${isActive ? 'bg-blue-500/20 border-blue-500 text-blue-400 animate-pulse' : ''}
                ${m.status === 'pending' ? 'bg-gray-800 border-gray-700 text-gray-600' : ''}
              `}>
                {isDone   ? <CheckCircle size={15} /> : null}
                {isActive ? <Clock size={15} /> : null}
                {m.status === 'pending' ? <Circle size={15} /> : null}
              </div>

              {/* Content */}
              <div className="flex-1 pb-4">
                <div className="flex items-center justify-between">
                  <p className={`text-sm font-medium ${isDone ? 'text-purple-300' : isActive ? 'text-blue-300' : 'text-gray-500'}`}>
                    {m.title}
                  </p>
                  {m.completedAt && (
                    <span className="text-xs text-gray-600">
                      {new Date(m.completedAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
                {m.description && (
                  <p className="text-xs text-gray-600 mt-0.5">{m.description}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
