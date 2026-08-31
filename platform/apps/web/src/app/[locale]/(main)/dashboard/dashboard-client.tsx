"use client";

import React, { useState, useCallback, useMemo, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Toaster, toast } from "react-hot-toast";
import { useTranslations } from "next-intl";
import { useAuth } from "@/core/providers/AuthContext";
import api from "@/services/api";
import type { Profile, DashboardData } from "@/shared/types";

import UserOverview from "./components/UserOverview";
import AccountSecurity from "./components/AccountSecurity";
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
  { id: "contact", labelKey: "tabs.account", icon: "Mail", component: AccountSecurity },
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
    // Don't fetch with expired token — break infinite loop
    try {
      const p = accessToken.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
      const data = JSON.parse(atob(p + '='.repeat((4 - p.length % 4) % 4)));
      if (data.exp && data.exp * 1000 < Date.now() + 30000) {
        console.warn('[DashboardClient] Token expired locally — clearing session');
        fetch('/api/auth/session', { method: 'DELETE' }).catch(()=>{});
        return;
      }
    } catch {}
    setIsRefetching(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || '';
      const headers = { Authorization: `Bearer ${accessToken}` };
      const [settingsRes, sessionsRes] = await Promise.all([
        fetch(`${apiUrl}/api/me/settings`, { headers, cache: "no-store" }),
        fetch(`${apiUrl}/api/sessions/me`, { headers, cache: "no-store" }),
      ]);
      // Handle 401/429 explicitly — don't loop
      if (settingsRes.status === 401 || sessionsRes.status === 401) {
        console.warn('[DashboardClient] 401 — session expired, clearing');
        fetch('/api/auth/session', { method: 'DELETE' }).catch(()=>{});
        return;
      }
      if (settingsRes.status === 429 || sessionsRes.status === 429) {
        console.warn('[DashboardClient] 429 — rate limited, not retrying');
        return;
      }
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
      // Only auto-refetch once to prevent infinite loop (guard with isRefetching)
      fetchDashboardData();
    }
  }, [dashboardData.profile, accessToken, fetchDashboardData]);

  // ─── Update profile ─────────────────────────────────────────────────────
  const handleUpdate = useCallback(
    async (updatedProfileData: Partial<Profile>): Promise<boolean> => {
      const toastId = toast.loading(t("savingChanges"));
      try {
        const response = await api.patch("/api/me/settings", updatedProfileData);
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

  // Each tab component receives the full dashboard payload ({ profile, sessions })
  // plus the profile-update callback; individual components pick what they need.
  // Cast through `any` because the tab components have heterogeneous prop types.
  const ActiveComponent = tabs.find((tab) => tab.id === activeTab)?.component as
    | React.ComponentType<{
        data: DashboardData;
        onUpdate: (updatedProfileData: Partial<Profile>) => Promise<boolean>;
      }>
    | undefined;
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

      {/* ─── Mobile Header — sticky (روش بهتر از fixed + margin) ────── */}
      <div className="lg:hidden sticky top-0 z-40 bg-white/95 dark:bg-neutral-900/95 backdrop-blur-sm border-b border-gray-200 dark:border-neutral-800">
        <div className="flex items-center justify-between h-16 px-4">
          <button
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            className="p-2 text-gray-600 dark:text-neutral-300 hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
          >
            <Icon name={isMobileMenuOpen ? "X" : "Menu"} className="w-6 h-6" />
          </button>
          <h1 className="text-lg font-semibold text-gray-900 dark:text-white">{t("myDashboard")}</h1>
          <div className="flex items-center">
            {dashboardData.profile?.avatarUrl && dashboardData.profile.avatarUrl.trim() !== '' ? (
              <div className="w-8 h-8 rounded-full overflow-hidden bg-gray-100 dark:bg-neutral-800 border border-gray-200 dark:border-neutral-700">
                <img
                  src={dashboardData.profile.avatarUrl}
                  alt={dashboardData.profile.firstName || "User"}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : dashboardData.profile?.firstName ? (
              <div className="w-8 h-8 rounded-full bg-gray-100 dark:bg-neutral-800 flex items-center justify-center border border-gray-200 dark:border-neutral-700">
                <span className="text-xs font-semibold text-gray-600 dark:text-neutral-300">
                  {dashboardData.profile.firstName.charAt(0)}
                </span>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* ─── Main Container — بدون pt-20 اضافی چون هدر sticky خودش فضا میگیره */}
      <div className="pt-4 lg:pt-0 pb-20 md:pb-6 lg:pb-8 px-4 sm:px-6 lg:px-8 max-w-full">
        <div className="flex flex-col lg:flex-row gap-4 md:gap-8">

          {/* ─── Overlay ───────────────────────────────────────────────────── */}
          <div
            className={`fixed inset-0 z-[109] bg-black/50 backdrop-blur-sm transition-opacity duration-300 ease-in-out lg:hidden ${isMobileMenuOpen && isMounted ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}`}
            onClick={handleOverlayClick}
          />

          {/* ─── Sidebar — v3 minimal (#FAF9FF) ───────────────────────────── */}
          <aside
            className={`
              ${isMobile
                ? `fixed top-0 right-0 z-[111] w-[280px] sm:w-80 h-full overflow-y-auto bg-white dark:bg-neutral-900 shadow-2xl transition-transform duration-300 ease-in-out ${isMobileMenuOpen ? "translate-x-0" : "translate-x-full"
                }`
                : "hidden lg:block w-72 sticky top-24 h-fit bg-[#FAF9FF] dark:bg-[#1c1c22] border border-purple-100 dark:border-white/5 rounded-2xl shadow-sm shadow-purple-100/50 dark:shadow-xl dark:shadow-black/10"
              }
              p-6
            `}
            style={{
              pointerEvents: !isMobile || isMobileMenuOpen ? "auto" : "none",
              overscrollBehavior: "contain",
            }}
          >
            {isMobile && (
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="absolute top-5 right-5 p-2 text-gray-500 dark:text-neutral-400 hover:bg-gray-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
                dir="ltr"
              >
                <Icon name="X" className="w-5 h-5" />
              </button>
            )}

            {/* ─── User Profile Circle ───────────────────────────────────── */}
            <div className="mb-8 mt-4 lg:mt-0 flex flex-col items-center">
              <div className="w-20 h-20 mb-4 rounded-full bg-gray-100 dark:bg-neutral-800 flex items-center justify-center overflow-hidden border border-gray-200 dark:border-neutral-700">
                {dashboardData.profile?.avatarUrl && dashboardData.profile.avatarUrl.trim() !== '' ? (
                  <img
                    src={dashboardData.profile.avatarUrl}
                    alt={dashboardData.profile.firstName || "User"}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <Icon name="User" className="w-8 h-8 text-gray-400" />
                )}
              </div>

              <h2 className="text-xl font-semibold text-gray-900 dark:text-white text-center mb-1">
                {dashboardData.profile?.firstName ? dashboardData.profile.firstName : t("user")}
              </h2>
              <button
                onClick={() => handleTabChange("overview")}
                className={`mt-3 px-6 py-2 text-sm font-medium rounded-full transition-all border ${
                  activeTab === "overview"
                    ? "bg-[#F5F3FF] dark:bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-500/30 shadow-sm"
                    : "bg-gray-100 dark:bg-neutral-800 text-gray-700 dark:text-neutral-200 border-transparent hover:bg-[#F5F3FF] dark:hover:bg-purple-500/10 hover:text-purple-700 dark:hover:text-purple-300 hover:border-purple-200 dark:hover:border-purple-500/20"
                }`}
              >
                {t("tabs.profile")}
              </button>
            </div>

            {/* ─── Navigation Tabs ───────────────────────────────────────── */}
            <ul className="space-y-1 mt-6">
              {tabs.map((tab) => {
                if (tab.id === "overview") return null;
                const isActive = activeTab === tab.id;
                return (
                  <li key={tab.id}>
                    <button
                      className={`
                        group w-full flex items-center gap-3 py-3 px-4 rounded-xl transition-all font-medium
                        ${isActive
                          ? "bg-[#F5F3FF] dark:bg-purple-500/10 text-purple-700 dark:text-purple-300 shadow-sm"
                          : "bg-transparent text-gray-700 dark:text-neutral-400 hover:bg-[#F5F3FF]/70 dark:hover:bg-purple-500/5 hover:text-purple-700 dark:hover:text-purple-300"
                        }
                      `}
                      onClick={() => handleTabChange(tab.id)}
                    >
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 transition-all ${isActive ? "bg-purple-600 dark:bg-purple-500 scale-100" : "bg-transparent scale-75"}`} aria-hidden="true" />
                      <Icon
                        name={tab.icon as any}
                        className={`w-5 h-5 flex-shrink-0 transition-colors ${isActive ? "text-purple-600 dark:text-purple-400" : "text-gray-500 dark:text-neutral-500 group-hover:text-purple-600 dark:group-hover:text-purple-400"}`}
                      />
                      <span className="text-sm">{t(tab.labelKey)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* ─── Logout Button ─────────────────────────────────────────── */}
            <div className="mt-8 pt-4">
              <button
                onClick={handleLogout}
                className="w-full flex justify-center py-3 px-4 rounded-xl text-gray-700 dark:text-neutral-300 bg-gray-100 dark:bg-neutral-800 hover:bg-gray-200 dark:hover:bg-neutral-700 transition-colors font-medium text-sm"
              >
                {t("common.logout")}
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