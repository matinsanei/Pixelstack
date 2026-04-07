'use client';

import { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

// --- SVG Icons (Clean Enterprise Icons) ---
const icons = {
  user: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="9" cy="5.5" r="3.2" />
      <path d="M2.5 15.5c1.2-3 4.4-4 6.5-4s5.3 1 6.5 4" />
    </svg>
  ),
  bell: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M9 17c1.1 0 2-.9 2-2H7c0 1.1.9 2 2 2z" />
      <path d="M3 13h12l-1.5-2V8a4.5 4.5 0 00-9 0v3L3 13z" />
    </svg>
  ),
  lock: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="8" width="12" height="9" rx="2" />
      <path d="M6 8V5a3 3 0 016 0v3" />
    </svg>
  ),
  robot: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="6" width="12" height="9" rx="2" />
      <circle cx="7" cy="10" r="1" />
      <circle cx="11" cy="10" r="1" />
      <path d="M9 6V3" />
    </svg>
  ),
  key: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="6" cy="6" r="3" />
      <path d="M9 6h7l-2 2 2 2" />
    </svg>
  ),
  link: (
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M7 12l-2 2a3 3 0 004 4l2-2" />
      <path d="M11 6l2-2a3 3 0 00-4-4L7 2" />
    </svg>
  ),
  server: ( // New Icon for Server Settings
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <rect x="3" y="3" width="12" height="12" rx="2" />
      <path d="M7 7v2M11 7v2" />
      <path d="M3 10h12" />
    </svg>
  ),
  shield: ( // New Icon for Security
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M12 17l-3 2-3-2M6 12v-5a3 3 0 016 0v5l-3 2-3-2z" />
    </svg>
  ),
  dollar: ( // New Icon for Billing
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M7 10h4M7 14h2" />
      <circle cx="9" cy="9" r="6" />
    </svg>
  ),
  users: ( // New Icon for Team Management
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M9 7c2.2 0 4-1.8 4-4s-1.8-4-4-4-4 1.8-4 4" />
      <path d="M16 21v-2a4 4 0 00-4-4H4a4 4 0 00-4 4v2" />
    </svg>
  ),
  gitBranch: ( // New Icon for Source Control
    <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M6 3v10l-3-3M3 10l3-3" />
      <path d="M6 13h8a2 2 0 002-2V3a2 2 0 00-2-2H6a2 2 0 00-2 2v6" />
    </svg>
  ),
};

