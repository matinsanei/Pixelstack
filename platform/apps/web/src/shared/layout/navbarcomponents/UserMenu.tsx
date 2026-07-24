"use client";

import React, { memo, useCallback, useMemo } from "react";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";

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

    const menuList = useMemo(
      () =>
        menuItems.map((item, idx) => (
          <li key={item.title + idx} role="menuitem">
            <button
              onClick={() => handleMenuItemClick(item)}
              className="flex items-center gap-3 w-full px-4 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/80 transition-colors"
            >
              <Icon name={item.icon} size={18} />
              <span>{item.title}</span>
            </button>
          </li>
        )),
      [menuItems, handleMenuItemClick]
    );

    if (!menuOpen) return null;

    return (
      <>
        <div
          className="fixed inset-0 z-40"
          onClick={() => setMenuOpen(false)}
        />
        <ul
          className="absolute right-0 top-full mt-2 w-52 bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/10 rounded-xl shadow-xl py-1.5 z-50"
          role="menu"
        >
          {menuList}
        </ul>
      </>
    );
  }
);

export default UserMenu;
