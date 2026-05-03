import React from 'react';
import Navbar from '../components/Navbar';
import Breadcrumb from '../components/Breadcrumb';

export default function MainLayout({ children, toggleDarkMode, isDarkMode, currentPath }) {
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex flex-col">
      <Navbar toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode} />
      <Breadcrumb currentPath={currentPath} />
      <main className="flex-1  ">
        {children}
      </main>
    </div>
  );
}