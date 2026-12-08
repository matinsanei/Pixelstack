import React, { useRef, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { navItems } from '../services/navItems';
import { useMe } from '../hooks/useMe';
import { X, LogOut, LayoutDashboard } from 'lucide-react';

const spring = { type: 'spring', stiffness: 100, damping: 20 };

export default function Navbar() {
  const location = useLocation();
  const navRef = useRef(null);
  const activeRef = useRef(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ left: 0, width: 0 });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { me, isAdmin } = useMe();

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {}
    window.location.href = 'https://artemify.cloud/dashboard';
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
  }, [location.pathname]);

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
              <Link to="/" className="flex items-center gap-2.5 group">
                <div className="relative w-9 h-9 rounded-lg overflow-hidden border border-white/10 bg-black shrink-0">
                  <img
                    src="/artemis-logo.png"
                    alt="Artemis Logo"
                    className="w-full h-full object-contain p-1"
                  />
                </div>
                <span className="text-lg font-bold text-white tracking-tight">Artemis</span>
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
                    <span className="hidden xl:inline">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            {/* Right Actions */}
            <div className="flex-1 flex justify-end items-center gap-2">
              {me && (
                <a
                  href="https://artemify.cloud/dashboard"
                  title="Hub dashboard"
                  className="hidden sm:flex p-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  <LayoutDashboard className="w-5 h-5" />
                </a>
              )}
              {me && (
                <div
                  title={me.id}
                  className="hidden sm:flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-md bg-white/[0.03] border border-white/[0.08]"
                >
                  <span className={`w-2 h-2 rounded-full shrink-0 ${isAdmin ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                  <span className="text-xs text-white/70 font-mono truncate max-w-[160px]" dir="ltr">
                    {me.id}
                  </span>
                </div>
              )}
              {me && (
                <button
                  onClick={logout}
                  title="Sign out"
                  className="hidden sm:flex p-2 rounded-md bg-white/[0.03] border border-white/[0.08] text-white/70 hover:text-white hover:bg-white/[0.06] transition-colors"
                >
                  <LogOut className="w-5 h-5" />
                </button>
              )}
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
            className="lg:hidden fixed top-14 left-0 right-0 z-40 bg-[#0a0a0a]/95 border-b border-white/[0.08] shadow-2xl"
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
                        ? 'bg-white text-black'
                        : 'text-white/60 hover:text-white hover:bg-white/5 border border-transparent'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    {item.label}
                  </Link>
                );
              })}
              {me && (
                <>
                  <a
                    href="https://artemify.cloud/dashboard"
                    className="flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 border border-transparent transition-all"
                  >
                    <LayoutDashboard className="w-5 h-5" />
                    Hub dashboard ({me.id})
                  </a>
                  <button
                    onClick={logout}
                    className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-white/60 hover:text-white hover:bg-white/5 border border-transparent transition-all"
                  >
                    <LogOut className="w-5 h-5" />
                    Sign out
                  </button>
                </>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
