"use client";

import React, { memo, useCallback } from "react";
import { motion } from "framer-motion";
import { useRouter, usePathname } from "next/navigation";
import Icon from "@/components/AppIcon";

interface NavLink {
  title: string;
  path: string;
  icon: string;
}

interface NavBarProps {
  // Add props here if needed in the future
  className?: string;
}

const navLinks: NavLink[] = [
  { title: "دسته بندی کالا ها", path: "/categories", icon: "Package" },
  { title: "سوالی دارید؟", path: "/faq", icon: "Phone" },
  { title: "بلاگ", path: "/blog", icon: "Book" },
];

const prefersReducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
        <motion.button
          key={link.title}
          onClick={() => navigateToPage(link.path)}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm bg-white dark:bg-gray-800 bg-opacity-30 dark:bg-opacity-30 text-gray-700 dark:text-gray-200 hover:bg-blue-100 dark:hover:bg-gray-700 hover:text-blue-900 dark:hover:text-blue-400 transition-colors backdrop-blur-sm ${
            isActivePage(link.path)
              ? "bg-blue-100 dark:bg-gray-700 text-blue-900 dark:text-blue-400"
              : ""
          }`}
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={
            prefersReducedMotion
              ? { duration: 0.05, delay: 0.05 * index }
              : { duration: 0.1, delay: 0.05 * index, ease: "easeOut" }
          }
          style={{ willChange: "opacity, transform" }}
        >
          <Icon name={link.icon} size={18} />
          {link.title}
        </motion.button>
      ))}
    </nav>
  );
};

export default memo(NavBar);