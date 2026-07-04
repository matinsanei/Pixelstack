import React, { useRef, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { navItems } from '../services/navItems';
import { Sparkles, X, Globe } from 'lucide-react';

const spring = { type: 'spring', stiffness: 100, damping: 20 };

export default function Navbar({ toggleDarkMode, isDarkMode }) {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navRef = useRef(null);
  const activeRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isFa = i18n.language === 'fa';
  const toggleLang = () => {
    const next = isFa ? 'en' : 'fa';
    i18n.changeLanguage(next);
    localStorage.setItem('pixelstack-lang', next);
    document.documentElement.dir = next === 'fa' ? 'rtl' : 'ltr';
    document.documentElement.lang = next;
  };

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const updatePositions = () => {
      if (activeRef.current) {
        const { offsetLeft, offsetWidth } = activeRef.current;
        setIndicatorStyle({ left: offsetLeft, width: offsetWidth });
      }
    };
    updatePositions();
    window.addEventListener('resize', updatePositions);
    return () => window.removeEventListener('resize', updatePositions);
  }, [location.pathname, i18n.language]);

  useEffect(() => {
    document.documentElement.dir = isFa ? 'rtl' : 'ltr';
    document.documentElement.lang = i18n.language;
  }, []);

  return (
    <div>
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={spring}
        className="shrink-0 z-50 bg-[#050505] border-b border-white/[0.08]"
      >
        <div className="px-4 sm:px-6 lg:px-8">
          <div className="flex items-center h-14">
            {/* Logo & Brand */}
            <div className="flex-1 flex">
              <Link to="/" className="flex items-center gap-2 group">
                <motion.div
                  whileHover={{ rotate: 10, scale: 1.05 }}
                  className="relative w-9 h-9 rounded-md overflow-hidden border border-purple-500/30"
                >
                  <img
                    src="/logo.png"
                    alt="PixelStack Logo"
                    className="w-full h-full object-contain bg-white/5 p-1"
                  />
                </motion.div>
                <span className="text-lg font-bold text-white tracking-tight">PixelStack</span>
                <span className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-medium bg-purple-500/10 text-purple-300 border border-purple-500/20 rounded-full">
                  <Sparkles className="w-3 h-3 mr-1" />
                  Enterprise
                </span>
              </Link>
            </div>

            {/* Navigation Links */}
            <nav
              ref={navRef}
              className="hidden lg:flex items-center gap-1 bg-white/[0.03] border border-white/[0.08] rounded-md p-1 relative"
            >
              <motion.div
                className="absolute top-0 bottom-0 my-1 bg-white/[0.06] border border-white/[0.1] rounded pointer-events-none"
                animate={{ left: indicatorStyle.left, width: indicatorStyle.width }}
                transition={spring}
              />

              {navItems.map((item) => {
                const isActive = location.pathname === item.path ||
                  (item.path === '/' && location.pathname === '/');
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    ref={isActive ? activeRef : null}
                    className={`relative px-3 py-2 text-sm font-medium rounded transition-colors flex items-center gap-2 z-10 ${
                      isActive ? 'text-white' : 'text-white/60 hover:text-white/90'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="hidden xl:inline">{t(item.labelKey)}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Right Actions */}
            <div className="flex-1 flex justify-end items-center gap-2">
              {/* Language Switcher */}
              <button
                onClick={toggleLang}
                className="p-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors text-xs font-medium flex items-center gap-1"
              >
                <Globe className="w-4 h-4" />
                <span className="hidden sm:inline">{isFa ? 'EN' : 'FA'}</span>
              </button>

              {/* Dark Mode */}
              <button
                onClick={toggleDarkMode}
                className="p-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-white/70 hover:text-white hover:bg-white/[0.06] transition-all"
                title={`Switch to ${isDarkMode ? 'light' : 'dark'} mode`}
              >
                {isDarkMode ? (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                )}
              </button>

              {/* Mobile menu button */}
              <button
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="lg:hidden p-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors"
              >
                {mobileMenuOpen ? (
                  <X className="w-5 h-5" />
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                )}
              </button>
            </div>
          </div>
        </div>
      </motion.header>

      {/* Mobile Menu */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden fixed top-14 left-0 right-0 z-40 bg-[#0a0a0f]/95 border-b border-white/[0.08] shadow-2xl"
          >
            <nav className="p-4 space-y-1">
              {navItems.map((item) => {
                const isActive = location.pathname === item.path ||
                  (item.path === '/' && location.pathname === '/');
                const Icon = item.icon;
                return (
                  <Link
                    key={item.path}
                    to={item.path}
                    className={`flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-purple-500/20 text-white border border-purple-500/30'
                        : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {t(item.labelKey)}
                  </Link>
                );
              })}
              <button
                onClick={toggleLang}
                className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 border border-transparent w-full"
              >
                <Globe className="w-5 h-5" />
                {isFa ? 'English' : 'فارسی'}
              </button>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
