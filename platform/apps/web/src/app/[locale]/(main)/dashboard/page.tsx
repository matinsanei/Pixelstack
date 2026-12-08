// src/app/(main)/dashboard/page.tsx

import { Suspense } from "react";
import { headers } from "next/headers";

// UI Components
import { DashboardClient } from "./dashboard-client";
import DashboardSkeleton from "./components/DashboardSkeleton";
import { DashboardLayoutClient } from "./dashboard-layout.client";
import SocialDashboard from "@/features/social/SocialDashboard";

// Server-side authentication utility
import { requireAuthentication } from "@/modules/cms/renderer/DynamicPage";

import type { DashboardData } from "@/shared/types";

/**
 * ============================================================
 * Dashboard Page (SSR)
 * PixelStack Enterprise Platform
 * ------------------------------------------------------------
 * This page requires authenticated access and therefore must
 * always render dynamically on the server.
 * ============================================================
 */

export const dynamic = "force-dynamic";

// ============================================================
// Smart SSR / Client Detection for API Base URL
// ============================================================

const IS_SERVER = typeof window === "undefined";

/**
 * Server requests use the internal service mesh for lower latency.
 * Browser requests use the public load balancer endpoint.
 */
const API_BASE_URL = IS_SERVER
  ? process.env.API_BASE_URL || "http://custom-api:3000"
  : process.env.NEXT_PUBLIC_API_URL || '';

export default async function DashboardPage() {
  const session = await requireAuthentication();

  // Artemify apex: the shop dashboard (orders/wallet/tickets) does not
  // exist here — the social account home renders instead. Shop hosts keep
  // every pixel of the commerce dashboard.
  const shopId = (await headers()).get("x-shop-id");
  if (shopId === "artemify") {
    return <SocialDashboard />;
  }

  let dashboardData: DashboardData;

  try {
    const fetchOptions = {
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
      },
      next: { revalidate: 60 },
    };

    const [settingsRes, sessionsRes] = await Promise.all([
      fetch(`${API_BASE_URL}/api/me/settings`, fetchOptions),
      fetch(`${API_BASE_URL}/api/sessions/me`, fetchOptions),
    ]);

    if (!settingsRes.ok) {
      const errorBody = await settingsRes.text();
      console.error(
        `[DashboardPage SSR] Failed to fetch /api/me/settings. Status: ${settingsRes.status}. Response:`,
        errorBody
      );
      throw new Error(`API error for /api/me/settings (${settingsRes.status})`);
    }

    if (!sessionsRes.ok) {
      const errorBody = await sessionsRes.text();
      console.error(
        `[DashboardPage SSR] Failed to fetch /api/sessions/me. Status: ${sessionsRes.status}. Response:`,
        errorBody
      );
      throw new Error(`API error for /api/sessions/me (${sessionsRes.status})`);
    }

    const settingsData = await settingsRes.json();
    const sessionsData = await sessionsRes.json();

    dashboardData = {
      profile: settingsData.settings,
      sessions: sessionsData.sessions,
    };
  } catch (error) {
    console.error(
      "[DashboardPage SSR] Critical error during dashboard data retrieval:",
      error
    );

    dashboardData = {
      profile: null,
      sessions: [],
    };
  }

  return (
    <DashboardLayoutClient>
      <div className="w-full max-w-[1600px] mx-auto lg:pt-24 pb-20 lg:pb-8  ">
        <Suspense fallback={<DashboardSkeleton />}>
          <DashboardClient initialData={dashboardData} />
        </Suspense>
      </div>
    </DashboardLayoutClient>
  );
}