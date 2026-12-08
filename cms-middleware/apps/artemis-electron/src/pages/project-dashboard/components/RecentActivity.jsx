import { motion } from 'framer-motion';

const activities = [
  { id: 1, title: 'Production deployment completed', time: '2 min ago', status: 'success' },
  { id: 2, title: 'A/B Test "Homepage Hero" winning', time: '15 min ago', status: 'info' },
  { id: 3, title: '3 new errors detected in API', time: '1 hour ago', status: 'warning' },
];

export default function RecentActivity() {
  return (
    <div className="mt-4 pt-4 border-t border-[var(--color-border)]">
      <h3 className="text-sm font-semibold text-[var(--color-foreground)] mb-3">Recent Activity</h3>
      <div className="space-y-2">
        {activities.map(activity => (
          <motion.div
            key={activity.id}
            whileHover={{ scale: 1.01 }}
            className="flex items-start gap-2 p-2 bg-[var(--color-muted)]/50 rounded-lg hover:bg-[var(--color-muted)] transition-all"
          >
            <div className={`w-1.5 h-1.5 rounded-full mt-1.5 ${
              activity.status === 'success' ? 'bg-green-400' :
              activity.status === 'warning' ? 'bg-yellow-400' : 'bg-blue-400'
            }`} />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-[var(--color-foreground)] truncate">{activity.title}</div>
              <div className="text-xs text-[var(--color-muted-foreground)]">{activity.time}</div>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  );
}