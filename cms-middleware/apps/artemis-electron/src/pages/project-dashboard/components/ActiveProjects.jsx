import { motion } from 'framer-motion';
import { ArrowUpRight } from 'lucide-react';

const projects = [
  { id: 1, name: 'E-Commerce', components: 156, lastDeploy: '2 hours ago', status: 'healthy' },
  { id: 2, name: 'Admin Panel', components: 89, lastDeploy: '1 day ago', status: 'healthy' },
  { id: 3, name: 'Marketing Site', components: 42, lastDeploy: '3 hours ago', status: 'warning' },
];

export default function ActiveProjects() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-[var(--color-card)]/80 backdrop-blur-xl border border-white/[0.08] rounded-2xl p-4 sm:p-6 shadow-xl"
    >
      <div className="flex items-center justify-between mb-4 sm:mb-6">
        <h2 className="text-lg sm:text-xl font-bold text-[var(--color-foreground)]">Active Projects</h2>
        <button className="text-sm text-blue-400 font-semibold hover:underline transition-colors">
          View All →
        </button>
      </div>

      <div className="space-y-4">
        {projects.map((project) => (
          <motion.div
            key={project.id}
            whileHover={{ scale: 1.01 }}
            className="group flex items-center justify-between p-3 sm:p-5 bg-[var(--color-muted)]/50 rounded-xl border border-[var(--color-border)] hover:shadow-lg transition-all cursor-pointer"
          >
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <div className="w-10 h-10 sm:w-12 sm:h-12 bg-gradient-to-br from-blue-500 to-purple-500 rounded-xl flex items-center justify-center text-white font-bold text-base sm:text-lg shadow-lg flex-shrink-0">
                {project.name[0]}
              </div>
              <div className="min-w-0">
                <div className="font-bold text-[var(--color-foreground)] group-hover:text-blue-400 transition-colors truncate">
                  {project.name}
                </div>
                <div className="text-xs sm:text-sm text-[var(--color-muted-foreground)] truncate">
                  {project.components} components · {project.lastDeploy}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0">
              <span
                className={`px-3 py-1.5 rounded-full text-xs font-bold ${
                  project.status === 'healthy'
                    ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300'
                    : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300'
                }`}
              >
                {project.status}
              </span>
              <ArrowUpRight className="w-5 h-5 text-[var(--color-muted-foreground)] group-hover:text-blue-400 transition-colors" />
            </div>
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
}