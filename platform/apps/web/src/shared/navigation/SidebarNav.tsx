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
  GitBranch
  // ----------------------------------
} from "./icons";

const NAV_SECTIONS = [
  {
    title: "Main",
    items: [
      { label: "Dashboard",     href: "/platform/dashboard",     Icon: DashboardIcon },
      { label: "My Ideas",      href: "/platform/ideas",         Icon: IdeasIcon },
      { label: "Workspaces",    href: "/platform/workspace",     Icon: WorkspacesIcon },
      // --- اضافه شده ---
      { label: "Personal Lab",  href: "/platform/personal-lab",  Icon: PersonalLabIcon },
      // -----------------
    ],
  },
  {
    title: "Explore",
    items: [
      { label: "Community",     href: "/platform/community",     Icon: CommunityIcon },
      { label: "Knowledge Hub", href: "/platform/knowledge-hub", Icon: KnowledgeIcon },
      { label: "Marketplace",   href: "/platform/marketplace",   Icon: MarketplaceIcon },
      // --- اضافه شده ---
      // Innovation Discovery را می توان به این بخش یا بخش Tools & AI اضافه کرد. فعلا اینجا قرار می دهیم:
      // { label: "Innovation Discovery", href: "/platform/discovery", Icon: DiscoveryIcon }, // نیاز به تعریف DiscoveryIcon
      // -----------------
    ],
  },
  // --- بخش جدید ---
  {
    title: "Tools & AI",
    items: [
      { label: "Idea Graph Editor", href: "/platform/graph-editor", Icon: GitBranch }, // نیاز به تعریف آیکون مناسب
      { label: "AI Analysis Engine", href: "/platform/ai-analysis", Icon: AIAnalysisIcon },
      { label: "Research Assistant", href: "/platform/research", Icon: ResearchIcon },
      // --- در ادامه می توان موارد دیگری مانند Data Analysis و BYOM را هم اضافه کرد ---
      // { label: "Data Analysis", href: "/platform/data-analysis", Icon: DataAnalysisIcon }, // نیاز به تعریف
      // { label: "BYOM Hub", href: "/platform/byom", Icon: BYOMIcon }, // نیاز به تعریف
    ],
  },
  // -----------------
  // --- بخش جدید ---
  {
    title: "Connect",
    items: [
      { label: "Social Feed",   href: "/platform/feed",       Icon: SocialFeedIcon },
      { label: "Team Collaboration", href: "/platform/collaboration", Icon: TeamIcon },
      { label: "Mentorship & Investment", href: "/platform/connect", Icon: MentorshipIcon },
      // --- پیام‌رسانی و حریم خصوصی را هم می‌توان به اینجا یا بخش تنظیمات اضافه کرد ---
      // { label: "Messaging", href: "/platform/messaging", Icon: MessagingIcon }, // نیاز به تعریف
    ],
  },
  // -----------------
];

interface SidebarNavProps {
  isMinimized: boolean;
}

export default function SidebarNav({ isMinimized }: SidebarNavProps) {
  const pathname = usePathname();

  // تابع کمکی برای رندر کردن آیکون‌ها (در صورت عدم وجود آیکون، null برگردانده می‌شود)
  const renderIcon = (Icon: any, isActive: boolean, isMinimized: boolean) => {
    if (!Icon) return null; // اگر آیکونی تعریف نشده باشد، چیزی نمایش داده نمی‌شود

    // کلاس‌های آیکون بر اساس وضعیت فعال/غیرفعال و minimize بودن Sidebar
    const iconClasses = `
      transition-colors duration-200
      ${isActive
        ? "text-indigo-400" // رنگ آیکون فعال: بنفش
        : "text-gray-400 group-hover:text-gray-200" // رنگ آیکون غیرفعال
      }
      ${isMinimized ? "mx-auto" : ""} // وسط چین کردن در حالت minimize
    `;

    return (
      <span className={`shrink-0 flex items-center justify-center ${isMinimized ? "w-full" : ""}`}>
        <Icon className={iconClasses} />
      </span>
    );
  };

  return (
    <nav className="flex-1 bg-[#141419] overflow-y-auto overflow-x-hidden py-3 px-2">
      {NAV_SECTIONS.map((section) => (
        <div key={section.title} className="mb-6">

          {/* Section title */}
          <div
            className={`
              overflow-hidden transition-all duration-200
              ${isMinimized
                ? "max-h-0 opacity-0 mb-0"
                : "max-h-8 opacity-100 mb-2"
              }
            `}
          >
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-gray-500 whitespace-nowrap">
              {section.title}
            </p>
          </div>

          {/* Divider */}
          <div
            className={`
              mx-auto border-t border-gray-200 dark:border-gray-700
              transition-all duration-200
              ${isMinimized ? "mb-3 opacity-100" : "mb-0 opacity-0 h-0"}
            `}
          />

          <ul className="flex flex-col gap-1">
            {section.items.map(({ label, href, Icon }) => {
              const isActive = pathname === href || pathname.startsWith(href + "/");

              return (
                <li key={href}>
                  <Link
                    href={href}
                    title={isMinimized ? label : undefined}
                    className={`
                      group relative flex items-center gap-3 px-3 py-2.5 rounded-lg
                      text-sm font-medium
                      transition-colors duration-200
                      ${isActive
                        ? "bg-indigo-900/30 text-indigo-300"
                        : "text-gray-300 dark:text-gray-300 hover:bg-gray-700/50"
                      }
                    `}
                  >
                    {/* Active indicator */}
                    {isActive && !isMinimized && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-indigo-400 rounded-r-full" />
                    )}

                    {/* Icon rendering */}
                    {renderIcon(Icon, isActive, isMinimized)}

                    {/* Label text */}
                    <span
                      className={`
                        truncate whitespace-nowrap
                        transition-all duration-200
                        ${isMinimized
                          ? "opacity-0 w-0 overflow-hidden"
                          : "opacity-100 w-auto"
                        }
                      `}
                    >
                      {label}
                    </span>

                    {/* Tooltip */}
                    <span
                      className={`
                        absolute left-full ml-4 px-3 py-1.5
                        bg-gray-700 dark:bg-gray-700 text-white text-xs font-medium
                        rounded-md whitespace-nowrap pointer-events-none
                        opacity-0 invisible group-hover:opacity-100 group-hover:visible
                        translate-x-2 group-hover:translate-x-0
                        transition-all duration-200 z-[60] shadow-xl
                        ${isMinimized ? "block" : "hidden"}
                      `}
                    >
                      {label}
                      <span className="absolute right-full top-1/2 -translate-y-1/2 border-[5px] border-transparent border-r-gray-700 dark:border-r-gray-700" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
