// src/app/(main)/product/[productSlug]/components/TrustBadges.tsx
import React from "react";
import Link from "next/link";
import { useTranslations, useLocale } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

const TrustBadges: React.FC = () => {
  const t = useTranslations("trustBadges");
  const locale = useLocale();
  const withLocale = (path: string) => `/${locale}${path}`;
  return (
  <div className="grid grid-cols-2 gap-3">
    {[
      {
        icon: "Truck",
        label: t("fastShipping"),
        sub: t("logisticsSub"),
        href: withLocale("/about#shipping"),
        wrap: "bg-blue-100 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/20",
        iconColor: "text-blue-600 dark:text-blue-400",
      },
      {
        icon: "ShieldCheck",
        label: t("authenticityGuarantee"),
        sub: t("qualitySub"),
        href: withLocale("/terms"),
        wrap: "bg-emerald-100 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/20",
        iconColor: "text-emerald-600 dark:text-emerald-400",
      },
      {
        icon: "Headphones",
        label: t("support247"),
        sub: t("b2bSub"),
        href: withLocale("/support"),
        wrap: "bg-purple-100 dark:bg-purple-500/15 border-purple-200 dark:border-purple-500/20",
        iconColor: "text-purple-600 dark:text-purple-400",
      },
      {
        icon: "CreditCard",
        label: t("securePayment"),
        sub: t("paymentSub"),
        href: withLocale("/about#why"),
        wrap: "bg-amber-100 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/20",
        iconColor: "text-amber-600 dark:text-amber-400",
      },
    ].map((badge) => (
      <Link
        key={badge.icon}
        href={badge.href}
        className="flex items-center gap-3 p-3 rounded-xl bg-white dark:bg-[#141419] border border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 hover:bg-gray-50 dark:hover:bg-white/[0.04] transition-all duration-200 group shadow-sm hover:shadow-md"
      >
        <div
          className={`w-9 h-9 rounded-lg border flex items-center justify-center shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform ${badge.wrap}`}
        >
          <Icon name={badge.icon} size={16} className={badge.iconColor} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-bold text-gray-800 dark:text-[#E6E6E6] truncate group-hover:text-purple-700 dark:group-hover:text-purple-300 transition-colors">{badge.label}</div>
          <div className="text-[11px] font-medium text-gray-600 dark:text-[#9CA3AF] truncate">{badge.sub}</div>
        </div>
        <Icon name="ArrowLeft" size={12} className="text-gray-300 dark:text-white/20 group-hover:text-purple-500 dark:group-hover:text-purple-400 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5 transition-all flex-shrink-0 hidden sm:block" />
      </Link>
    ))}
  </div>
  );
};

export default TrustBadges;