// profile/_components/IdeaStatusBadge.tsx
'use client';

import { Clock, CheckCircle, XCircle, Rocket, Package } from 'lucide-react';

const STATUS_CONFIG = {
  pending: { label: 'Under Review', icon: Clock, classes: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  approved: { label: 'Approved', icon: CheckCircle, classes: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' },
  rejected: { label: 'Rejected', icon: XCircle, classes: 'bg-red-500/10 text-red-400 border-red-500/20' },
  in_progress: { label: 'In Progress', icon: Rocket, classes: 'bg-blue-500/10 text-blue-400 border-blue-500/20' },
  shipped: { label: 'Shipped', icon: Package, classes: 'bg-violet-500/10 text-violet-400 border-violet-500/20' },
};

export function IdeaStatusBadge({ status }: { status: keyof typeof STATUS_CONFIG }) {
  const { label, icon: Icon, classes } = STATUS_CONFIG[status];
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full border ${classes}`}>
      <Icon size={11} />
      {label}
    </span>
  );
}
