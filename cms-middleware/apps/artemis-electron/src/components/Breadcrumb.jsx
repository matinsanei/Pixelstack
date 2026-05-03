import React from 'react';
import { NavLink } from 'react-router-dom';
import { navItems } from '../services/navItems';
import { ChevronRight } from 'lucide-react';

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

  return (
    <div className="px-4 sm:px-6 lg:px-8 py-2 border-b border-gray-100 dark:border-gray-800 bg-white/50 dark:bg-gray-900/50 text-sm">
      <div className="flex items-center gap-1.5 text-gray-500 dark:text-gray-400">
        {breadcrumbs.map((crumb, idx) => (
          <React.Fragment key={crumb.path}>
            {idx > 0 && <ChevronRight className="w-3 h-3" />}
            {idx === breadcrumbs.length - 1 ? (
              <span className="text-gray-700 dark:text-gray-300 font-medium">{crumb.label}</span>
            ) : (
              <NavLink to={crumb.path} className="hover:text-gray-900 dark:hover:text-white transition">
                {crumb.label}
              </NavLink>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}