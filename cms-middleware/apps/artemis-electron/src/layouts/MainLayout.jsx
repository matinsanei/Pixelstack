// src/components/MainLayout.jsx
import React from 'react';
import Navbar from '../components/Navbar';
import Breadcrumb from '../components/Breadcrumb';
import { useLocation } from 'react-router-dom';

export default function MainLayout({ children, toggleDarkMode, isDarkMode }) {
  const location = useLocation();
  const hideBreadcrumbPaths = ['/settings']; // مسیرهایی که Breadcrumb نمی‌خواهند
  const shouldShowBreadcrumb = !hideBreadcrumbPaths.some(path => 
    location.pathname.startsWith(path)
  );

  return (
    <div className="h-screen  bg-gray-50 dark:bg-gray-950 flex flex-col">
      <Navbar toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode} />
      {shouldShowBreadcrumb && <Breadcrumb currentPath={location.pathname} />}
      <main className="flex-1 ">
        {children}
      </main>
    </div>
  );
}