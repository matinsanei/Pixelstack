'use client';

import React from 'react';
import Link from 'next/link';
import { FiArrowLeft } from 'react-icons/fi';
import { AuthGuard } from '@/features/auth/guards/AuthGuard';
import UserAddresses from '@/app/(main)/dashboard/components/UserAddresses';

function AddressesContent() {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 py-8 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="mb-6 flex items-center gap-3">
          <Link href="/account" className="p-2 rounded-xl hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors text-gray-600 dark:text-gray-400">
            <FiArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">My Addresses</h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">Manage your delivery addresses</p>
          </div>
        </div>
        <UserAddresses />
      </div>
    </div>
  );
}

export default function AddressesPage() {
  return (
    <AuthGuard>
      <AddressesContent />
    </AuthGuard>
  );
}
