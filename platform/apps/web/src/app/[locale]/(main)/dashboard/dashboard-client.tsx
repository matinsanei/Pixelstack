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
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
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
      <div className="lg:hidden fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-[#101015] to-[#090910]/95 border-b border-gray-800/50">
        <div className="flex items-center justify-between h-16 px-4">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2.5 bg-gray-800/50 rounded-xl active:scale-95 transition-all duration-200 hover:bg-purple-900/30 border border-gray-700/50"
          >
            <Icon name={isMobileMenuOpen ? "X" : "Menu"} className="w-5 h-5 text-white" />
          </button>
          <h1 className="text-lg font-bold text-white">{t("myDashboard")}</h1>
          <div className="flex items-center">
            {dashboardData.profile?.avatarUrl && dashboardData.profile.avatarUrl.trim() !== '' ? (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 border-2 border-gray-800 overflow-hidden">
                <img 
                  src={dashboardData.profile.avatarUrl} 
                  alt={dashboardData.profile.firstName || "User"}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : dashboardData.profile?.firstName ? (
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center border-2 border-gray-800">
                <span className="text-xs font-bold text-white">
                  {dashboardData.profile.firstName.charAt(0)}
                </span>
              </div>
            ) : null}
          </div>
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
                ? `fixed top-0 right-0 z-[111] w-80 h-full overflow-y-auto shadow-2xl transition-transform duration-400 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform bg-gradient-to-b from-[#101015] to-[#090910] ${
                    isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
                  }`
                : "hidden lg:block w-80 sticky top-24 h-fit"
              }
              rounded-l-3xl border-r border-gray-800/50 p-6
            `}
            style={{
              pointerEvents: !isMobile || isMobileMenuOpen ? "auto" : "none",
              overscrollBehavior: "contain",
            }}
          >
            {isMobile && (
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute top-6 left-6 p-2.5 text-white rounded-xl hover:bg-purple-900/30 transition-all duration-200 border border-gray-700/50"
              >
                <Icon name="X" className="w-5 h-5" />
              </button>
            )}

            {/* ─── User Profile Circle ───────────────────────────────────── */}
            <div className="mb-8 mt-12 lg:mt-0 flex flex-col items-center">
              <div className="relative mb-4">
                <div className="w-24 h-24 rounded-full bg-gradient-to-br from-purple-600 to-blue-500 flex items-center justify-center border-4 border-gray-800/50">
                  {dashboardData.profile?.avatarUrl && dashboardData.profile.avatarUrl.trim() !== '' ? (
                    <img 
                      src={dashboardData.profile.avatarUrl} 
                      alt={dashboardData.profile.firstName || "User"}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <Icon name="User" className="w-10 h-10 text-white" />
                  )}
                </div>
                <div className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full bg-green-500 border-4 border-gray-900 flex items-center justify-center">
                  <Icon name="Check" className="w-5 h-5 text-white" />
                </div>
              </div>
              
              <h2 className="text-xl font-bold text-white text-center mb-1">
                {dashboardData.profile?.firstName ? dashboardData.profile.firstName : t("user")}
              </h2>
              <p className="text-gray-400 text-sm text-center">
                {dashboardData.profile?.email || "user@example.com"}
              </p>
            </div>

            {/* ─── Navigation Tabs ───────────────────────────────────────── */}
            <ul className="space-y-2">
              {tabs.map((tab) => (
                <li key={tab.id}>
                  <button
                    className={`
                      w-full flex items-center gap-4 py-3.5 px-4 rounded-2xl transition-all duration-200 font-semibold group
                      ${activeTab === tab.id
                        ? "bg-gradient-to-r from-purple-600/20 to-blue-600/20 text-white border border-purple-500/30 shadow-lg shadow-purple-500/10"
                        : "text-gray-300 hover:bg-gray-800/50 hover:text-white hover:translate-x-1"
                      }
                    `}
                    onClick={() => handleTabChange(tab.id)}
                  >
                    <div className={`
                      w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                      ${activeTab === tab.id
                        ? "bg-gradient-to-br from-purple-600 to-blue-500"
                        : "bg-gray-800/70 group-hover:bg-purple-900/30"
                      }
                    `}>
                      <Icon
                        name={tab.icon as any}
                        className={`
                          w-5 h-5
                          ${activeTab === tab.id
                            ? "text-white"
                            : "text-gray-400 group-hover:text-purple-300"
                          }
                        `}
                      />
                    </div>
                    <div className="flex-1 text-left">
                      <span className="text-base font-semibold">{t(tab.labelKey)}</span>
                    </div>
                    {activeTab === tab.id && (
                      <div className="w-2 h-2 rounded-full bg-gradient-to-r from-purple-500 to-blue-400 animate-pulse" />
                    )}
                  </button>
                </li>
              ))}
            </ul>

            {/* ─── Logout Button ─────────────────────────────────────────── */}
            <div className="mt-8 pt-6 border-t border-gray-800/50">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-3 py-4 px-4 rounded-2xl text-white bg-gradient-to-r from-red-600/20 to-red-500/20 border border-red-500/30 hover:from-red-600/30 hover:to-red-500/30 hover:border-red-400/50 transition-all duration-200 font-semibold group"
              >
                <div className="w-10 h-10 rounded-xl bg-red-900/40 flex items-center justify-center group-hover:bg-red-800/50">
                  <Icon name="LogOut" className="w-5 h-5 text-red-300" />
                </div>
                <span className="text-base">{t("common.logout")}</span>
              </button>
            </div>

            {/* ─── Enterprise Badge ─────────────────────────────────────── */}
            <div className="mt-6 pt-4 border-t border-gray-800/50">
              <div className="flex items-center gap-3 text-gray-400 text-sm">
                <Icon name="Shield" className="w-4 h-4 text-green-400" />
                <span className="font-medium">Enterprise Edition</span>
                <div className="ml-auto px-2 py-1 bg-gradient-to-r from-purple-700/30 to-blue-700/30 rounded-lg text-xs font-bold text-white">
                  v3.2
                </div>
              </div>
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