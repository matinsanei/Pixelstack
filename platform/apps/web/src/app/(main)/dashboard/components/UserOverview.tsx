// src/app/(auth)/dashboard/components/UserOverview.tsx

import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import toast from "react-hot-toast";
import Icon from "@/components/AppIcon";

interface Profile {
  avatarUrl?: string;
  username?: string;
  roles?: string[];
  createdAt?: string | number | Date;
  status?: string;
}

interface UserOverviewProps {
  data: {
    // ✅ پروفایل را به صورت اختیاری تعریف می‌کنیم
    profile: Profile | null | undefined;
  };
}

const UserOverview: React.FC<UserOverviewProps> = ({ data }) => {
  const { profile } = data;
  const defaultAvatar = "/images/default-avatar.png";

  return (
    <motion.section
      className="space-y-6"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
    >
      {/* Profile Header */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-6">
            <motion.div
              className="relative"
              whileHover={{ scale: 1.05 }}
              transition={{ type: "spring", stiffness: 400 }}
            >
              <Image
                src={profile?.avatarUrl || defaultAvatar}
                alt="پروفایل"
                width={96}
                height={96}
                className="w-24 h-24 rounded-lg object-cover border-2 border-gray-200 dark:border-gray-700"
              />
              <button
                onClick={() => toast.success("این بخش در حال ساخت است!")}
                className="absolute bottom-0 right-0 p-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <Icon name="Camera" className="w-4 h-4 text-gray-600 dark:text-gray-400" />
              </button>
            </motion.div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">{profile?.username || "کاربر جدید"}</h2>
              <p className="text-sm text-gray-500 dark:text-gray-400">{profile?.roles?.join(", ") || "کاربر عادی"}</p>
              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded text-xs font-medium border border-green-200 dark:border-green-800">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                  {profile?.status || "فعال"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Account Information Table */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">اطلاعات حساب کاربری</h3>
        </div>
        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                <Icon name="User" className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">نام کاربری</p>
                <p className="text-base font-medium text-gray-900 dark:text-white">{profile?.username || "ثبت نشده"}</p>
              </div>
            </div>
          </div>
          
          <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                <Icon name="Calendar" className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">تاریخ عضویت</p>
                <p className="text-base font-medium text-gray-900 dark:text-white">
                  {profile?.createdAt
                    ? new Date(profile.createdAt).toLocaleDateString("fa-IR")
                    : "نامشخص"}
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                <Icon name="Award" className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </div>
              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">سطح دسترسی</p>
                <p className="text-base font-medium text-gray-900 dark:text-white">{profile?.roles?.join(", ") || "کاربر عادی"}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">سفارشات</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">0</p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">تیکت‌ها</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">0</p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">موجودی کیف</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">0 ت</p>
        </div>
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">آدرس‌ها</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">0</p>
        </div>
      </div>
    </motion.section>
  );
};

export default UserOverview;