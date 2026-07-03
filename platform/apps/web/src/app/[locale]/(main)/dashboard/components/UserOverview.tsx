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
  const { profile } = data;
  const { user } = useAuth();

  const displayName =
    profile?.firstName ||
    profile?.lastName ||
    user?.firstName ||
    profile?.username ||
    profile?.email ||
    "New User";

  return (
    <section className="space-y-6 opacity-0 animate-fade-in">
      {/* User Profile Header */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 sm:p-6 transition-colors duration-300">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="flex items-center gap-4 sm:gap-6 min-w-0">
            <div className="relative group shrink-0">
              {profile?.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt="User avatar"
                  width={96}
                  height={96}
                  className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-gray-200 dark:border-white/10 group-hover:scale-105 transition-transform duration-300 ring-1 ring-purple-500/30"
                />
              ) : (
                <div className="w-16 h-16 sm:w-24 sm:h-24 rounded-2xl bg-gradient-to-br from-purple-500 to-purple-600 flex items-center justify-center border-2 border-gray-200 dark:border-white/10 group-hover:scale-105 transition-transform duration-300 ring-1 ring-purple-500/30">
                  <Icon name="User" className="w-8 h-8 sm:w-12 sm:h-12 text-white" />
                </div>
              )}
              <button
                onClick={() => toast.success(t('featureUnderDev'))}
                className="absolute bottom-0 right-0 p-1.5 bg-white dark:bg-[#101015] border border-gray-300 dark:border-purple-500/50 rounded-xl hover:bg-purple-500 hover:text-white transition-all duration-200 text-purple-600 dark:text-purple-400 hover:scale-110 shadow-md"
              >
                <Icon name="Edit" className="w-4 h-4" />
              </button>
            </div>

            <div className="min-w-0 flex-1">
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mb-1 tracking-tight truncate">
                {displayName}
              </h2>

              <p className="text-sm text-gray-500 dark:text-gray-400 truncate">
                {profile?.role || user?.roles?.[0] || "User"}
              </p>

              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-50 dark:bg-purple-500/20 text-purple-700 dark:text-purple-400 rounded-full text-xs font-medium border border-purple-200 dark:border-purple-500/20">
                  <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse"></span>
                  {profile?.isVerified ? "Verified Account" : "Active"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Account Information */}
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl overflow-hidden transition-colors duration-300">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-200 dark:border-white/5">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Account Information
          </h3>
        </div>

        <div className="divide-y divide-gray-200 dark:divide-white/5">
          <div className="px-4 sm:px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-default">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-[#2a2a30] flex items-center justify-center shrink-0">
                <Icon name="User" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>

              <div className="min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400">Username</p>
                <p className="text-base font-medium text-gray-900 dark:text-white truncate">
                  {profile?.username || user?.firstName || profile?.email?.split("@")[0] || "Not set"}
                </p>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-default">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-[#2a2a30] flex items-center justify-center shrink-0">
                <Icon name="Calendar" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>

              <div className="min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400">Member Since</p>
                <p className="text-base font-medium text-gray-900 dark:text-white truncate">
                  {profile?.createdAt
                    ? new Date(profile.createdAt).toLocaleDateString("en-US", { month: 'long', day: 'numeric', year: 'numeric' })
                    : "Unknown"}
                </p>
              </div>
            </div>
          </div>

          <div className="px-4 sm:px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-white/5 transition-colors cursor-default">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gray-100 dark:bg-[#2a2a30] flex items-center justify-center shrink-0">
                <Icon name="Award" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
              </div>

              <div className="min-w-0">
                <p className="text-sm text-gray-500 dark:text-gray-400">Role</p>
                <p className="text-base font-medium text-gray-900 dark:text-white capitalize truncate">
                  {profile?.role || user?.roles?.[0] || "User"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick User Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-5 hover:scale-[1.02] transition-transform duration-300 cursor-default">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Orders</p>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white">0</p>
        </div>

        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-5 hover:scale-[1.02] transition-transform duration-300 cursor-default">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Support Tickets</p>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white">0</p>
        </div>

        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-5 hover:scale-[1.02] transition-transform duration-300 cursor-default">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Wallet Balance</p>
          <p className="text-2xl font-extrabold text-purple-600 dark:text-purple-400">$0</p>
        </div>

        <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-5 hover:scale-[1.02] transition-transform duration-300 cursor-default">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Saved Addresses</p>
          <p className="text-2xl font-extrabold text-gray-900 dark:text-white">0</p>
        </div>
      </div>
    </section>
  );
};

export default UserOverview;