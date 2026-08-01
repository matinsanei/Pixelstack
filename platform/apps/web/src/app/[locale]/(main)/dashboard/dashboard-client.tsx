"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Toaster, toast } from "react-hot-toast";
import { useTranslations } from "next-intl";
import { useAuth } from "@/core/providers/AuthContext";
import api from "@/services/api";
import type { Profile, DashboardData } from "@/shared/types";

import UserOverview from "./components/UserOverview";
import ContactAuth from "./components/ContactAuth";
import Icon from "@/shared/ui/AppIcon";
import SecurityActivity from "./components/SecurityActivity";
import DataManagement from "./components/DataManagement";
import UserAddresses from "./components/UserAddresses";
import UserTickets from "./components/UserTickets";
import UserOrders from "./components/UserOrders";
import UserWallet from "./components/UserWallet";
import MobileFooter from "@/shared/layout/mobilefooter";

const tabs = [
  { id: "overview", labelKey: "tabs.profile", icon: "User", component: UserOverview },
  { id: "orders", labelKey: "tabs.orders", icon: "ShoppingBag", component: UserOrders },
  { id: "wallet", labelKey: "tabs.wallet", icon: "Wallet", component: UserWallet },
  { id: "tickets", labelKey: "tabs.tickets", icon: "MessageSquare", component: UserTickets },
  { id: "addresses", labelKey: "tabs.addresses", icon: "MapPin", component: UserAddresses },
  { id: "contact", labelKey: "tabs.contact", icon: "Phone", component: ContactAuth },
  { id: "security", labelKey: "tabs.security", icon: "Shield", component: SecurityActivity },
  { id: "data", labelKey: "tabs.data", icon: "Database", component: DataManagement },
];

interface DashboardClientProps {
  initialData: DashboardData;
}

