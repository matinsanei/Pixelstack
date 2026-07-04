export interface ITicket {
  id: string;
  userId: string;
  assignedTo: string | null;
  subject: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  category: string | null;
  slaDeadline: Date | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  metadata: Record<string, unknown>;
  createdAt: Date | null;
  updatedAt: Date | null;
}
