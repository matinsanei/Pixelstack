// مسیر: src/app/(auth)/layout.tsx

import { getServerSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import React from "react";

// Mark as dynamic since it uses getServerSession (which calls headers/cookies)
export const dynamic = 'force-dynamic';

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // ۱. سشن کاربر رو روی سرور بررسی می‌کنیم
  const session = await getServerSession();

  // ۲. اگر سشن وجود داشت (یعنی کاربر لاگین کرده بود)، اون رو به داشبورد هدایت می‌کنیم
  if (session) {
    redirect("/account"); // Redirect authenticated users to account page
  }

  // ۳. اگر سشنی وجود نداشت، فرزندان (صفحه لاگین یا ثبت‌نام) رو نمایش می‌دهیم
  return <>{children}</>;
}