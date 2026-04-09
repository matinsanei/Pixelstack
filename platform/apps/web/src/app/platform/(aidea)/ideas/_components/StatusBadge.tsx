// src/app/(dashboard)/ideas/_components/StatusBadge.tsx
'use client';

import { STATUS_CONFIG, PRIORITY_CONFIG, type IdeaStatus, type IdeaPriority } from './types';

interface StatusBadgeProps {
  status: IdeaStatus;
  size?: 'sm' | 'md';
}

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`
      inline-flex items-center gap-1 font-medium rounded-full border
      ${cfg.bg} ${cfg.color} ${cfg.border}
      ${size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-xs px-2.5 py-1'}
    `}>
      <span>{cfg.icon}</span>
      {cfg.label}
    </span>
  );
}

interface PriorityBadgeProps {
  priority: IdeaPriority;
}

export function PriorityBadge({ priority }: PriorityBadgeProps) {
  const cfg = PRIORITY_CONFIG[priority];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium rounded px-2 py-0.5 ${cfg.bg} ${cfg.color}`}>
      {cfg.label}
    </span>
  );
}
