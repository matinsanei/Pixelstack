import React, { useState, useEffect, useRef } from 'react';
import { LogIn, LayoutDashboard, PackageCheck, Wallet, LogOut, ChevronDown } from 'lucide-react';
import { MOCK_USER, type UserProfile, formatPrice } from '@/mocks/shop-data';

interface UserMenuProps {
  locale: string;
}

export default function UserMenu({ locale }: UserMenuProps) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const saved = localStorage.getItem('pixelstack_user');
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch {}
    } else {
      setUser(MOCK_USER);
      localStorage.setItem('pixelstack_user', JSON.stringify(MOCK_USER));
    }

    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('pixelstack_user');
    localStorage.removeItem('pixelstack_auth_token');
    setUser(null);
    setMenuOpen(false);
    window.location.href = `/${locale}`;
  };

  const isEn = locale === 'en';

  if (!user) {
    return (
      <a
        href={`/${locale}/auth/login`}
        className="flex items-center gap-2 px-3 py-1.5 bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:bg-zinc-800 dark:hover:bg-zinc-200 rounded-xl transition-all duration-200 font-bold text-xs shadow-sm border border-zinc-800 dark:border-zinc-200"
      >
        <LogIn className="w-4 h-4" />
        <span>{isEn ? 'Sign in' : 'ورود'}</span>
      </a>
    );
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setMenuOpen(!menuOpen)}
        className="flex items-center gap-2 px-3 py-1.5 bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 rounded-xl transition-all duration-200 font-semibold text-xs border border-zinc-200/80 dark:border-zinc-700/80 shadow-sm"
        aria-expanded={menuOpen}
      >
        <img src={user.avatar} alt={user.name} className="w-5 h-5 rounded-full object-cover" />
        <span className="hidden sm:inline max-w-[100px] truncate">{user.name}</span>
        <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
      </button>

      {menuOpen && (
        <div className={`absolute ${isEn ? 'right-0' : 'left-0'} mt-2 w-56 bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 py-2 z-50 animate-fade-in`}>
          <div className="px-4 py-2 border-b border-zinc-100 dark:border-zinc-800">
            <div className="text-[11px] text-zinc-400 font-medium">{user.role}</div>
            <div className="text-xs font-bold text-zinc-900 dark:text-white truncate">{user.name}</div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-bold mt-1">
              {isEn ? `Wallet: $${(user.walletBalance / 60000).toFixed(0)}` : `موجودی: ${formatPrice(user.walletBalance)}`}
            </div>
          </div>

          <div className="py-1 text-xs font-medium">
            <a
              href={`/${locale}/dashboard`}
              className="flex items-center gap-2.5 px-4 py-2 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <LayoutDashboard className="w-4 h-4 text-emerald-500" />
              <span>{isEn ? 'Dashboard' : 'داشبورد کاربری'}</span>
            </a>
            <a
              href={`/${locale}/dashboard#orders`}
              className="flex items-center gap-2.5 px-4 py-2 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <PackageCheck className="w-4 h-4 text-sky-500" />
              <span>{isEn ? 'Orders' : 'سفارش‌های من'}</span>
            </a>
            <a
              href={`/${locale}/dashboard#wallet`}
              className="flex items-center gap-2.5 px-4 py-2 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <Wallet className="w-4 h-4 text-amber-500" />
              <span>{isEn ? 'Wallet' : 'کیف پول'}</span>
            </a>
          </div>

          <div className="border-t border-zinc-100 dark:border-zinc-800 pt-1">
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-start"
            >
              <LogOut className="w-4 h-4" />
              <span>{isEn ? 'Sign out' : 'خروج از حساب'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
