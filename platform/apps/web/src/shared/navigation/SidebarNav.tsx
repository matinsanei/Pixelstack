"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  DashboardIcon,
  IdeasIcon,
  WorkspacesIcon,
  CommunityIcon,
  KnowledgeIcon,
  MarketplaceIcon,
  PersonalLabIcon,
  AIAnalysisIcon,
  ResearchIcon,
  SocialFeedIcon,
  TeamIcon,
  MentorshipIcon,
  GitBranch,
  ChatIcon,
} from "./icons";

import { ChevronLeft, ChevronRight } from "lucide-react";

const NAV_SECTIONS = [
  {
    title: "Main",
    items: [
      { label: "Dashboard", href: "/platform/dashboard", Icon: DashboardIcon },
      { label: "My Ideas", href: "/platform/ideas", Icon: IdeasIcon },
      { label: "Workspaces", href: "/platform/workspace", Icon: WorkspacesIcon },
      { label: "Personal Lab", href: "/platform/personal-lab", Icon: PersonalLabIcon },
    ],
  },
  {
    title: "Explore",
    items: [
      { label: "Community", href: "/platform/community", Icon: CommunityIcon },
      { label: "Knowledge Hub", href: "/platform/knowledge-hub", Icon: KnowledgeIcon },
      { label: "Marketplace", href: "/platform/marketplace", Icon: MarketplaceIcon },
    ],
  },
  {
    title: "Tools & AI",
    items: [
      { label: "Idea Graph Editor", href: "/platform/graph-editor", Icon: GitBranch },
      { label: "AI Analysis Engine", href: "/platform/ai-analysis", Icon: AIAnalysisIcon },
      { label: "Research Assistant", href: "/platform/research", Icon: ResearchIcon },
    ],
  },
  {
    title: "Connect",
    items: [
      { label: "Chat", href: "/platform/chat", Icon: ChatIcon },

      { label: "Social Feed", href: "/platform/feed", Icon: SocialFeedIcon },
      { label: "Team Collaboration", href: "/platform/collaboration", Icon: TeamIcon },
      { label: "Mentorship & Investment", href: "/platform/connect", Icon: MentorshipIcon },
    ],
  },
];

interface SidebarNavProps {
  isMinimized: boolean;
  onToggle: () => void;
}

export default function SidebarNav({ isMinimized, onToggle }: SidebarNavProps) {
  const pathname = usePathname();

  const renderIcon = (Icon: any, isActive: boolean) => {
    if (!Icon) return null;

    return (
      <span className="w-6 h-6 flex items-center justify-center shrink-0">
        <Icon
          className={`transition-colors duration-200 ${
            isActive
              ? "text-indigo-400"
              : "text-gray-400 group-hover:text-gray-200"
          }`}
        />
      </span>
    );
  };

  return (
    <div className="relative h-full">

      {/* TOGGLE BUTTON FLOATING */}
      <button
        onClick={onToggle}
        className="
        absolute -right-3 top-6 z-50
        flex items-center justify-center
        w-7 h-7
        rounded-full
        bg-[#1c1c24]
        border border-indigo-500/40
        text-gray-300
        shadow-lg
        hover:bg-indigo-500/20
        hover:text-indigo-300
        transition
        "
      >
        {isMinimized ? (
          <ChevronRight size={16} />
        ) : (
          <ChevronLeft size={16} />
        )}
      </button>

      <nav className="flex-1 bg-[#141419] overflow-y-auto overflow-x-hidden py-4 px-2">

        {/* LOGO */}
        <div
          className={`px-3 mb-6 font-semibold text-[1.35rem]
          bg-gradient-to-r from-indigo-400 to-indigo-300
          text-transparent bg-clip-text tracking-tight
          transition-all duration-300
          ${isMinimized ? "opacity-0 h-0 overflow-hidden" : "opacity-100"}
          `}
        >
          Aidea
        </div>

        {NAV_SECTIONS.map((section) => (
          <div key={section.title} className="mb-4">

            {/* SECTION TITLE */}
            <div
              className={`px-3 mb-2 text-[11px] font-bold uppercase tracking-wider text-gray-400
              transition-all duration-300
              ${isMinimized ? "opacity-0 h-0 overflow-hidden" : "opacity-100"}
              `}
            >
              {section.title}
            </div>

            <ul className="flex flex-col gap-1">
              {section.items.map(({ label, href, Icon }) => {
                const isActive =
                  pathname === href || pathname.startsWith(href + "/");

                return (
                  <li key={href}>
                    <Link
                      href={href}
                      title={isMinimized ? label : undefined}
                      className={`group relative flex items-center gap-3 px-3 py-2.5 rounded-lg pl-3.5
                      text-sm font-medium transition-all duration-200
                      ${
                        isActive
                          ? "bg-indigo-900/30 text-indigo-300"
                          : "text-gray-300 hover:bg-gray-700/50"
                      }`}
                    >
                      {renderIcon(Icon, isActive)}

                      <span
                        className={`whitespace-nowrap transition-all duration-300
                        ${
                          isMinimized
                            ? "opacity-0 -translate-x-2 pointer-events-none"
                            : "opacity-100"
                        }`}
                      >
                        {label}
                      </span>

                      {isMinimized && (
                        <span
                          className="
                          absolute left-full ml-3 px-3 py-1.5
                          bg-gray-700 text-white text-xs font-medium
                          rounded-md whitespace-nowrap
                          opacity-0 invisible
                          group-hover:opacity-100 group-hover:visible
                          transition-all duration-200
                          shadow-xl z-50
                          "
                        >
                          {label}
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>
    </div>
  );
}
