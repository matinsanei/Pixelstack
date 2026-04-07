
import { DashboardHeader } from "./_components/dashboard-header";
import { QuickActions } from "./_components/quick-actions";
import { StatsOverview } from "./_components/stats-overview";
import { ActivityFeed } from "./_components/activity-feed";
import { TrendingIdeas } from "./_components/trending-ideas";
import { NotificationsPanel } from "./_components/notifications-panel";
import { RecentActions } from "./_components/recent-actions";

export default function DashboardPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0f]">
      <div className="max-w-[1400px] mx-auto px-6 py-8 space-y-8">
        {/* Header */}
        <DashboardHeader />

        {/* Quick Actions Bar */}
        <QuickActions />

        {/* Stats Row */}
        <StatsOverview />

        {/* Main Grid */}
        <div className="grid grid-cols-12 gap-6">
          {/* Activity Feed - Left */}
          <div className="col-span-12 lg:col-span-5">
            <ActivityFeed />
          </div>

          {/* Trending Ideas - Center */}
          <div className="col-span-12 lg:col-span-4">
            <TrendingIdeas />
          </div>

          {/* Right Column */}
          <div className="col-span-12 lg:col-span-3 space-y-6">
            <NotificationsPanel />
            <RecentActions />
          </div>
        </div>
      </div>
    </div>
  );
}