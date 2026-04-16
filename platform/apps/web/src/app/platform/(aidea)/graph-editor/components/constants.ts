// app/platform/graph-editor/_components/constants.ts

import type { CanvasSettings } from './types';

export const DEFAULT_CANVAS_SETTINGS: CanvasSettings = {
  snapToGrid: true,
  gridSize: 20,
  showGrid: true,
  showMinimap: true,
  showControls: true,
  theme: 'dark',
  autoLayout: false,
};

export const NODE_TYPE_CONFIG = {
  idea: {
    label: 'Idea',
    color: '#7c3aed',
    bgColor: '#7c3aed20',
    borderColor: '#7c3aed60',
  },
  process: {
    label: 'Process',
    color: '#0ea5e9',
    bgColor: '#0ea5e920',
    borderColor: '#0ea5e960',
  },
  decision: {
    label: 'Decision',
    color: '#f59e0b',
    bgColor: '#f59e0b20',
    borderColor: '#f59e0b60',
  },
  ai_suggestion: {
    label: 'AI Suggestion',
    color: '#10b981',
    bgColor: '#10b98120',
    borderColor: '#10b98160',
  },
  group: {
    label: 'Group',
    color: '#6b7280',
    bgColor: '#6b728010',
    borderColor: '#6b728040',
  },
  milestone: {
    label: 'Milestone',
    color: '#ec4899',
    bgColor: '#ec489920',
    borderColor: '#ec489960',
  },
  resource: {
    label: 'Resource',
    color: '#14b8a6',
    bgColor: '#14b8a620',
    borderColor: '#14b8a660',
  },
  risk: {
    label: 'Risk',
    color: '#ef4444',
    bgColor: '#ef444420',
    borderColor: '#ef444460',
  },
} as const;

export const STATUS_CONFIG = {
  pending:     { label: 'Pending',     className: 'bg-gray-800 text-gray-400'          },
  in_progress: { label: 'In Progress', className: 'bg-blue-500/15 text-blue-400'       },
  completed:   { label: 'Completed',   className: 'bg-emerald-500/15 text-emerald-400' },
  blocked:     { label: 'Blocked',     className: 'bg-red-500/15 text-red-400'         },
  cancelled:   { label: 'Cancelled',   className: 'bg-gray-700 text-gray-500'          },
} as const;

export const PRIORITY_CONFIG = {
  critical: { label: 'Critical', dot: 'bg-red-400',    text: 'text-red-400'    },
  high:     { label: 'High',     dot: 'bg-orange-400', text: 'text-orange-400' },
  medium:   { label: 'Medium',   dot: 'bg-amber-400',  text: 'text-amber-400'  },
  low:      { label: 'Low',      dot: 'bg-gray-500',   text: 'text-gray-400'   },
} as const;

export const GRAPH_STATUS_CONFIG = {
  draft:     { label: 'Draft',     className: 'bg-gray-800 text-gray-400'            },
  active:    { label: 'Active',    className: 'bg-emerald-500/15 text-emerald-400'   },
  archived:  { label: 'Archived',  className: 'bg-gray-700 text-gray-500'            },
  published: { label: 'Published', className: 'bg-violet-500/15 text-violet-400'     },
} as const;
