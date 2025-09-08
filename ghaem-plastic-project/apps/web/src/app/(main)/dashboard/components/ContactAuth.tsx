import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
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
    <motion.section
      className="bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl shadow-lg p-6 mb-6 grid grid-cols-1 md:grid-cols-2 gap-6"
      whileHover={{ scale: 1.02 }}
      transition={{ type: "spring", stiffness: 300 }}
    >
      <div>
        <label className="block text-gray-500 dark:text-gray-300 mb-1">ایمیل</label>
        <input
          className="input input-bordered w-full bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Button size="sm" className="mt-2" onClick={() => handleEdit("ایمیل")}>
          ذخیره ایمیل
        </Button>
      </div>
      <div>
        <label className="block text-gray-500 dark:text-gray-300 mb-1">شماره تلفن</label>
        <input
          className="input input-bordered w-full bg-gray-50 dark:bg-gray-700 text-gray-900 dark:text-white"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />
        <Button size="sm" className="mt-2" onClick={() => handleEdit("شماره تلفن")}>
          ذخیره شماره
        </Button>
      </div>
      <div>
        <label className="block text-gray-500 dark:text-gray-300 mb-1">کلمه عبور</label>
        <Button size="sm" variant="secondary">تغییر کلمه عبور</Button>
      </div>
      <div>
        <label className="block text-gray-500 dark:text-gray-300 mb-1">تأیید دو مرحله‌ای</label>
        <Button size="sm" variant="secondary">فعال‌سازی</Button>
      </div>
    </motion.section>
  );
};

export default ContactAuth;