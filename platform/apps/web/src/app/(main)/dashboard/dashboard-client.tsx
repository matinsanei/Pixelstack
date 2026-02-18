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
import UserTickets from "./components/UserTickets";
import UserOrders from "./components/UserOrders";
import UserWallet from "./components/UserWallet";

// لیست تب‌ها
const tabs = [
    { id: "overview", label: "پروفایل", icon: "User", component: UserOverview },
    { id: "orders", label: "سفارشات", icon: "ShoppingBag", component: UserOrders },
    { id: "wallet", label: "کیف پول", icon: "Wallet", component: UserWallet },
    { id: "tickets", label: "تیکت‌ها", icon: "MessageSquare", component: UserTickets },
    { id: "addresses", label: "آدرس‌ها", icon: "MapPin", component: UserAddresses },
    { id: "contact", label: "تماس", icon: "Phone", component: ContactAuth },
    { id: "security", label: "امنیت", icon: "Shield", component: SecurityActivity },
    { id: "data", label: "داده‌ها", icon: "Database", component: DataManagement },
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
  const [isMounted, setIsMounted] = React.useState(false);

  // Set mounted state after hydration
  React.useEffect(() => {
    setIsMounted(true);
    setWindowWidth(window.innerWidth);
  }, []);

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
      
      {/* Mobile Dashboard Header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 backdrop-blur-lg bg-white/95 dark:bg-gray-800/95">
        <div className="flex items-center justify-between h-16 px-4">
          {/* Hamburger Menu Button */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 bg-primary-600 dark:bg-primary-500 rounded-lg shadow-md hover:bg-primary-700 dark:hover:bg-primary-600 transition-colors"
          >
            <Icon name={isMobileMenuOpen ? "X" : "Menu"} className="w-5 h-5 text-white" />
          </motion.button>
          
          {/* Title */}
          <h1 className="text-lg font-bold text-primary-600 dark:text-primary-400">داشبورد من</h1>
          
          {/* Right spacer for balance */}
          <div className="w-9"></div>
        </div>
      </div>
      
      <div className="pt-6 lg:pt-0 p-4 md:p-6 lg:p-8 sm:pt-2 " >
        <div className="flex flex-col lg:flex-row gap-4 md:gap-6 max-w-full">

        {/* Overlay for mobile sidebar */}
        {isMobileMenuOpen && windowWidth < 768 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 z-[55] bg-black/40 backdrop-blur-sm"
            onClick={handleOverlayClick}
          />
        )}

        {/* Sidebar - Desktop and Mobile */}
        <AnimatePresence>
          {((isMobileMenuOpen && isMounted) || windowWidth >= 768) && (
            <motion.aside
              initial={isMounted && windowWidth < 768 ? { x: 300, opacity: 0 } : { x: 0, opacity: 1 }}
              animate={{ x: 0, opacity: 1 }}
              exit={isMounted && windowWidth < 768 ? { x: 300, opacity: 0 } : { x: 0, opacity: 1 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className={`${
                isMobileMenuOpen && windowWidth < 768
                  ? "fixed top-0 right-0 z-[60] bg-gradient-to-br from-white via-white to-primary-50/20 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-2xl w-72 h-full overflow-y-auto border-l border-gray-200/50 dark:border-gray-700/50 shadow-2xl"
                  : "hidden md:block w-72"
              } bg-gradient-to-br from-white/90 via-white/80 to-primary-50/30 dark:from-gray-800/90 dark:via-gray-800/80 dark:to-primary-950/30 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/60 dark:border-gray-700/60 p-5 md:sticky md:top-24 h-fit`}
              style={{ pointerEvents: (isMobileMenuOpen && isMounted) || windowWidth >= 768 ? "auto" : "none" }}
            >
              {/* Close button for mobile */}
              {isMobileMenuOpen && windowWidth < 768 && (
                <motion.button
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="absolute top-4 left-4 p-2 text-gray-500 md:hidden rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700"
                >
                  <Icon name="X" className="w-6 h-6" />
                </motion.button>
              )}

              <ul className="space-y-1.5 mt-14 md:mt-0">
                {tabs.map((tab) => (
                  <li key={tab.id}>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      whileHover={{ scale: 1.01, x: 2 }}
                      transition={{ type: "spring", stiffness: 500, damping: 20 }}
                      className={`w-full flex items-center gap-3 text-right py-3 px-4 rounded-xl transition-all duration-200 font-medium group relative overflow-hidden ${
                        activeTab === tab.id
                          ? "bg-gradient-to-r from-primary-600 via-primary-500 to-blue-500 text-white shadow-lg shadow-primary-500/30 dark:shadow-primary-500/20"
                          : "text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/60 hover:shadow-sm"
                      }`}
                      onClick={() => {
                        setActiveTab(tab.id);
                        setIsMobileMenuOpen(false);
                      }}
                    >
                      <div className={`p-2 rounded-lg transition-all ${
                        activeTab === tab.id 
                          ? "bg-white/20" 
                          : "bg-gray-100 dark:bg-gray-800 group-hover:bg-primary-50 dark:group-hover:bg-gray-700"
                      }`}>
                        <Icon name={tab.icon as "User" | "ShoppingBag" | "Wallet" | "MessageSquare" | "MapPin" | "Phone" | "Shield" | "Database"} className={`w-4 h-4 ${
                          activeTab === tab.id 
                            ? "text-white" 
                            : "text-gray-600 dark:text-gray-400 group-hover:text-primary-600 dark:group-hover:text-primary-400"
                        }`} />
                      </div>
                      <span className="flex-1 truncate">{tab.label}</span>
                      {activeTab === tab.id && (
                        <motion.div
                          layoutId="activeTabIndicator"
                          className="w-1.5 h-1.5 bg-white rounded-full"
                          transition={{ type: "spring", stiffness: 500, damping: 30 }}
                        />
                      )}
                    </motion.button>
                  </li>
                ))}
              </ul>
            </motion.aside>
          )}
        </AnimatePresence>

        <motion.main className="flex-1 min-w-0 overflow-x-hidden">
          <AnimatePresence mode="wait">
            {ActiveComponent && (
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                transition={{ duration: 0.3 }}
                className="w-full"
              >
                {/* ۷. ارسال پراپ‌ها به کامپوننت فعال */}
                <ActiveComponent {...componentProps} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.main>
        </div>
      </div>

      {/* Mobile navigation bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 py-2 px-4 lg:hidden z-50">
        <div className="flex justify-around items-center max-w-md mx-auto">
          {/* خانه */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setActiveTab("overview");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`flex flex-col items-center px-3 py-1.5 ${
              activeTab === "overview" 
                ? "text-primary-600 dark:text-primary-400" 
                : "text-gray-500 dark:text-gray-400"
            }`}
          >
            <Icon name="Home" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">خانه</span>
          </motion.button>
          
          {/* دسته بندی */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsMobileMenuOpen(true)}
            className="flex flex-col items-center px-3 py-1.5 text-gray-500 dark:text-gray-400"
          >
            <Icon name="Grid" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">دسته بندی</span>
          </motion.button>
          
          {/* سبد خرید */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setActiveTab("orders");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`flex flex-col items-center px-3 py-1.5 ${
              activeTab === "orders" 
                ? "text-primary-600 dark:text-primary-400" 
                : "text-gray-500 dark:text-gray-400"
            }`}
          >
            <Icon name="ShoppingCart" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">سبد خرید</span>
          </motion.button>
          
          {/* پروفایل */}
          <motion.button
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setActiveTab("overview");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className={`flex flex-col items-center px-3 py-1.5 ${
              activeTab === "overview" 
                ? "text-primary-600 dark:text-primary-400" 
                : "text-gray-500 dark:text-gray-400"
            }`}
          >
            <Icon name="User" className="w-5 h-5" />
            <span className="text-[10px] mt-0.5">پروفایل</span>
          </motion.button>
        </div>
      </div>
    </>
  );
};