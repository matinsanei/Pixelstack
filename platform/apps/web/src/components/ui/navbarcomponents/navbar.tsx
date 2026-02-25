"use client";

import React, { memo, useCallback } from "react";
import { useRouter, usePathname } from "next/navigation";
import Icon from "@/components/AppIcon";

interface NavLink {
  title: string;
  path: string;
  icon: string;
}

interface NavBarProps {
  className?: string;
}

const navLinks: NavLink[] = [
  { title: "دسته بندی کالا ها", path: "/categories", icon: "Package" },
  { title: "سوالی دارید؟", path: "/faq", icon: "Phone" },
  { title: "بلاگ", path: "/blog", icon: "Book" },
];

const NavBar: React.FC<NavBarProps> = () => {
  const router = useRouter();
  const pathname = usePathname();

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
                    transition-all duration-200 opacity-0 animate-fade-in
                    ${
                      isActivePage(link.path)
                        ? "bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 shadow-sm border border-gray-800 dark:border-gray-200"
                        : "bg-gray-100/80 dark:bg-gray-900/80 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-800 border border-gray-300/60 dark:border-gray-700/60"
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