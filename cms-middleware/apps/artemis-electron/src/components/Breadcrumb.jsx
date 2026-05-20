import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { navItems } from '../services/navItems';
import { ChevronRight } from 'lucide-react';

const spring = { type: 'spring', stiffness: 100, damping: 20 };

// پرچم خارج از کامپوننت (در سطح ماژول) – فقط یک بار در طول عمر برنامه
let hasAnimated = false;

export default function Breadcrumb({ currentPath }) {
  const segments = currentPath.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const breadcrumbs = [{ label: 'Home', path: '/' }];
  let accumulated = '';

  for (const seg of segments) {
    accumulated += `/${seg}`;
    const matchedItem = navItems.find(item => item.path === accumulated);
    breadcrumbs.push({
      label: matchedItem ? matchedItem.label : seg.charAt(0).toUpperCase() + seg.slice(1),
      path: accumulated,
    });
  }

  // یک بار که کامپوننت mount شد، پرچم را true می‌کنیم
  useEffect(() => {
    hasAnimated = true;
  }, []);

  // اگر دفعهٔ اول است، با انیمیشن; در غیر این صورت بدون حرکت اولیه
  const isFirstTime = !hasAnimated;

  return (
    <motion.div
      initial={isFirstTime ? { opacity: 0, y: -8 } : false}
      animate={isFirstTime ? { opacity: 1, y: 0 } : {}}
      transition={isFirstTime ? spring : {}}
      className="px-4 sm:px-6 lg:px-8 py-2 bg-[#050505]/70 backdrop-blur-2xl border-b border-purple-500/20"
    >
      <div className="flex items-center gap-1.5 text-sm">
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={crumb.path}>
            {idx > 0 && (
              <ChevronRight className="w-3 h-3 text-purple-400/60" />
            )}
            {idx === breadcrumbs.length - 1 ? (
              <span className="text-white font-medium">{crumb.label}</span>
            ) : (
              <Link
                to={crumb.path}
                className="text-white/60 hover:text-purple-300 transition-colors"
              >
                {crumb.label}
              </Link>
            )}
          </React.Fragment>
        ))}
      </div>
    </motion.div>
  );
}