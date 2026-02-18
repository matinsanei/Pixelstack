import React from "react";
import { motion } from "framer-motion";
import Button from "@/components/ui/Button";
import toast from "react-hot-toast";

const DataManagement: React.FC = () => {
  const handleDeleteAccount = () => {
    // استفاده از confirm native browser به جای sweetalert2
    if (window.confirm("⚠️ مطمئن هستید؟\n\nاین عملیات قابل بازگشت نیست!")) {
      // شبیه‌سازی API call
      setTimeout(() => {
        toast.success("اکانت با موفقیت حذف شد!");
      }, 500);
    }
  };

  return (
    <motion.section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-8 mb-6 flex flex-col md:flex-row gap-6 items-center justify-between"
      whileHover={{ scale: 1.005, y: -2 }}
      transition={{ type: "spring", stiffness: 400, damping: 25 }}
    >
      <div className="flex flex-col gap-2">
        <h3 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">مدیریت داده‌ها</h3>
        <p className="text-sm text-gray-600 dark:text-gray-400">مدیریت داده‌های شخصی و حریم خصوصی</p>
      </div>
      <div className="flex gap-4">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => toast.success("گزارش داده‌ها درخواست شد!")}
        >
          درخواست گزارش داده‌ها
        </Button>
        <Button size="sm" variant="danger" onClick={handleDeleteAccount}>
          حذف اکانت
        </Button>
      </div>
    </motion.section>
  );
};

export default DataManagement;