export const DashboardClient: React.FC<DashboardClientProps> = ({ initialData }) => {
  const searchParams = useSearchParams();
  const router = useRouter();
  const t = useTranslations("dashboard");
  const initialTab = searchParams.get("tab") || "overview";
  const [activeTab, setActiveTab] = useState(initialTab);
  const [dashboardData, setDashboardData] = useState<DashboardData>(initialData);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [windowWidth, setWindowWidth] = useState<number>(1024);
  const [isMounted, setIsMounted] = useState(false);
  const [isRefetching, setIsRefetching] = useState(false);

  const { updateUser, accessToken, logout } = useAuth();

  // ─── Mount ────────────────────────────────────────────────────────────────
  useEffect(() => {
    setIsMounted(true);
    setWindowWidth(window.innerWidth);
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const handleTabChange = useCallback(
    (tabId: string) => {
      setActiveTab(tabId);
      setIsMobileMenuOpen(false);
      router.replace(`/dashboard?tab=${tabId}`, { scroll: false });
    },
    [router]
  );

  const handleLogout = useCallback(async () => {
    try {
      await logout();
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  }, [logout, router]);

  // ─── Body scroll lock for mobile menu ───────────────────────────────────
  useEffect(() => {
    if (isMobileMenuOpen && windowWidth < 1024) {
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [isMobileMenuOpen, windowWidth]);

  // ─── Fetch dashboard data ──────────────────────────────────────────────
  const fetchDashboardData = useCallback(async () => {
    if (!accessToken || isRefetching) return;
    setIsRefetching(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud";
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [settingsRes, sessionsRes] = await Promise.all([
        fetch(`${apiUrl}/api/me/settings`, { headers, cache: "no-store" }),
        fetch(`${apiUrl}/api/sessions/me`, { headers, cache: "no-store" }),
      ]);
      if (settingsRes.ok && sessionsRes.ok) {
        const settingsData = await settingsRes.json();
        const sessionsData = await sessionsRes.json();
        setDashboardData({
          profile: settingsData.settings,
          sessions: sessionsData.sessions,
        });
      }
    } catch (err) {
      console.error("[DashboardClient] Failed to refetch data:", err);
    } finally {
      setIsRefetching(false);
    }
  }, [accessToken, isRefetching]);

  useEffect(() => {
    if (!dashboardData.profile && accessToken) {
      fetchDashboardData();
    }
  }, [dashboardData.profile, accessToken, fetchDashboardData]);

  // ─── Update profile ─────────────────────────────────────────────────────
  const handleUpdate = useCallback(
    async (updatedProfileData: Partial<Profile>): Promise<boolean> => {
      const toastId = toast.loading(t("savingChanges"));
      try {
        const response = await api.patch("/me/settings", updatedProfileData);
        const newProfile: Profile = response.data.settings;
        setDashboardData((prev) => ({ ...prev, profile: newProfile }));
        updateUser(newProfile);
        toast.success(t("overview.changesSaved"), { id: toastId });
        return true;
      } catch (error) {
        console.error("Failed to update settings:", error);
        toast.error(t("overview.errorSaving"), { id: toastId });
        return false;
      }
    },
    [updateUser]
  );

  // ─── Memoized sessions ──────────────────────────────────────────────────
  const sessionsForComponent = useMemo(
    () => (dashboardData.sessions || []).map((s) => ({ ...s, id: s._id })),
    [dashboardData.sessions]
  );

  // ─── Overlay click ─────────────────────────────────────────────────────
  const handleOverlayClick = useCallback(() => {
    if (isMobileMenuOpen) setIsMobileMenuOpen(false);
  }, [isMobileMenuOpen]);

  // ─── Loading / Error states ────────────────────────────────────────────
  if (!dashboardData.profile) {
    if (isRefetching || !accessToken) {
      return (
        <div className="flex justify-center items-center min-h-screen">
          <div className="flex flex-col items-center gap-4">
            <div className="w-10 h-10 border-4 border-purple-600 border-t-transparent rounded-full animate-spin" />
            <p className="text-gray-500 dark:text-gray-400 text-sm">{t("loadingDashboard")}</p>
          </div>
        </div>
      );
    }
    return (
      <div className="flex justify-center items-center min-h-screen text-red-500">
        {t("errorProfile")}
      </div>
    );
  }

  const ActiveComponent = tabs.find((tab) => tab.id === activeTab)?.component;
  const componentProps = {
    data: {
      profile: dashboardData.profile,
      sessions: sessionsForComponent,
    },
    onUpdate: handleUpdate,
  };

  const isMobile = windowWidth < 1024;

  return (
    <>
      <Toaster position="top-right" />

      {/* ─── Mobile Header ─────────────────────────────────────────────────── */}
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-white/95 dark:bg-[#101015]/95 border-b border-gray-200 dark:border-gray-800">
        <div className="flex items-center justify-between h-16 px-4">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 bg-gray-100 dark:bg-gray-800 rounded-xl active:scale-95 transition-transform"
          >
            <Icon name={isMobileMenuOpen ? "X" : "Menu"} className="w-5 h-5 text-gray-700 dark:text-gray-300" />
          </button>
          <h1 className="text-lg font-semibold text-gray-800 dark:text-gray-200">{t("myDashboard")}</h1>
          <div className="w-9" />
        </div>
      </div>

      {/* ─── Main Container ───────────────────────────────────────────────── */}
      <div className="pt-4 lg:pt-0 pb-20 md:pb-6 lg:pb-8 px-4 sm:px-6 lg:px-8 max-w-full">
        <div className="flex flex-col lg:flex-row gap-4 md:gap-6">

          {/* ─── Overlay ───────────────────────────────────────────────────── */}
          <div
            className={`fixed inset-0 z-[109] bg-black/40 transition-opacity duration-300 ease-in-out lg:hidden ${isMobileMenuOpen && isMounted ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
            onClick={handleOverlayClick}
          />

          {/* ─── Sidebar ───────────────────────────────────────────────────── */}
          <aside
            className={`
              ${isMobile
                ? `fixed top-0 right-0 z-[111] w-72 h-full overflow-y-auto border-l border-gray-200 dark:border-gray-800 shadow-2xl transition-transform duration-400 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform bg-white dark:bg-[#101015] ${
                    isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
                  }`
                : "hidden lg:block w-72 sticky top-24 h-fit"
              }
              rounded-2xl shadow-xl shadow-gray-200/50 dark:shadow-purple-500/10 border border-gray-200 dark:border-gray-800 p-5
            `}
            style={{
              pointerEvents: !isMobile || isMobileMenuOpen ? "auto" : "none",
              overscrollBehavior: "contain",
            }}
          >
            {isMobile && (
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute top-4 left-4 p-2 text-gray-400 dark:text-gray-500 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
              >
                <Icon name="X" className="w-5 h-5" />
              </button>
            )}

            <ul className="space-y-1 mt-12 lg:mt-0">
              {tabs.map((tab) => (
                <li key={tab.id}>
                  <button
                    className={`
                      w-full flex items-center gap-3 py-2.5 px-3.5 rounded-xl transition-colors duration-150 font-medium group
                      ${activeTab === tab.id
                        ? "bg-gray-100 dark:bg-gray-800 text-gray-900 dark:text-white"
                        : "text-gray-600 dark:text-gray-400 hover:bg-gray-50 dark:hover:bg-gray-800/50 hover:text-gray-900 dark:hover:text-white"
                      }
                    `}
                    onClick={() => handleTabChange(tab.id)}
                  >
                    <Icon
                      name={tab.icon as any}
                      className={`
                        w-[18px] h-[18px] flex-shrink-0
                        ${activeTab === tab.id
                          ? "text-gray-900 dark:text-white"
                          : "text-gray-400 dark:text-gray-500 group-hover:text-gray-600 dark:group-hover:text-gray-300"
                        }
                      `}
                    />
                    <span className="flex-1 text-sm truncate">{t(tab.labelKey)}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-4 pt-4 border-t border-gray-100 dark:border-gray-800">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 py-2.5 px-3.5 rounded-xl text-gray-500 dark:text-gray-500 hover:bg-gray-50 dark:hover:bg-gray-800/50 hover:text-gray-700 dark:hover:text-gray-300 transition-colors font-medium"
              >
                <Icon name="LogOut" className="w-[18px] h-[18px] flex-shrink-0" />
                <span className="text-sm">{t("common.logout")}</span>
              </button>
            </div>
          </aside>

          {/* ─── Main Content ─────────────────────────────────────────────── */}
          <main className="flex-1 min-w-0">
            {ActiveComponent && (
              <div key={activeTab} className="w-full">
                <ActiveComponent {...componentProps} />
              </div>
            )}
          </main>
        </div>
      </div>

      <MobileFooter />
    </>
  );
};