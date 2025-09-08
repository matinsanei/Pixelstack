// src/app/(main)/dashboard/page.tsx

import { Suspense } from "react";
import { redirect } from 'next/navigation';
import { headers } from 'next/headers';

// کامپوننت‌های UI
import { DashboardClient } from "./dashboard-client";
import DashboardSkeleton from "./components/DashboardSkeleton";
import { DashboardLayoutClient } from "./dashboard-layout.client";

// ابزار واقعی احراز هویت سمت سرور شما
import { getServerSession } from "@/lib/auth";
import type { DashboardData } from "@/types";

// Force dynamic rendering since we use getServerSession and headers()
export const dynamic = 'force-dynamic';

// ✅ اصلاح شد: پیشوند /api از اینجا حذف می‌شود تا با سایر بخش‌های پروژه هماهنگ باشد
const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || process.env.API_BASE_URL || 'http://custom-api:3000';

export default async function DashboardPage() {

  const session = await getServerSession();

  if (!session?.accessToken) {
    redirect('/auth/login?reason=unauthenticated');
  }

  let dashboardData: DashboardData;

  try {
    const cookieHeader = (await headers()).get("cookie");
    const fetchOptions = {
        headers: {
            'Authorization': `Bearer ${session.accessToken}`,
            ...(cookieHeader && { 'Cookie': cookieHeader }),
        },
        cache: "no-store" as const,
    };

    // ✅ اصلاح شد: پیشوند /api به صورت دستی به مسیرها اضافه می‌شود
    const [settingsRes, sessionsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/me/settings`, fetchOptions),
        fetch(`${API_BASE_URL}/api/sessions/me`, fetchOptions)
    ]);

    if (!settingsRes.ok) {
        const errorBody = await settingsRes.text();
        console.error(`🔴 [DashboardPage Server]: Failed to fetch /api/me/settings. Status: ${settingsRes.status}. Body:`, errorBody);
        throw new Error(`API error for /api/me/settings with status ${settingsRes.status}`);
    }

    if (!sessionsRes.ok) {
        const errorBody = await sessionsRes.text();
        console.error(`🔴 [DashboardPage Server]: Failed to fetch /api/sessions/me. Status: ${sessionsRes.status}. Body:`, errorBody);
        throw new Error(`API error for /api/sessions/me with status ${sessionsRes.status}`);
    }

    const settingsData = await settingsRes.json();
    const sessionsData = await sessionsRes.json();

    dashboardData = {
        profile: settingsData.settings,
        sessions: sessionsData.sessions,
    };

  } catch (error) {
    console.error("🔴 [DashboardPage Server]: A critical error occurred during data fetching:", error);
    dashboardData = { profile: null, sessions: [] };
  }

  return (
    <DashboardLayoutClient>
      <div className="max-w-7xl mx-auto pt-4 pb-16 lg:py-12 px-4 lg:px-8">
        <div className="rounded-2xl bg-white dark:bg-gray-800 shadow-sm border border-gray-200/50 dark:border-gray-700/50 backdrop-blur-xl">
          <Suspense fallback={<DashboardSkeleton />}>
            <DashboardClient initialData={dashboardData} />
          </Suspense>
        </div>
      </div>
    </DashboardLayoutClient>
  );
}