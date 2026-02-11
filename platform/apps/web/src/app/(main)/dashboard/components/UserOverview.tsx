// src/app/(auth)/dashboard/components/UserOverview.tsx

import React from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";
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

const mockContacts = {
  mobile: "0912-345-6789",
  phone: "021-12345678",
  telegram: "@username",
  whatsapp: "+989123456789",
};

const UserOverview: React.FC<UserOverviewProps> = ({ data }) => {
  const { profile } = data;
  const defaultAvatar = "/images/default-avatar.png";

  return (
    <motion.section
      className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl shadow-lg p-6 mb-6"
      whileHover={{ scale: 1.01 }}
      transition={{ type: "spring", stiffness: 300 }}
    >
      <div className="flex flex-col md:flex-row gap-8">
        {/* Profile Image Section */}
        <div className="flex flex-col items-center gap-3">
          <motion.div
            className="relative group"
            whileHover={{ scale: 1.05 }}
          >
            <motion.img
              src={profile?.avatarUrl || defaultAvatar}
              alt="پروفایل"
              className="w-32 h-32 rounded-2xl border-2 border-primary-200 object-cover shadow-lg"
              whileHover={{ rotate: 5 }}
            />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition rounded-2xl flex items-center justify-center">
              <Button
                size="sm"
                variant="secondary"
                onClick={() => toast.success("این بخش در حال ساخت است!")}
                className="bg-white/90 hover:bg-white"
              >
                <Icon name="Camera" className="w-5 h-5 ml-2" />
                تغییر عکس
              </Button>
            </div>
          </motion.div>
          <div className="text-center">
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{profile?.username || "کاربر جدید"}</h2>
            <span className="text-sm text-gray-500 dark:text-gray-400">{profile?.roles?.join(", ") || "کاربر عادی"}</span>
          </div>
        </div>

        {/* User Details Section */}
        <div className="flex-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Main Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">اطلاعات اصلی</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Icon name="User" className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-300">نام کاربری:</span>
                  <span className="font-medium">{profile?.username || "ثبت نشده"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="Calendar" className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-300">تاریخ عضویت:</span>
                  <span className="font-medium">
                    {profile?.createdAt
                      ? new Date(profile.createdAt).toLocaleDateString("fa-IR")
                      : "نامشخص"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="Shield" className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-300">وضعیت:</span>
                  <span className="px-2 py-1 bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 rounded-full text-sm">
                    {profile?.status || "فعال"}
                  </span>
                </div>
              </div>
            </div>

            {/* Contact Info */}
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">اطلاعات تماس</h3>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Icon name="Phone" className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-300">موبایل:</span>
                  <span className="font-medium">{mockContacts.mobile}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="Phone" className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-300">تلفن ثابت:</span>
                  <span className="font-medium">{mockContacts.phone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="MessageCircle" className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-300">تلگرام:</span>
                  <span className="font-medium">{mockContacts.telegram}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Icon name="MessageCircle" className="w-5 h-5 text-gray-400" />
                  <span className="text-gray-600 dark:text-gray-300">واتس‌اپ:</span>
                  <span className="font-medium">{mockContacts.whatsapp}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.section>
  );
};

export default UserOverview;