"use client";

import React, { memo, useCallback, useMemo } from "react";
import { useRouter, usePathname } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";

interface NavLink {
  title: string;
  path: string;
  icon: string;
}

interface NavBarProps {
  className?: string;
}

const NavBar: React.FC<NavBarProps> = () => {
  const router = useRouter();
  const pathname = usePathname();
  const t = useTranslations("nav");

  const navLinks: NavLink[] = useMemo(() => [
    { title: t("products"), path: "/products", icon: "ShoppingBag" },
    { title: t("categories"), path: "/categories", icon: "Package" },
    { title: t("faq"), path: "/faq", icon: "Phone" },
    { title: t("blog"), path: "/blog", icon: "Book" },
  ], [t]);

  const navigateToPage = useCallback(
    (path: string) => {
      router.push(path);
    },
    [router]
  );

  const isActivePage = useCallback((path: string) => pathname === path, [pathname]);

  return (
    <nav className="flex items-center gap-2">
      {navLinks.map((link, index) => (
        <button
          key={link.title}
          onClick={() => navigateToPage(link.path)}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium text-sm 
                    transition-all duration-200 animate-fade-in
                    ${
                      isActivePage(link.path)
                        ? "bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm border border-gray-800 dark:border-zinc-300"
                        : "bg-gray-100/80 dark:bg-zinc-800/80 text-gray-700 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300/60 dark:border-zinc-600/60"
                    }`}
          style={{ animationDelay: `${index * 50}ms` }}
        >
          <Icon name={link.icon} size={17} />
          {link.title}
        </button>
      ))}
    </nav>
  );
};

export default memo(NavBar);
