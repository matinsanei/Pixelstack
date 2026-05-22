// src/app/(main)/product/[productSlug]/components/TrustBadges.tsx
import React from "react";
import Icon from "@/shared/ui/AppIcon";

const TrustBadges: React.FC = () => (
  <div className="grid grid-cols-2 gap-3">
    {[
      { icon: "Truck", label: "Fast Shipping", sub: "Free over $50" },
      { icon: "Shield", label: "Authenticity Guarantee", sub: "7-day returns" },
      { icon: "Headphones", label: "24/7 Support", sub: "Live chat" },
      { icon: "CreditCard", label: "Secure Payment", sub: "Verified gateways" },
    ].map((badge) => (
      <div
        key={badge.icon}
        className="flex items-center gap-3 p-3 rounded-xl bg-white/50 dark:bg-[#141419]/50 border border-gray-100 dark:border-white/5 hover:border-purple-200 dark:hover:border-purple-500/30 transition-all duration-200 group"
      >
        <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#0c0c0e] border border-gray-100 dark:border-white/10 flex items-center justify-center shadow-sm flex-shrink-0 group-hover:scale-105 transition-transform">
          <Icon name={badge.icon} size={16} className="text-gray-500 dark:text-[#9CA3AF]" />
        </div>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-gray-700 dark:text-[#E6E6E6] truncate">{badge.label}</div>
          <div className="text-[10px] text-gray-400 dark:text-[#6B7280] truncate">{badge.sub}</div>
        </div>
      </div>
    ))}
  </div>
);

export default TrustBadges;