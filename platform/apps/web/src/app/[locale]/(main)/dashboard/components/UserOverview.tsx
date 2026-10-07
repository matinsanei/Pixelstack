"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations, useLocale } from "next-intl";
import { useRouter } from "next/navigation";

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'https://api.artemify.cloud')
  : (process.env.NEXT_PUBLIC_API_URL || 'https://api.artemify.cloud');

interface Profile {
  avatarUrl?: string;
  username?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  role?: string;
  roles?: string[];
  createdAt?: string | number | Date;
  status?: string;
  isVerified?: boolean;
}

interface UserOverviewProps {
  data: {
    profile: Profile | null | undefined;
  };
}

const UserOverview: React.FC<UserOverviewProps> = ({ data }) => {
  const t = useTranslations("dashboard.overview");
  const tc = useTranslations("dashboard");
  const locale = useLocale();
  const router = useRouter();
  const { profile } = data;
  const { user, accessToken } = useAuth();

  const displayName =
    profile?.firstName ||
    profile?.lastName ||
    user?.firstName ||
    profile?.username ||
    profile?.email ||
    t("newUser");

  // ─── Real counts (SSR was hardcoded "0") ───────────────────────────────
  const [stats, setStats] = useState<{ orders: number | null; tickets: number | null; addresses: number | null; wallet: number | null }>({
    orders: null, tickets: null, addresses: null, wallet: null,
  });

  useEffect(() => {
    if (!accessToken) return;
    const h = { Authorization: `Bearer ${accessToken}` } as const;
    let cancelled = false;
    (async () => {
      try {
        const [ordRes, tickRes, addrRes, wTxRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/orders?limit=1`, { headers: h }),
          fetch(`${API_BASE_URL}/api/tickets?limit=1`, { headers: h }),
          fetch(`${API_BASE_URL}/api/addresses`, { headers: h }),
          fetch(`${API_BASE_URL}/api/wallet/transactions?limit=1`, { headers: h }),
        ]);
        const [ordJ, tickJ, addrJ, wTxJ] = await Promise.all([
          ordRes.ok ? ordRes.json() : null,
          tickRes.ok ? tickRes.json() : null,
          addrRes.ok ? addrRes.json() : null,
          wTxRes.ok ? wTxRes.json() : null,
        ]);
        if (cancelled) return;
        setStats({
          // ordersService returns { total } — use it (16 for your admin user), not data.length (1)
          orders: typeof ordJ?.total === 'number' ? ordJ.total : (Array.isArray(ordJ?.data) ? ordJ.data.length : 0),
          // tickets same: admin sees all (6) via total
          tickets: typeof tickJ?.total === 'number' ? tickJ.total : (Array.isArray(tickJ?.data) ? tickJ.data.length : 0),
          // addresses returns { data: [...] } without total
          addresses: Array.isArray(addrJ?.data) ? addrJ.data.length : 0,
          // wallet tx: { total } — 0 for this user (balance also 0)
          wallet: typeof wTxJ?.total === 'number' ? wTxJ.total : (Array.isArray(wTxJ?.data) ? wTxJ.data.length : 0),
        });
      } catch (e) {
        console.error('[UserOverview] stats fetch failed', e);
      }
    })();
    return () => { cancelled = true; };
  }, [accessToken]);

  return (
    <section className="space-y-5">
      {/* 1. Profile Card — clean white, purple halo on avatar (no gradient) */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl p-5 sm:p-6 shadow-sm">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="relative shrink-0">
            <div className="rounded-2xl p-[3px] bg-[#F3F0FF] dark:bg-purple-500/20">
              {profile?.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt={t("user")}
                  width={96}
                  height={96}
                  className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl object-cover border-[3px] border-white dark:border-[#1c1c22] block"
                />
              ) : (
                <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-xl bg-[#F3F0FF] dark:bg-[#2a2a30] flex items-center justify-center border-[3px] border-white dark:border-[#1c1c22]">
                  <Icon name="User" className="w-7 h-7 sm:w-10 sm:h-10 text-[#7C3AED] dark:text-purple-400" />
                </div>
              )}
            </div>
            <button
              onClick={() => toast.success(t('featureUnderDev'))}
              className="absolute -bottom-1 -right-1 p-1.5 bg-white dark:bg-[#2a2a30] border border-gray-200 dark:border-white/10 rounded-lg hover:bg-gray-50 dark:hover:bg-white/10 transition-colors text-[#7C3AED] shadow-sm"
            >
              <Icon name="Edit" className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <h2 className="text-lg sm:text-xl font-bold text-gray-900 dark:text-white truncate">
              {displayName}
            </h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 truncate mt-0.5">
              {profile?.role || user?.roles?.[0] || t("roleUser")}
            </p>
            <div className="flex items-center gap-1.5 mt-2.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/20 rounded-full text-xs font-bold">
                <Icon name="Check" size={12} weight="bold" className="text-emerald-600 dark:text-emerald-400" />
                {profile?.isVerified ? t("verified") : t("active")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 3. Info Rows — icon boxes with light purple bg */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl overflow-hidden transition-colors duration-300 shadow-sm">
        <div className="px-5 py-4 border-b border-gray-100 dark:border-white/5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">
            {t("accountInformation")}
          </h3>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-white/5">
          <div className="px-5 py-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F3F0FF] dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/20 flex items-center justify-center shrink-0">
              <Icon name="User" className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-gray-400 dark:text-gray-500">{t("username")}</p>
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                {profile?.username || user?.firstName || profile?.email?.split("@")[0] || t("notSet")}
              </p>
            </div>
          </div>

          <div className="px-5 py-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F3F0FF] dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/20 flex items-center justify-center shrink-0">
              <Icon name="Calendar" className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-gray-400 dark:text-gray-500">{t("memberSince")}</p>
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                {profile?.createdAt
                  ? new Date(profile.createdAt).toLocaleDateString("en-US", { month: 'long', day: 'numeric', year: 'numeric' })
                  : t("unknown")}
              </p>
            </div>
          </div>

          <div className="px-5 py-3.5 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#F3F0FF] dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/20 flex items-center justify-center shrink-0">
              <Icon name="Award" className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-gray-400 dark:text-gray-500">{t("role")}</p>
              <p className="text-sm font-medium text-gray-900 dark:text-white capitalize truncate">
              {profile?.role || user?.roles?.[0] || t("user")}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Stat Cards — real data, clickable to tab */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        {[
          { label: t("orders"), value: stats.orders, icon: "ShoppingBag", tab: "orders" },
          { label: t("wallet"), value: stats.wallet, icon: "Wallet", tab: "wallet" },
          { label: t("tickets"), value: stats.tickets, icon: "MessageSquare", tab: "tickets" },
          { label: t("addresses"), value: stats.addresses, icon: "MapPin", tab: "addresses" },
        ].map((stat) => (
          <div
            key={stat.label}
            role="button"
            tabIndex={0}
            onClick={() => router.push(`/${locale}/dashboard?tab=${stat.tab}`)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); router.push(`/${locale}/dashboard?tab=${stat.tab}`); } }}
            className="bg-white dark:bg-[#1c1c22] border border-gray-100 dark:border-white/5 rounded-2xl p-4 sm:p-5 transition-all duration-300 cursor-pointer hover:shadow-md hover:border-purple-200 dark:hover:border-purple-500/20 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
            style={{ boxShadow: '0 4px 12px rgba(124, 58, 237, 0.08)' }}
          >
            <div className="w-10 h-10 rounded-xl bg-[#F3F0FF] dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/20 flex items-center justify-center mb-3">
              <Icon name={stat.icon} className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
            </div>
            <p className="text-xs font-medium text-gray-500 dark:text-gray-400 mb-1">{stat.label}</p>
            {stat.value === null ? (
              <div className="h-8 w-12 bg-gray-100 dark:bg-white/10 rounded-lg animate-pulse" />
            ) : (
              <p className="text-2xl font-extrabold text-black dark:text-white tracking-tight">{stat.value}</p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
};

export default UserOverview;
