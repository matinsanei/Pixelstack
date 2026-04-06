'use client';

import React from 'react';
import Link from 'next/link';
import { AuthGuard } from '@/features/auth/guards/AuthGuard';
import { useAuth } from '@/core/providers/AuthContext';
import UserOrders from '@/app/(main)/dashboard/components/UserOrders';
import UserWallet from '@/app/(main)/dashboard/components/UserWallet';
import UserAddresses from '@/app/(main)/dashboard/components/UserAddresses';

function AccountDashboard() {
  const { user } = useAuth();

  const displayName =
    user?.authMethods?.email?.email ||
    user?.username ||
    'User';

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 py-8 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            Welcome back, <span className="text-blue-600 dark:text-blue-400">{displayName}</span>
          </h1>
          <p className="mt-1 text-gray-500 dark:text-gray-400">Manage your orders, wallet, and addresses</p>
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-8">
          {[
            { href: '/account/orders', label: 'Orders', icon: '📦' },
            { href: '/account/wallet', label: 'Wallet', icon: '💳' },
            { href: '/account/addresses', label: 'Addresses', icon: '📍' },
            { href: '/dashboard', label: 'Full Dashboard', icon: '⚙️' },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex flex-col items-center gap-2 p-4 bg-white dark:bg-gray-900 rounded-2xl border border-gray-200 dark:border-gray-800 hover:border-blue-300 dark:hover:border-blue-700 hover:shadow-md transition-all text-center"
            >
              <span className="text-2xl">{link.icon}</span>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{link.label}</span>
            </Link>
          ))}
        </div>

        {/* Summary sections */}
        <UserOrders />
        <UserWallet />
        <UserAddresses />
      </div>
    </div>
  );
}

export default function AccountPage() {
  return (
    <AuthGuard>
      <AccountDashboard />
    </AuthGuard>
  );
}
