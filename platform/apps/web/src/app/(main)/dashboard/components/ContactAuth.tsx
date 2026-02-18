import React, { useState, useEffect } from "react";
import Button from "@/components/ui/Button";

import { DashboardData, Profile } from "@/types/index";

interface ContactAuthProps {
  data: DashboardData; // استفاده از DashboardData به جای Data
  onUpdate: (update: Partial<Profile>) => Promise<boolean>;
}

const ContactAuth: React.FC<ContactAuthProps> = ({ data, onUpdate }) => {
  const { profile } = data;

  // اگر profile null باشد، مقادیر پیش‌فرض خالی تنظیم می‌کنیم
  const [email, setEmail] = useState<string>(profile?.email || "");
  const [phone, setPhone] = useState<string>(profile?.phone || "");

  // آپدیت استیت‌های محلی هنگام تغییر profile
  useEffect(() => {
    setEmail(profile?.email || "");
    setPhone(profile?.phone || "");
  }, [profile]);

  const handleEdit = async (type: "ایمیل" | "شماره تلفن") => {
    if (type === "ایمیل") {
      await onUpdate({ email });
    } else if (type === "شماره تلفن") {
      await onUpdate({ phone });
    }
    // پیام موفقیت یا خطا توسط onUpdate نمایش داده می‌شود.
  };

  // اگر profile null باشد، یک پیام خطا نمایش می‌دهیم
  if (!profile) {
    return <div className="text-red-500">خطا: اطلاعات پروفایل در دسترس نیست</div>;
  }

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">اطلاعات تماس</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">ایمیل</label>
            <input
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Button size="sm" className="mt-2" onClick={() => handleEdit("ایمیل")}>
              ذخیره ایمیل
            </Button>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">شماره تلفن</label>
            <input
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Button size="sm" className="mt-2" onClick={() => handleEdit("شماره تلفن")}>
              ذخیره شماره
            </Button>
          </div>
        </div>
      </div>
      
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">امنیت</h3>
        <div className="space-y-3">
          <Button size="sm" variant="secondary" className="w-full md:w-auto">تغییر کلمه عبور</Button>
          <Button size="sm" variant="secondary" className="w-full md:w-auto">فعال‌سازی تأیید دو مرحله‌ای</Button>
        </div>
      </div>
    </div>
  );
};

export default ContactAuth;