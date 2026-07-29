import React from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";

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
  const { profile } = data;
  const { user } = useAuth();

  const displayName =
    profile?.firstName ||
    profile?.lastName ||
    user?.firstName ||
    profile?.username ||
    profile?.email ||
    t("newUser");

  return (
    <section className="space-y-5">
      {/* User Profile Header */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl p-5 sm:p-6 transition-colors duration-300">
        <div className="flex items-center gap-4 sm:gap-5">
          <div className="relative shrink-0">
            {profile?.avatarUrl ? (
              <Image
                src={profile.avatarUrl}
                alt={t("user")}
                width={96}
                height={96}
                className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl object-cover border border-gray-200 dark:border-white/10"
              />
            ) : (
              <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-2xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center border border-gray-200 dark:border-white/10">
                <Icon name="User" className="w-7 h-7 sm:w-10 sm:h-10 text-gray-400 dark:text-gray-500" />
              </div>
            )}
            <button
              onClick={() => toast.success(t('featureUnderDev'))}
              className="absolute -bottom-1 -right-1 p-1.5 bg-white dark:bg-[#101015] border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors text-gray-400 dark:text-gray-500"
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
            <div className="flex items-center gap-1.5 mt-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-full text-xs font-medium">
                <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                {profile?.isVerified ? t("verified") : t("active")}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Account Information */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl overflow-hidden transition-colors duration-300">
        <div className="px-5 py-4 border-b border-gray-100 dark:border-white/5">
          <h3 className="text-sm font-semibold text-gray-900 dark:text-white uppercase tracking-wider">
            {t("accountInformation")}
          </h3>
        </div>

        <div className="divide-y divide-gray-100 dark:divide-white/5">
          <div className="px-5 py-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0">
              <Icon name="User" className="w-4 h-4 text-gray-500 dark:text-gray-400" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-gray-400 dark:text-gray-500">{t("username")}</p>
              <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                {profile?.username || user?.firstName || profile?.email?.split("@")[0] || t("notSet")}
              </p>
            </div>
          </div>

          <div className="px-5 py-3.5 flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0">
              <Icon name="Calendar" className="w-4 h-4 text-gray-500 dark:text-gray-400" />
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
            <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-gray-800 flex items-center justify-center shrink-0">
              <Icon name="Award" className="w-4 h-4 text-gray-500 dark:text-gray-400" />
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

      {/* Quick Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: t("orders"), value: "0" },
          { label: t("tickets"), value: "0" },
          { label: t("wallet"), value: "$0" },
          { label: t("addresses"), value: "0" },
        ].map((stat) => (
          <div
            key={stat.label}
            className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl p-4 transition-colors duration-300"
          >
            <p className="text-xs text-gray-400 dark:text-gray-500 mb-1">{stat.label}</p>
            <p className="text-xl font-bold text-gray-900 dark:text-white">{stat.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

export default UserOverview;
