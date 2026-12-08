import React, { useState, useEffect } from 'react';
import { LogIn, LayoutDashboard, PackageCheck, Wallet, LogOut, ChevronDown } from 'lucide-react';
import LoginModal from './LoginModal';
import { MOCK_USER, type UserProfile, formatPrice } from '@/mocks/shop-data';

export default function UserMenuIsland() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('pixelstack_user');
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch (e) {}
    } else {
      // By default pre-seed with VIP user for instant testing
      setUser(MOCK_USER);
      localStorage.setItem('pixelstack_user', JSON.stringify(MOCK_USER));
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('pixelstack_user');
    localStorage.removeItem('pixelstack_auth_token');
    setUser(null);
    setIsDropdownOpen(false);
    window.location.href = '/';
  };

  return (
    <>
      {user ? (
        <div className="relative">
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="flex items-center gap-2 px-3 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 transition-all text-xs sm:text-sm font-bold text-zinc-800 dark:text-zinc-100 border border-zinc-200/60 dark:border-zinc-700/60"
          >
            <img src={user.avatar} alt={user.name} className="w-6 h-6 rounded-full object-cover" />
            <span className="hidden sm:inline">{user.name}</span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          </button>

          {isDropdownOpen && (
            <div className="absolute left-0 mt-2 w-56 bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 py-2 z-50 animate-in fade-in slide-in-from-top-2">
              <div className="px-4 py-2 border-b border-zinc-100 dark:border-zinc-800">
                <div className="text-xs text-zinc-500 dark:text-zinc-400 font-medium">{user.role}</div>
                <div className="text-sm font-black text-zinc-900 dark:text-white truncate">{user.name}</div>
                <div className="text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-1">
                  موجودی: {formatPrice(user.walletBalance)}
                </div>
              </div>

              <div className="py-1">
                <a
                  href="/dashboard"
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  <LayoutDashboard className="w-4 h-4 text-emerald-600" />
                  <span>داشبورد کاربری</span>
                </a>
                <a
                  href="/dashboard#orders"
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  <PackageCheck className="w-4 h-4 text-sky-600" />
                  <span>سفارش‌های من</span>
                </a>
                <a
                  href="/dashboard#wallet"
                  className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800"
                >
                  <Wallet className="w-4 h-4 text-amber-600" />
                  <span>کیف پول و امتیازات</span>
                </a>
              </div>

              <div className="border-t border-zinc-100 dark:border-zinc-800 pt-1">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-right"
                >
                  <LogOut className="w-4 h-4" />
                  <span>خروج از حساب</span>
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <a
          href="/auth/login"
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-100 text-white dark:text-zinc-900 font-bold text-xs sm:text-sm shadow-sm transition-all"
        >
          <LogIn className="w-4 h-4" />
          <span>ورود / عضویت</span>
        </a>
      )}

      <LoginModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={() => {
          setIsModalOpen(false);
          setUser(MOCK_USER);
        }}
      />
    </>
  );
}
