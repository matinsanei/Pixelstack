// src/components/MainLayout.jsx
import React from 'react';
import Navbar from '../components/Navbar';

export default function MainLayout({ children, toggleDarkMode, isDarkMode }) {
  return (
    <div className="bg-[#050505] flex flex-col h-screen overflow-hidden">
      <Navbar toggleDarkMode={toggleDarkMode} isDarkMode={isDarkMode} />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}