// src/app/(dashboard)/ideas/layout.tsx
import type { ReactNode } from 'react';
import Link from 'next/link';
import { Lightbulb, Plus, BarChart3, BookOpen, Rocket } from 'lucide-react';

interface LayoutProps { children: ReactNode }

export default function IdeasLayout({ children }: LayoutProps) {
  const navItems = [
    { href: '/ideas',          icon: Lightbulb,   label: 'All Ideas'   },
    { href: '/ideas?tab=mine', icon: BookOpen,     label: 'My Ideas'    },
    { href: '/ideas?tab=voted',icon: BarChart3,    label: 'Voted'       },
    { href: '/ideas?tab=roadmap', icon: Rocket,    label: 'Roadmap'     },
  ];

  return (
    <div className="min-h-screen bg-[#0c0c0e]">
      {/* Module Header */}
      <div className="border-b border-white/10 bg-[#0c0c0e]/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex items-center justify-between h-14">
            {/* Brand */}
            <div className="flex items-center gap-3">
              <div className="w-7 h-7 rounded-lg bg-purple-600/20 border border-purple-500/30 flex items-center justify-center">
                <Lightbulb size={15} className="text-purple-300" />
              </div>
              <span className="text-sm font-semibold text-white">Ideas Board</span>
            </div>

            {/* Nav */}
            <nav className="hidden md:flex items-center gap-1">
              {navItems.map(({ href, icon: Icon, label }) => (
                <Link
                  key={href}
                  href={href}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-gray-400 hover:text-white hover:bg-purple-600/10 transition-all"
                >
                  <Icon size={14} /> {label}
                </Link>
              ))}
            </nav>

            {/* CTA */}
            <Link
              href="/ideas/new"
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium transition-all shadow-[0_0_15px_rgba(147,51,234,0.3)]"
            >
              <Plus size={16} /> Submit Idea
            </Link>
          </div>
        </div>
      </div>

      {/* Page Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {children}
      </main>
    </div>
  );
}
