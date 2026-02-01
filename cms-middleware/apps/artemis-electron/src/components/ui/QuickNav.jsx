import React from 'react';
import { Link, useLocation } from 'react-router-dom';

/**
 * Quick Navigation Bar
 * Shows links to all main pages
 */
export default function QuickNav() {
  const location = useLocation();

  const pages = [
    { path: '/', label: 'Visual Editor', icon: '🎨' },
    { path: '/code-editor', label: 'Code Editor', icon: '💻' },
    { path: '/component-library-panel', label: 'Components', icon: '📦' },
    { path: '/node-logic-editor', label: 'Logic', icon: '🔗' },
    { path: '/preview-mode', label: 'Preview', icon: '👁️' },
    { path: '/file-management-interface', label: 'Files', icon: '📁' },
  ];

  return (
    <nav className="bg-gray-800 border-b border-gray-700 px-4 py-2 flex items-center gap-2 overflow-x-auto">
      {pages.map((page) => (
        <Link
          key={page.path}
          to={page.path}
          className={`
            flex items-center gap-2 px-3 py-1.5 rounded text-sm whitespace-nowrap
            transition-colors
            ${
              location.pathname === page.path
                ? 'bg-blue-600 text-white'
                : 'text-gray-300 hover:bg-gray-700'
            }
          `}
        >
          <span>{page.icon}</span>
          <span>{page.label}</span>
        </Link>
      ))}
    </nav>
  );
}
