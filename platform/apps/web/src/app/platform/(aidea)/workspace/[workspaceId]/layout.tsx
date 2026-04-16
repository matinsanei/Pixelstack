'use client';

import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  LayoutDashboard, Lightbulb, Users, Settings,
  Plug, ChevronRight, ArrowLeft, Sparkles,
  Bell, Search,
} from 'lucide-react';

// Mock implementations for WorkspaceIcon and getWorkspaceById (keeping them as they are in your code)
const WorkspaceIcon = ({ icon: Icon, color, size = "md" }: { icon: React.ComponentType<any>; color: string; size?: "sm" | "md" | "lg" }) => {
  const sizeClasses = {
    sm: "w-4 h-4",
    md: "w-5 h-5",
    lg: "w-6 h-6",
  };
  // Changed alpha value to be more subtle with violet
  return (
    <div className={`flex items-center justify-center rounded-lg ${sizeClasses[size]}`} style={{ backgroundColor: `${color}33` }}> {/* Using color with a subtle alpha */}
      <Icon size={size === "sm" ? 12 : size === "md" ? 16 : 20} color={color} />
    </div>
  );
};

const getWorkspaceById = (id: string) => {
  // Mock data
  return {
    id: id,
    name: "My Awesome Workspace",
    icon: LayoutDashboard, // Default icon
    color: "#8b5cf6", // Default violet color
    plan: "enterprise",
  };
};

const NAV_ITEMS = [
  { label: 'Overview',     href: '',            icon: LayoutDashboard },
  { label: 'Ideas',        href: '/ideas',      icon: Lightbulb },
  { label: 'Members',      href: '/settings/members',      icon: Users },
  { label: 'Integrations', href: '/settings/integrations', icon: Plug },
  { label: 'Settings',     href: '/settings',   icon: Settings },
];

export default function WorkspaceLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: { workspaceId: string };
}) {
  const pathname = usePathname();
  const workspace = getWorkspaceById(params.workspaceId);
  const base = `/platform/workspace/${params.workspaceId}`;

  return (
    // Main background color set to dark charcoal
    <div className="min-h-screen flex flex-col bg-[#0c0c0e] text-gray-300">

      {/* Top Bar */}
      {/* Darker, slightly transparent background with subtle border and blur */}
      <header className="h-14 border-b border-white/10 bg-[#0c0c0e]/80 backdrop-blur-xl sticky top-0 z-40 flex items-center px-6 gap-4">
        
        {/* Link to Workspaces - using gray tones */}
        <Link
          href="/platform/workspace"
          className="flex items-center gap-1.5 text-gray-500 hover:text-gray-300 text-xs transition-colors"
        >
          <ArrowLeft size={13} className="text-gray-500" />
          Workspaces
        </Link>

        <ChevronRight size={13} className="text-gray-700" />

        <div className="flex items-center gap-2">
          {/* Workspace Icon - using the default violet color with subtle background */}
          <WorkspaceIcon icon={workspace.icon} color={workspace.color} size="sm" />
          {/* Workspace Name - white for prominence */}
          <span className="text-sm font-medium text-white">{workspace.name}</span>
          
          {/* Enterprise Tag - using violet accent colors */}
          {workspace.plan === 'enterprise' && (
            <span className="text-xs px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-400 border border-violet-500/30 font-medium">
              Enterprise
            </span>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2">
          {/* Action Buttons - subtle gray hover, violet for generate */}
          <button className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-colors">
            <Search size={15} />
          </button>
          <button className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-300 hover:bg-gray-800 transition-colors relative">
            <Bell size={15} />
            {/* Notification Dot - violet accent */}
            <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-violet-500" />
          </button>
          {/* Generate Idea Button - prominent violet color */}
          <button className="flex items-center gap-2 px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-medium rounded-lg transition-colors">
            <Sparkles size={13} />
            Generate Idea
          </button>
        </div>
      </header>

      {/* Sub Nav */}
      {/* Dark gray background with subtle border */}
      <nav className="border-b border-white/10  px-6">
        <div className="flex items-center gap-1">
          {NAV_ITEMS.map(item => {
            const href = `${base}${item.href}`;
            const isActive = item.href === ''
              ? pathname === base
              : pathname.startsWith(href);

            return (
              <Link
                key={item.label}
                href={href}
                className={`flex items-center gap-2 px-3 py-3 text-sm border-b-2 transition-colors ${
                  isActive
                    ? 'border-violet-500 text-white' // Active state: violet border, white text
                    : 'border-transparent text-gray-500 hover:text-gray-300' // Inactive state: transparent border, gray text with white hover
                }`}
              >
                <item.icon size={14} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Content Area */}
      {/* Max width and centered, with padding */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-6 py-8">
        {children}
      </main>
    </div>
  );
}
