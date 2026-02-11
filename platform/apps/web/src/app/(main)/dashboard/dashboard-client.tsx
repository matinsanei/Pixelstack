// src/app/dashboard/dashboard-client.tsx

"use client";

import React, { useState, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Toaster, toast } from "react-hot-toast";

// ۱. بازگرداندن ابزارهای واقعی کلاینت
import { useAuth } from "@/contexts/AuthContext";
import api from "@/services/api";
import type { Profile, DashboardData } from "@/types";

// ۲. ایمپورت تمام کامپوننت‌های فرزند (تب‌ها)
import UserOverview from "./components/UserOverview";
import ContactAuth from "./components/ContactAuth";
import Icon from "@/components/AppIcon";
import SecurityActivity from "./components/SecurityActivity";
import DataManagement from "./components/DataManagement";
import UserAddresses from "./components/UserAddresses";

// لیست تب‌ها
const tabs = [
    { id: "overview", label: "پروفایل", component: UserOverview },
    { id: "contact", label: "اطلاعات تماس", component: ContactAuth },
    { id: "addresses", label: "آدرس‌های من", component: UserAddresses },
    { id: "security", label: "امنیت", component: SecurityActivity },
    { id: "data", label: "مدیریت داده‌ها", component: DataManagement },
];

interface DashboardClientProps {
  initialData: DashboardData;
}

export const DashboardClient: React.FC<DashboardClientProps> = ({ initialData }) => {
  const [activeTab, setActiveTab] = useState("overview");
  const [dashboardData, setDashboardData] = useState<DashboardData>(initialData);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Use a deterministic initial value for SSR to avoid hydration mismatch.
  // We'll update the real window width in an effect after mount.
  const [windowWidth, setWindowWidth] = useState<number>(1024);

  // Prevent background scroll when sidebar is open (mobile)
  React.useEffect(() => {
    // Avoid using position:fixed on body (can cause layout/blur gaps).
    // Use overflow hidden on the root element to prevent background scroll
    // and preserve the page scroll position.
    if (isMobileMenuOpen && windowWidth < 768) {
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [isMobileMenuOpen, windowWidth]);

  // ۳. گرفتن تابع updateUser از کانتکست سراسری برای همگام‌سازی
  const { updateUser } = useAuth();

  // ۴. پیاده‌سازی تابع handleUpdate واقعی برای ارسال تغییرات به سرور
  const handleUpdate = useCallback(async (updatedProfileData: Partial<Profile>): Promise<boolean> => {
    const toastId = toast.loading("در حال ذخیره تغییرات...");

    try {
      // ارسال درخواست PATCH به سرور با داده‌های جدید
      const response = await api.patch('/me/settings', updatedProfileData);
      const newProfile: Profile = response.data.settings;

      // آپدیت استیت محلی کامپوننت داشبورد
      setDashboardData(prev => ({ ...prev, profile: newProfile }));

      // آپدیت استیت سراسری در AuthContext (برای هدر و سایر بخش‌ها)
      updateUser(newProfile);

      toast.success("تغییرات با موفقیت ذخیره شد!", { id: toastId });
      return true;

    } catch (error) {
      console.error("Failed to update settings:", error);
      toast.error("خطا در ذخیره تغییرات.", { id: toastId });
      return false;
    }
  }, [updateUser]); // وابستگی به updateUser

  const ActiveComponent = tabs.find((tab) => tab.id === activeTab)?.component;

  // ۵. آماده‌سازی داده‌ها برای کامپوننت‌های فرزند
  // کامپوننت SecurityActivity انتظار id دارد در حالی که API ما _id برمی‌گرداند.
  const sessionsForComponent = useMemo(() => {
    return (dashboardData.sessions || []).map(session => ({
      ...session,
      id: session._id, // تبدیل _id به id
    }));
  }, [dashboardData.sessions]);

  // Ensure these hooks are always executed before any early return to avoid
  // conditional hook calls (fixes react-hooks/rules-of-hooks lint errors).
  React.useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Close sidebar when clicking outside (on overlay)
  const handleOverlayClick = React.useCallback(() => {
    if (isMobileMenuOpen) setIsMobileMenuOpen(false);
  }, [isMobileMenuOpen]);

  // اگر در سرور خطایی رخ داده باشد و پروفایل null باشد، یک پیام نمایش بده
  if (!dashboardData.profile) {
     return <div className="flex justify-center items-center min-h-screen text-red-500">خطا: اطلاعات پروفایل بارگذاری نشد. لطفاً دوباره تلاش کنید.</div>;
  }

  // ۶. ساخت پراپ‌های مشترک برای ارسال به کامپوننت‌های فرزند
  const componentProps = {
    data: {
      profile: dashboardData.profile,
      sessions: sessionsForComponent,
    },
    onUpdate: handleUpdate,
  };

  return (
    <>
      <Toaster position="top-right" />
      <div className="flex flex-col md:flex-row gap-6">
        {/* Mobile Menu Button */}
        <div className="md:hidden fixed top-4 right-4 z-50">
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 bg-white dark:bg-gray-800 rounded-xl shadow-lg"
          >
            <Icon name={isMobileMenuOpen ? "X" : "Menu"} className="w-6 h-6 text-gray-700 dark:text-gray-300" />
          </motion.button>
        </div>

        {/* Overlay for mobile sidebar */}
        {isMobileMenuOpen && windowWidth < 768 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-30 bg-black/40 backdrop-blur-sm"
            onClick={handleOverlayClick}
          />
        )}

        {/* Sidebar - Desktop and Mobile */}
        <AnimatePresence>
          {(isMobileMenuOpen || windowWidth >= 768) && (
            <motion.aside
              initial={{ x: -300, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -300, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={`$ {
                isMobileMenuOpen && windowWidth < 768
                  ? "fixed inset-0 z-40 bg-white/95 dark:bg-gray-800/95 backdrop-blur-xl w-64 h-full overflow-y-auto"
                  : "hidden md:block w-64"
              } bg-white/80 dark:bg-gray-800/80 backdrop-blur-lg rounded-2xl shadow-lg p-4 md:sticky md:top-20 h-fit`}
              style={{ pointerEvents: isMobileMenuOpen || windowWidth >= 768 ? "auto" : "none" }}
            >
              {/* Close button for mobile */}
              {isMobileMenuOpen && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="absolute top-4 right-4 p-2 text-gray-500 md:hidden"
                >
                  <Icon name="X" className="w-6 h-6" />
                </motion.button>
              )}

              <ul className="space-y-2 mt-14 md:mt-0">
                {tabs.map((tab) => (
                  <li key={tab.id}>
                    <motion.button
                      whileTap={{ scale: 0.98 }}
                      className={`w-full text-right py-3 px-4 rounded-xl transition-all ${
                        activeTab === tab.id
                          ? "bg-primary-500 text-white shadow-md font-medium"
                          : "text-gray-600 dark:text-gray-300 hover:bg-primary-50 dark:hover:bg-gray-700"
                      }`}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setIsMobileMenuOpen(false); // Instantly close sidebar on tab select
                      }}
                    >
                      {tab.label}
                    </motion.button>
                  </li>
                ))}
              </ul>
            </motion.aside>
          )}
        </AnimatePresence>

        <motion.main className="flex-1">
          <AnimatePresence mode="wait">
            {ActiveComponent && (
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
              >
                {/* ۷. ارسال پراپ‌ها به کامپوننت فعال */}
                <ActiveComponent {...componentProps} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.main>
      </div>
    </>
  );
};