// مسیر: src/app/(auth)/layout.tsx

import { getServerSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import React from "react";

// ✅ Removed force-dynamic - redirect works fine without it

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // ۱. سشن کاربر رو روی سرور بررسی می‌کنیم
  const session = await getServerSession();

  // ۲. اگر سشن وجود داشت (یعنی کاربر لاگین کرده بود)، اون رو به داشبورد هدایت می‌کنیم
  if (session) {
    redirect("/dashboard"); // یا هر آدرس اصلی دیگری مثل "/"
  }

  // ۳. اگر سشنی وجود نداشت، فرزندان (صفحه لاگین یا ثبت‌نام) رو نمایش می‌دهیم
  return <>{children}</>;
}