"use client";

import React, { memo, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";
import Icon from "@/components/AppIcon";

interface MenuItem {
  title: string;
  path?: string;
  action?: () => void | Promise<void>;
  icon: string;
}

interface UserMenuProps {
  menuOpen: boolean;
  setMenuOpen: (open: boolean) => void;
  menuItems: MenuItem[];
}

const prefersReducedMotion =
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const UserMenu: React.FC<UserMenuProps> = memo(
  ({ menuOpen, setMenuOpen, menuItems }) => {
    UserMenu.displayName = 'UserMenu';
    const router = useRouter();

    const handleMenuItemClick = useCallback(
      async (item: MenuItem) => {
        if (item.action) {
          await item.action();
        } else if (item.path) {
          router.push(item.path);
        }
        setMenuOpen(false);
      },
      [router, setMenuOpen]
    );

    // memoize menu list for performance
    const menuList = useMemo(
      () =>
        menuItems.map((item, idx) => (
          <li key={item.title + idx} role="menuitem">
            <button
              onClick={() => handleMenuItemClick(item)}
              className="flex items-center gap-3 w-full px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-700 hover:text-blue-800 dark:hover:text-blue-400 transition-colors"
            >
              <Icon name={item.icon} size={18} />
              <span>{item.title}</span>
            </button>
          </li>
        )),
      [menuItems, handleMenuItemClick]
    );

    return (
      <AnimatePresence>
        {menuOpen && (
          <motion.ul
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={prefersReducedMotion ? { duration: 0.1 } : { duration: 0.2, ease: "easeOut" }}
            className="absolute left-0 top-full mt-2 w-56 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg py-2 z-50"
            role="menu"
          >
            {menuList}
          </motion.ul>
        )}
      </AnimatePresence>
    );
  }
);

export default UserMenu;