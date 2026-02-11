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
      className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl shadow-lg p-6 mb-6"
      whileHover={{ scale: 1.02 }}
    >
      <h3 className="font-bold mb-2 text-gray-900 dark:text-white">امنیت و فعالیت‌های اخیر</h3>
      <input
        type="text"
        placeholder="جستجو بر اساس IP یا دستگاه"
        className="input input-bordered w-full mb-4 bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="bg-blue-50 dark:bg-blue-900">
              <th className="p-2">تاریخ</th>
              <th className="p-2">زمان</th>
              <th className="p-2">IP</th>
              <th className="p-2">دستگاه</th>
            </tr>
          </thead>
          <tbody>
            {filteredActivities.map((act, idx) => (
              <tr key={act.id ?? `${act.ipAddress}-${idx}`}>
                <td className="p-2">{new Date(act.lastUsedAt).toLocaleDateString('fa-IR')}</td>
                <td className="p-2">{new Date(act.lastUsedAt).toLocaleTimeString('fa-IR')}</td>
                <td className="p-2">{act.ipAddress}</td>
                <td className="p-2">{act.userAgent}</td>
              </tr>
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