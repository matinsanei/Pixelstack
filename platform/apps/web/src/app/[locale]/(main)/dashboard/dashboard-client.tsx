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
import { EmbroideryHoopIcon } from "@/shared/ui/EmbroideryIcons";
import SecurityActivity from "./components/SecurityActivity";
import DataManagement from "./components/DataManagement";
import UserAddresses from "./components/UserAddresses";
import UserTickets from "./components/UserTickets";
import UserOrders from "./components/UserOrders";
import UserWallet from "./components/UserWallet";
import UserAi from "@/features/social/ai-settings/UserAi";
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
  { id: "ai", labelKey: "tabs.ai", icon: "Sparkles", component: UserAi },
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
  const [isRefetching, setIsRefetching] = useState(false);

  const { updateUser, accessToken, logout } = useAuth();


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
    if (isMobileMenuOpen) {
      document.documentElement.style.overflow = "hidden";
    } else {
      document.documentElement.style.overflow = "";
    }
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [isMobileMenuOpen]);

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
    setIsMobileMenuOpen(false);
  }, []);

  // ─── Loading / Error states ────────────────────────────────────────────
  if (!dashboardData.profile) {
    if (isRefetching || !accessToken) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)]">
          <span className="flex h-12 w-12 items-center justify-center rounded-full border border-dashed border-[#5B7344]/40 dark:border-[#8CA86E]/40 text-[#5B7344] dark:text-[#8CA86E]">
            <Icon name="LoaderCircle" className="h-6 w-6 animate-spin" />
          </span>
          <p className="text-sm text-[var(--text-muted)]">{t("loadingDashboard")}</p>
        </div>
      );
    }
    return (
      <div className="flex min-h-screen items-center justify-center text-red-500">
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

  return (
    <>
      <Toaster position="top-right" />

      {/* ─── Mobile Header — linen/espresso strip ───── */}
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-[var(--border-subtle)] bg-[#FAF7F2]/90 px-3 backdrop-blur-md dark:bg-[#221E1B]/90 lg:hidden">
        <button
          onClick={() => setIsMobileMenuOpen(true)}
          aria-label="Open dashboard menu"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface)] enabled:active:scale-[0.96]"
        >
          <Icon name="Menu" className="h-[21px] w-[21px]" />
        </button>
        <h1 className="min-w-0 flex-1 truncate text-[15px] font-bold text-[var(--text-primary)]">{t("myDashboard")}</h1>
        <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          {dashboardData.profile?.avatarUrl && dashboardData.profile.avatarUrl.trim() !== '' ? (
            <img
              src={dashboardData.profile.avatarUrl}
              alt={dashboardData.profile.firstName || "User"}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              {dashboardData.profile?.firstName ? dashboardData.profile.firstName.charAt(0) : "?"}
            </span>
          )}
        </div>
      </header>

      {/* ─── Main Container ─────────────────────────────────────────────── */}
      <div className="px-4 pb-24 pt-4 sm:px-6 lg:px-8 lg:pb-8 lg:pt-8 max-w-full">
        <div className="flex flex-col gap-4 md:gap-8 lg:flex-row">

          {/* ─── Overlay ─────────────────────────────────────────────────── */}
          <div
            className={`fixed inset-0 z-[109] bg-black/40 backdrop-blur-[2px] transition-opacity duration-300 ease-out motion-reduce:transition-none lg:hidden ${isMobileMenuOpen ? "opacity-100" : "pointer-events-none opacity-0"}`}
            onClick={() => setIsMobileMenuOpen(false)}
            aria-hidden="true"
          />

          {/* ─── Sidebar — mobile slide-over (right anchored, RTL-native) +
               desktop sticky card in ONE element (no JS breakpoints) ──── */}
          <aside
            className={`fixed inset-y-0 right-0 z-[111] flex w-[290px] max-w-[86vw] flex-col overflow-y-auto overscroll-contain border-s border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-[0_0_60px_rgba(23,33,24,0.22)] transition-transform duration-300 ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none lg:static lg:inset-auto lg:top-24 lg:h-fit lg:w-72 lg:shrink-0 lg:rounded-xl lg:border lg:shadow-none lg:transition-none lg:translate-x-0 ${
              isMobileMenuOpen ? "max-lg:translate-x-0" : "max-lg:translate-x-full"
            }`}
            style={{ scrollbarWidth: "thin" }}
          >
            {/* Mobile drawer header */}
            <div className="mb-2 flex items-center justify-between lg:hidden">
              <span className="text-[15px] font-bold text-[var(--text-primary)]">{t("myDashboard")}</span>
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-muted)] enabled:active:scale-[0.96]"
              >
                <Icon name="X" className="h-5 w-5" />
              </button>
            </div>

            {/* ─── User Profile Circle ─────────────────────────────────── */}
            <div className="mb-5 flex flex-col items-center lg:mt-1 pb-5 border-b border-[var(--border-subtle)]/70">
              <div className="mb-3 flex h-20 w-20 items-center justify-center overflow-hidden rounded-full border border-dashed border-[#5B7344]/40 bg-[var(--bg-accent-soft)] text-[#5B7344] dark:border-[#8CA86E]/40 dark:text-[#8CA86E]">
                {dashboardData.profile?.avatarUrl && dashboardData.profile.avatarUrl.trim() !== '' ? (
                  <img
                    src={dashboardData.profile.avatarUrl}
                    alt={dashboardData.profile.firstName || "User"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <EmbroideryHoopIcon size={30} />
                )}
              </div>

              <h2 className="mb-1 text-center text-lg font-bold text-[var(--text-primary)]">
                {dashboardData.profile?.firstName ? dashboardData.profile.firstName : t("user")}
              </h2>
              <button
                onClick={() => handleTabChange("overview")}
                className={`mt-2 rounded-full border px-5 py-1.5 text-xs font-semibold transition-colors enabled:active:scale-[0.96] ${
                  activeTab === "overview"
                    ? "border-[#5B7344] bg-[#5B7344] text-[#FAF7F2] dark:border-[#8CA86E] dark:bg-[#8CA86E] dark:text-[#172118]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[#5B7344]"
                }`}
              >
                {t("tabs.profile")}
              </button>
            </div>

            {/* ─── Navigation Tabs ─────────────────────────────────────── */}
            <ul className="mt-3 space-y-0.5">
              {tabs.map((tab) => {
                if (tab.id === "overview") return null;
                const isActive = activeTab === tab.id;
                return (
                  <li key={tab.id}>
                    <button
                      className={`group flex w-full items-center gap-3 rounded-xl py-2.5 px-3 font-medium transition-colors enabled:active:scale-[0.98] ${
                        isActive
                          ? "bg-[var(--bg-accent-soft)] text-[#425531] dark:text-[#A3BC88] font-semibold"
                          : "text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)]"
                      }`}
                      onClick={() => handleTabChange(tab.id)}
                    >
                      <span
                        className={`h-1.5 w-1.5 shrink-0 rounded-full transition-opacity ${isActive ? "bg-[#5B7344] dark:bg-[#8CA86E] opacity-100" : "opacity-0"}`}
                        aria-hidden="true"
                      />
                      <Icon
                        name={tab.icon as any}
                        className={`h-4 w-4 shrink-0 transition-colors ${
                          isActive ? "text-[#5B7344] dark:text-[#8CA86E]" : "text-[var(--text-muted)] group-hover:text-[var(--text-primary)]"
                        }`}
                      />
                      <span className="text-sm">{t(tab.labelKey)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>

            {/* ─── Logout Button ───────────────────────────────────────── */}
            <div className="mt-auto pt-5 border-t border-[var(--border-subtle)]/70">
              <button
                onClick={handleLogout}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] py-2.5 px-4 text-sm font-medium text-[var(--text-secondary)] transition-colors hover:border-[#B84A39]/40 hover:text-[#B84A39] enabled:active:scale-[0.96]"
              >
                <Icon name="LogOut" className="h-4 w-4" />
                {t("common.logout")}
              </button>
            </div>
          </aside>

          {/* ─── Main Content ─────────────────────────────────────────────── */}
          <main className="min-w-0 flex-1">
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