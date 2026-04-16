import { GraphData, SidebarItem } from '../types/graph.types';

export const sidebarItems: SidebarItem[] = [
  { id: 'dashboard', title: 'Dashboard', icon: '⬡', badge: 0 },
  { id: 'graphs', title: 'Graphs', icon: '◈', badge: 12 },
  { id: 'workflows', title: 'Workflows', icon: '⟳', badge: 4 },
  { id: 'analytics', title: 'Analytics', icon: '▲', badge: 0 },
  { id: 'ai-models', title: 'AI Models', icon: '◉', badge: 2 },
  { id: 'settings', title: 'Settings', icon: '⚙', badge: 0 },
];

export const mockGraphData: GraphData = {
  id: 'graph-001',
  title: 'AI Product Launch Pipeline',
  description: 'End-to-end workflow for AI product deployment',
  createdAt: '2026-04-01',
  updatedAt: '2026-04-12',
  nodes: [
    { id: 'A', label: 'Market Research', type: 'idea', status: 'completed', description: 'Analyze target market and competitors' },
    { id: 'B', label: 'Data Collection', type: 'process', status: 'completed', description: 'Gather training datasets' },
    { id: 'C', label: 'AI Model Training', type: 'ai', status: 'active', description: 'Train and validate ML models' },
    { id: 'D', label: 'Quality Gate', type: 'decision', status: 'pending', description: 'Pass/Fail criteria evaluation' },
    { id: 'E', label: 'MVP Release', type: 'milestone', status: 'pending', description: 'First public release' },
    { id: 'F', label: 'Security Audit', type: 'risk', status: 'pending', description: 'Vulnerability assessment' },
    { id: 'G', label: 'Scale Infrastructure', type: 'process', status: 'pending', description: 'Auto-scaling setup' },
    { id: 'H', label: 'Launch', type: 'milestone', status: 'pending', description: 'Full production launch' },
  ],
  edges: [
    { from: 'A', to: 'B', label: 'approved' },
    { from: 'B', to: 'C', label: 'data ready' },
    { from: 'C', to: 'D' },
    { from: 'D', to: 'E', label: 'pass' },
    { from: 'D', to: 'B', label: 'fail', type: 'dashed' },
    { from: 'E', to: 'F' },
    { from: 'E', to: 'G' },
    { from: 'F', to: 'H' },
    { from: 'G', to: 'H' },
  ]
};
