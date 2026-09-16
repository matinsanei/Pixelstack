"use client";

import React, { memo, useCallback, useMemo } from "react";
import { usePathname, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import CategoryMegaMenu from "./CategoryMegaMenu";

interface NavLink {
  title: string;
  path: string;
  icon: string;
  featured?: boolean;
}

interface NavBarProps {
  className?: string;
}

const NavBar: React.FC<NavBarProps> = () => {
  const pathname = usePathname();
  const t = useTranslations("nav");

  const navLinks: NavLink[] = useMemo(() => [
    { title: t("products"), path: "/products", icon: "ShoppingBag" },
    { title: t("categories"), path: "/categories", icon: "Package" },
    { title: t("faq"), path: "/faq", icon: "Phone" },
    { title: t("blog"), path: "/blog", icon: "Book" },
  ], [t]);

  const isActivePage = useCallback((path: string) => pathname === path, [pathname]);

  return (
    <nav className="flex items-center gap-2">
      {navLinks.map((link, index) => {
        const linkClassName = `flex items-center gap-2 px-3.5 py-2 rounded-xl font-medium text-sm
                    transition-all duration-200 animate-fade-in
                    ${
                      link.featured
                        ? "bg-purple-600 text-white shadow-sm border border-purple-700 hover:bg-purple-500"
                        : isActivePage(link.path)
                          ? "bg-gray-900 dark:bg-zinc-100 text-white dark:text-zinc-900 shadow-sm border border-gray-800 dark:border-zinc-300"
                          : "bg-gray-100/80 dark:bg-zinc-800/80 text-gray-700 dark:text-zinc-300 hover:bg-gray-200 dark:hover:bg-zinc-700 border border-gray-300/60 dark:border-zinc-600/60"
                    }`;
        // Categories entry owns the desktop hover mega menu (data-rich);
        // the /categories island page stays for mobile + direct visits.
        if (link.path === "/categories") {
          return (
            <CategoryMegaMenu
              key={link.title}
              label={link.title}
              icon={link.icon}
              active={isActivePage(link.path)}
              linkClassName={linkClassName}
            />
          );
        }
        return (
          <Link
            key={link.title}
            href={link.path}
            className={linkClassName}
            style={{ animationDelay: `${index * 50}ms` }}
          >
            <Icon name={link.icon} size={17} />
            {link.title}
          </Link>
        );
      })}
    </nav>
  );
};

export default memo(NavBar);
