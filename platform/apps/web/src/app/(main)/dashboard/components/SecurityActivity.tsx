import React, { useState } from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";

interface Session {
  id: string | number;
  lastUsedAt: string | number | Date;
  ipAddress: string;
  userAgent: string;
}

interface SecurityActivityProps {
  data: {
    sessions: Session[];
  };
}

// پراپ data را دریافت می‌کنیم
const SecurityActivity: React.FC<SecurityActivityProps> = ({ data }) => {
  // به جای آرایه ثابت، از sessions واقعی استفاده می‌کنیم
  const { sessions } = data;
  const [search, setSearch] = useState<string>("");

  const filteredActivities = sessions.filter(
    (act) =>
      act.ipAddress.includes(search) ||
      act.userAgent.includes(search)
  );

  return (
    <motion.section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6"
      whileHover={{ scale: 1.005, y: -2 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      <h3 className="text-xl font-bold mb-4 bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">امنیت و فعالیت‌های اخیر</h3>
      <input
        type="text"
        placeholder="جستجو بر اساس IP یا دستگاه"
        className="w-full mb-6 px-4 py-3 bg-gray-50/50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-xl focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="overflow-x-auto rounded-2xl border border-gray-200/50 dark:border-gray-700/50">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-gradient-to-r from-primary-50 to-blue-50 dark:from-primary-950/50 dark:to-blue-950/50">
              <th className="p-4 text-right font-semibold text-gray-700 dark:text-gray-300">تاریخ</th>
              <th className="p-4 text-right font-semibold text-gray-700 dark:text-gray-300">زمان</th>
              <th className="p-4 text-right font-semibold text-gray-700 dark:text-gray-300">IP</th>
              <th className="p-4 text-right font-semibold text-gray-700 dark:text-gray-300">دستگاه</th>
            </tr>
          </thead>
          <tbody>
            {filteredActivities.map((act, idx) => (
              <motion.tr 
                key={act.id ?? `${act.ipAddress}-${idx}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
                className="border-b border-gray-100 dark:border-gray-700/50 hover:bg-primary-50/30 dark:hover:bg-primary-950/20 transition-colors"
              >
                <td className="p-4 text-gray-700 dark:text-gray-300">{new Date(act.lastUsedAt).toLocaleDateString('fa-IR')}</td>
                <td className="p-4 text-gray-700 dark:text-gray-300">{new Date(act.lastUsedAt).toLocaleTimeString('fa-IR')}</td>
                <td className="p-4 font-mono text-sm text-gray-600 dark:text-gray-400">{act.ipAddress}</td>
                <td className="p-4 text-gray-600 dark:text-gray-400 text-xs truncate max-w-xs">{act.userAgent}</td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary">مدیریت دستگاه‌های فعال</Button>
        <Button size="sm" variant="secondary">مشاهده مجوزها</Button>
      </div>
    </motion.section>
  );
};

export default SecurityActivity;