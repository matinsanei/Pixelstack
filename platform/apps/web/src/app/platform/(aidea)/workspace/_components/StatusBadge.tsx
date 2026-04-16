// app/platform/workspace/_components/StatusBadge.tsx
import type { IdeaStatus, Priority } from './types';

const STATUS_CONFIG: Record<IdeaStatus, { label: string; className: string }> = {
  draft:       { label: 'Draft',       className: 'bg-gray-800 text-gray-400' },
  pending:     { label: 'Pending',     className: 'bg-amber-500/15 text-amber-400' },
  approved:    { label: 'Approved',    className: 'bg-emerald-500/15 text-emerald-400' },
  rejected:    { label: 'Rejected',    className: 'bg-red-500/15 text-red-400' },
  in_progress: { label: 'In Progress', className: 'bg-blue-500/15 text-blue-400' },
  completed:   { label: 'Completed',   className: 'bg-violet-500/15 text-violet-400' },
};

const PRIORITY_CONFIG: Record<Priority, { label: string; className: string; dot: string }> = {
  critical: { label: 'Critical', className: 'text-red-400',    dot: 'bg-red-400' },
  high:     { label: 'High',     className: 'text-orange-400', dot: 'bg-orange-400' },
  medium:   { label: 'Medium',   className: 'text-amber-400',  dot: 'bg-amber-400' },
  low:      { label: 'Low',      className: 'text-gray-400',   dot: 'bg-gray-500' },
};

export function StatusBadge({ status }: { status: IdeaStatus }) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${cfg.className}`}>
      {cfg.label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Priority }) {
  const cfg = PRIORITY_CONFIG[priority];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${cfg.className}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}
