"use client";

import React, { memo, useCallback, useMemo } from "react";
import { usePathname, Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import Icon from "@/shared/ui/AppIcon";
import CategoryMegaMenu from "./CategoryMegaMenu";
import { useShop } from "@/core/providers/ShopContext";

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
  // Catalog/pages shops have no commerce: hide products + categories entirely
  // (not just the cart) — otherwise visitors land on dead Saleor-backed pages.
  const catalog = useShop().mode === "catalog";

  const navLinks: NavLink[] = useMemo(() => {
    const links: NavLink[] = [];
    if (!catalog) {
      links.push(
        { title: t("products"), path: "/products", icon: "ShoppingBag" },
        { title: t("categories"), path: "/categories", icon: "Package" },
      );
    }
    links.push(
      { title: t("faq"), path: "/faq", icon: "Phone" },
      { title: t("blog"), path: "/blog", icon: "Book" },
    );
    return links;
  }, [t, catalog]);

  const isActivePage = useCallback((path: string) => pathname === path, [pathname]);

  return (
    <nav className="flex items-center gap-2">
      {navLinks.map((link, index) => {
        const linkClassName = `flex items-center gap-1.5 px-3 py-1.5 font-normal text-sm transition-colors duration-150 border-b ${
          isActivePage(link.path)
            ? "text-forest-ink dark:text-ivory border-forest-ink dark:border-ivory font-medium"
            : "text-forest-ink/75 dark:text-ivory/75 border-transparent hover:text-forest-ink dark:hover:text-ivory hover:border-forest-ink/40"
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