// --- Sections Data with more items and descriptions ---
const sections = [
  {
    title: "Account & Security",
    description: "Manage your profile, login details, and security settings.",
    items: [
      { label: "Profile Overview", href: "/platform/settings/account/profile", icon: icons.user },
      { label: "Login & Password", href: "/platform/settings/account/auth", icon: icons.lock },
      { label: "Two-Factor Authentication", href: "/platform/settings/account/2fa", icon: icons.shield },
      { label: "Sessions", href: "/platform/settings/account/sessions", icon: icons.key },
    ],
  },
  {
    title: "Notifications",
    description: "Configure how and when you receive alerts.",
    items: [
      { label: "Email Notifications", href: "/platform/settings/notifications/email", icon: icons.bell },
      { label: "In-App Alerts", href: "/platform/settings/notifications/inapp", icon: icons.link }, // Reusing link icon for general alerts
      { label: "Push Notifications", href: "/platform/settings/notifications/push", icon: icons.bell }, // Another bell for push
    ],
  },
  {
    title: "Billing & Plans",
    description: "Manage your subscription, invoices, and payment methods.",
    items: [
      { label: "Subscription Plan", href: "/platform/settings/billing/plan", icon: icons.dollar },
      { label: "Payment Methods", href: "/platform/settings/billing/payment", icon: icons.dollar }, // Reusing dollar for payments
      { label: "Billing History", href: "/platform/settings/billing/history", icon: icons.dollar }, // Reusing dollar for history
    ],
  },
  {
    title: "Team Management",
    description: "Invite and manage users within your organization.",
    items: [
      { label: "Users & Roles", href: "/platform/settings/team/users", icon: icons.users },
      { label: "Permissions", href: "/platform/settings/team/permissions", icon: icons.shield }, // Reusing shield for permissions
      { label: "Invitations", href: "/platform/settings/team/invitations", icon: icons.users }, // Reusing users for invitations
    ],
  },
  {
    title: "Integrations & API",
    description: "Connect with third-party services and manage API access.",
    items: [
      { label: "API Keys", href: "/platform/settings/integrations/api", icon: icons.key },
      { label: "Webhooks", href: "/platform/settings/integrations/webhooks", icon: icons.link },
      { label: "Connected Services", href: "/platform/settings/integrations/connected", icon: icons.link }, // Reusing link for connected services
      { label: "Source Control", href: "/platform/settings/integrations/sourcecontrol", icon: icons.gitBranch },
    ],
  },
  {
    title: "Advanced Configuration",
    description: "Developer‑oriented settings and experimental features.",
    items: [
      { label: "Bring Your Own Model (BYOM)", href: "/platform/settings/byom", icon: icons.robot },
      { label: "Server Settings", href: "/platform/settings/advanced/server", icon: icons.server },
      { label: "Feature Flags", href: "/platform/settings/advanced/flags", icon: icons.key }, // Reusing key for flags
    ],
  },
];

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-[#0c0c0e]">
      
      {/* Sidebar --- No rounded corners on the right side for seamless integration --- */}
      <aside className="w-80 flex-shrink-0 p-8 bg-[#141419] border-r border-white/10 backdrop-blur-xl shadow-[0_0_40px_rgba(0,0,0,0.35)]">
        
        <div className="flex flex-col h-full">
          
          <h1 className="text-3xl font-extrabold text-white mb-6 tracking-tight">Platform Settings</h1>

          <nav className="flex-1 space-y-10">
            {sections.map((section) => (
              <div key={section.title}>
                
                {/* Section Title and Description */}
                <div>
                  <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    {section.title}
                  </h2>
                  <p className="text-[11px] text-gray-500 mb-4 leading-relaxed">
                    {section.description}
                  </p>
                </div>

                <ul className="space-y-1.5">
                  {section.items.map((item) => (
                    <li key={item.href}>
                      <SettingsLink href={item.href} icon={item.icon}>
                        {item.label}
                      </SettingsLink>
                    </li>
                  ))}
                </ul>

              </div>
            ))}
          </nav>

          {/* Footer Section */}
          <div className="mt-auto text-center text-xs text-gray-600 pt-6 border-t border-white/5">
            &copy; {new Date().getFullYear()} Enterprise Platform.  
            <br /> All rights reserved.
          </div>

        </div>
      </aside>

      {/* Content Area */}
      <main className="flex-1 p-10 bg-[#0c0c0e]">
        <div className="pt-2">{children}</div>
      </main>

    </div>
  );
}

// --- SettingsLink Component ---
function SettingsLink({ href, icon, children }: { href: string; icon: ReactNode; children: ReactNode }) {
  const pathname = usePathname();
  const isActive = pathname === href;

  return (
    <Link
      href={href}
      className={`
        flex items-center gap-4 px-4 py-3 rounded-xl text-sm font-medium w-full
        transition-all duration-200 
        ${isActive
          ? "bg-purple-600/20 text-purple-300 border border-purple-500/30 shadow-[0_0_20px_rgba(155,80,255,0.15)]"
          : "text-gray-300 hover:text-white hover:bg-white/5 border border-transparent"}
      `}
    >
      {/* Icon Container */}
      <span className="w-5 h-5 flex items-center justify-center text-gray-400">{icon}</span>
      
      {/* Link Label */}
      <span className="flex-grow">{children}</span>
      
      {/* Active Indicator (if this link is the current page) */}
      {isActive && <span className="ml-auto w-1.5 h-4 bg-purple-400 rounded-full"></span>}
    </Link>
  );
}
