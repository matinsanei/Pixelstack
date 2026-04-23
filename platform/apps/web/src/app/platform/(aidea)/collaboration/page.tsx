import { CollaborationOverview } from './_components/features/collaboration-overview';
import { RecentActivity } from './_components/features/recent-activity';
import { QuickActions } from './_components/features/quick-actions';

export default function CollaborationPage() {
  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Collaboration Hub</h1>
          <p className="text-slate-400">
            Manage boards, documents, tasks, and meetings in one place
          </p>
        </div>
        <QuickActions />
      </div>

      {/* Stats Overview */}
      <CollaborationOverview />

      {/* Recent Activity */}
      <RecentActivity />
    </div>
  );
}
