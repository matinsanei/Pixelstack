"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { SunIcon, MoonIcon } from "./icons";

interface GlobalNavProps {
  isSidebarMinimized: boolean;
  onSidebarToggle: () => void;
}

export default function GlobalNav({
  isSidebarMinimized,
  onSidebarToggle
}: GlobalNavProps) {

  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    const root = window.document.documentElement;
    const saved = localStorage.getItem("theme");

    if (saved === "dark" || saved === "light") {
      setTheme(saved);
      root.classList.add(saved);
    } else {
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const initial = prefersDark ? "dark" : "light";
      setTheme(initial);
      root.classList.add(initial);
    }
  }, []);

  const toggleTheme = () => {
    const root = window.document.documentElement;
    const next = theme === "light" ? "dark" : "light";
    root.classList.remove(theme);
    root.classList.add(next);
    localStorage.setItem("theme", next);
    setTheme(next);
  };

  return (
    <header
      className="
        fixed top-0 inset-x-0 h-16 z-50
        bg-[#0c0c0e]/90 backdrop-blur-xl
        border-b border-white/10
        flex items-center px-4 gap-4
        shadow-[0_0_40px_rgba(0,0,0,0.35)]
      "
    >
      {/* Sidebar Toggle (fixed center in minimized mode) */}
      <button
        onClick={onSidebarToggle}
        className={`
          flex items-center justify-center shrink-0
          w-9 h-9 rounded-lg
          text-gray-400 hover:text-white
          hover:bg-white/5 transition-all duration-200
        `}
      >
        {/* Three-lines icon */}
        <svg
          className="w-5 h-5 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {/* Logo */}
      <div className="text-lg font-bold tracking-tight text-white select-none">
        Aidea
      </div>

      {/* Search */}
      <div className="flex-1 max-w-lg hidden md:flex relative">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
            />
          </svg>
        </div>

        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search ideas, people..."
          className="
            w-full h-9 pl-9 pr-4 text-sm
            bg-[#141419] 
            text-gray-300 placeholder-gray-600
            rounded-xl border border-transparent
            focus:outline-none focus:ring-2 focus:ring-purple-500/40
            focus:border-purple-400/30 focus:bg-[#1a1a20]
            transition-all duration-200
          "
        />
      </div>

      {/* Navigation */}
      <nav className="hidden lg:flex items-center gap-1 text-sm font-medium">
        {[
          { label: "Feed",      href: "/platform/dashboard" },
          { label: "Ideas",     href: "/platform/ideas" },
          { label: "Community", href: "/platform/community" },
        ].map(({ label, href }) => (
          <Link
            key={href}
            href={href}
            className="
              px-3 py-1.5 rounded-lg
              text-gray-400 hover:text-white
              hover:bg-white/5 transition-colors
            "
          >
            {label}
          </Link>
        ))}
      </nav>

      {/* Right section */}
      <div className="flex items-center gap-3 ml-auto">
        {/* Theme toggle */}
        <button
          onClick={toggleTheme}
          className="
            p-2 rounded-lg text-gray-400 shrink-0
            hover:bg-white/5 hover:text-purple-400
            transition-all duration-200
          "
        >
          {theme === "light" ? <MoonIcon /> : <SunIcon />}
        </button>

        {/* New Idea Btn */}
        <Link
          href="/platform/ideas/new"
          className="
            h-9 px-4 text-sm font-semibold shrink-0
            bg-purple-600 hover:bg-purple-700
            text-white rounded-lg
            flex items-center gap-1.5
            transition-colors shadow-sm
            focus:outline-none focus:ring-2 focus:ring-purple-500/70
            focus:ring-offset-2 focus:ring-offset-[#0c0c0e]
          "
        >
          <svg className="h-4 w-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
          </svg>
          <span className="hidden sm:inline">New Idea</span>
        </Link>

        {/* Avatar */}
        <button
          className="
            relative w-9 h-9 rounded-full shrink-0
            bg-gradient-to-br from-purple-500 to-purple-700
            flex items-center justify-center
            text-white text-xs font-bold
            hover:ring-2 hover:ring-purple-500 hover:ring-offset-2
            hover:ring-offset-[#0c0c0e]
            transition-all duration-200
          "
        >
          AJ
        </button>
      </div>
    </header>
  );
}
