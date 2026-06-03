// src/app/(auth)/dashboard/components/UserOverview.tsx
import React from "react";
import Image from "next/image";
import toast from "react-hot-toast";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";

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
  const { profile } = data;
  const { user } = useAuth();

  // Best-effort display name: API profile (settings) → Auth user → fallback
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
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-6">
            <div className="relative group">
              {profile?.avatarUrl ? (
                <Image
                  src={profile.avatarUrl}
                  alt="User avatar"
                  width={96}
                  height={96}
                  className="w-24 h-24 rounded-lg object-cover border-2 border-gray-200 dark:border-gray-700 group-hover:scale-105 transition-transform duration-300"
                />
              ) : (
                <div className="w-24 h-24 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center border-2 border-gray-200 dark:border-gray-700 group-hover:scale-105 transition-transform duration-300">
                  <Icon name="User" className="w-12 h-12 text-white" />
                </div>
              )}
              <button
                onClick={() => toast.success("This feature is currently under development.")}
                className="absolute bottom-0 right-0 p-1.5 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                <Icon name="Edit" className="w-4 h-4 text-gray-600 dark:text-gray-400" />
              </button>
            </div>

            <div>
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                {displayName}
              </h2>

              <p className="text-sm text-gray-500 dark:text-gray-400">
                {profile?.role || user?.roles?.[0] || "User"}
              </p>

              <div className="flex items-center gap-2 mt-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 rounded text-xs font-medium border border-green-200 dark:border-green-800">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                  {profile?.isVerified ? "Verified Account" : "Active"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Account Information */}
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
            Account Information
          </h3>
        </div>

        <div className="divide-y divide-gray-200 dark:divide-gray-700">
          <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                <Icon name="User" className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </div>

              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Username</p>
                <p className="text-base font-medium text-gray-900 dark:text-white">
                  {profile?.username || user?.firstName || profile?.email?.split("@")[0] || "Not set"}
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                <Icon name="Calendar" className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </div>

              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Member Since</p>
                <p className="text-base font-medium text-gray-900 dark:text-white">
                  {profile?.createdAt
                    ? new Date(profile.createdAt).toLocaleDateString("en-US")
                    : "Unknown"}
                </p>
              </div>
            </div>
          </div>

          <div className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                <Icon name="Award" className="w-5 h-5 text-gray-600 dark:text-gray-400" />
              </div>

              <div>
                <p className="text-sm text-gray-500 dark:text-gray-400">Role</p>
                <p className="text-base font-medium text-gray-900 dark:text-white capitalize">
                  {profile?.role || user?.roles?.[0] || "User"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick User Statistics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Orders</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">0</p>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Support Tickets</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">0</p>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Wallet Balance</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">$0</p>
        </div>

        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-4">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-1">Saved Addresses</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white">0</p>
        </div>
      </div>
    </section>
  );
};

export default UserOverview;