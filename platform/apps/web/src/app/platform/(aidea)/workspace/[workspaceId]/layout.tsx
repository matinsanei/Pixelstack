// app/(dashboard)/workspace/[workspaceId]/layout.tsx
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useParams, usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Lightbulb,
  Users,
  Settings,
  Plus,
  ChevronDown,
  Search,
  Bell,
  MoreHorizontal,
  Folder,
  Star,
  Archive,
  TrendingUp,
} from 'lucide-react';

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const params = useParams();
  const pathname = usePathname();
  const workspaceId = params.workspaceId as string;

  const [workspaces] = useState([
    { id: 'ws-1', name: 'Personal Workspace', icon: '👤' },
    { id: 'ws-2', name: 'Startup Ideas', icon: '🚀' },
    { id: 'ws-3', name: 'AI Research', icon: '🤖' },
  ]);

  const currentWorkspace = workspaces.find((w) => w.id === workspaceId) || workspaces[0];

const navigation = [
  {
    name: 'Overview',
    href: `/platform/workspace/${workspaceId}`,
    icon: LayoutDashboard,
    exact: true,
  },
  {
    name: 'Ideas',
    icon: Lightbulb,
    children: [
      { name: 'All Ideas', href: `/platform/workspace/${workspaceId}?view=ideas` },
      { name: 'Starred', href: `/platform/workspace/${workspaceId}?view=starred`, icon: Star },
      { name: 'Trending', href: `/platform/workspace/${workspaceId}?view=trending`, icon: TrendingUp },
      { name: 'Archived', href: `/platform/workspace/${workspaceId}?view=archived`, icon: Archive },
    ],
  },
  {
    name: 'Members',
    href: `/platform/workspace/${workspaceId}/settings/members`,
    icon: Users,
  },
  {
    name: 'Settings',
    href: `/platform/workspace/${workspaceId}/settings`,
    icon: Settings,
  },
];


  const [expandedSections, setExpandedSections] = useState<string[]>(['Ideas']);

  const toggleSection = (name: string) => {
    setExpandedSections((prev) =>
      prev.includes(name) ? prev.filter((s) => s !== name) : [...prev, name]
    );
  };

  const isActive = (href: string, exact = false) => {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  };

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        {/* Workspace Switcher */}
        <div className="p-4 border-b border-gray-200">
          <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-50 transition-colors group">
            <span className="text-2xl">{currentWorkspace.icon}</span>
            <div className="flex-1 text-left">
              <div className="font-semibold text-sm text-gray-900">
                {currentWorkspace.name}
              </div>
              <div className="text-xs text-gray-500">Free Plan</div>
            </div>
            <ChevronDown className="w-4 h-4 text-gray-400 group-hover:text-gray-600" />
          </button>
        </div>

        {/* Search */}
        <div className="p-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search ideas..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-2 overflow-y-auto">
          <div className="space-y-1">
            {navigation.map((item) => (
              <div key={item.name}>
                {item.children ? (
                  <>
                    <button
                      onClick={() => toggleSection(item.name)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-sm font-medium text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                    >
                      <item.icon className="w-4 h-4" />
                      <span className="flex-1 text-left">{item.name}</span>
                      <ChevronDown
                        className={`w-4 h-4 transition-transform ${
                          expandedSections.includes(item.name) ? 'rotate-0' : '-rotate-90'
                        }`}
                      />
                    </button>
                    {expandedSections.includes(item.name) && (
                      <div className="ml-6 mt-1 space-y-1">
                        {item.children.map((child) => (
                          <Link
                            key={child.name}
                            href={child.href}
                            className={`flex items-center gap-2 px-3 py-1.5 text-sm rounded-lg transition-colors ${
                              isActive(child.href)
                                ? 'bg-blue-50 text-blue-700 font-medium'
                                : 'text-gray-600 hover:bg-gray-50'
                            }`}
                          >
                            {child.icon && <child.icon className="w-3.5 h-3.5" />}
                            {child.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </>
                ) : (
                  <Link
                    href={item.href}
                    className={`flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                      isActive(item.href, item.exact)
                        ? 'bg-blue-50 text-blue-700'
                        : 'text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    <item.icon className="w-4 h-4" />
                    {item.name}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </nav>

        {/* New Idea Button */}
        <div className="p-4 border-t border-gray-200">
          <button className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors">
            <Plus className="w-4 h-4" />
            New Idea
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <h1 className="text-lg font-semibold text-gray-900">
              {pathname.includes('/settings')
                ? 'Workspace Settings'
                : pathname.includes('/idea/')
                ? 'Idea Details'
                : 'Dashboard'}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors relative">
              <Bell className="w-5 h-5" />
              <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-red-500 rounded-full"></span>
            </button>
            <button className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-50 rounded-lg transition-colors">
              <MoreHorizontal className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
