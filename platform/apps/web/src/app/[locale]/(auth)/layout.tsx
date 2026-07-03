import { getServerSession } from "@/lib/auth";
import { redirect } from "@/i18n/navigation";
import { getLocale } from "next-intl/server";
import React from "react";

export const dynamic = "force-dynamic";

export default async function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession();

  if (session) {
    const locale = await getLocale();
    redirect({ href: "/dashboard", locale });
  }

  return <>{children}</>;
}
