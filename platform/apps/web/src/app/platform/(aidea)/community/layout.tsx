"use client";



import { ReactNode } from "react";
import Link from "next/link";

const tabs = [
  { label: "Feed",       href: "/platform/community" },
  { label: "Spaces",     href: "/platform/community/spaces" },
  { label: "Events",     href: "/platform/community/events" },
  { label: "Members",    href: "/platform/community/members" },
];

export default function CommunityLayout({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Community</h1>
        <Link
          href="/platform/community/spaces/new"
          className="px-4 py-2 bg-indigo-600 text-white text-sm rounded-md hover:bg-indigo-700"
        >
          + New Space
        </Link>
      </div>

      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700 mb-6">
        {tabs.map(({ label, href }) => (
          <Link
            key={href}
            href={href}
            className="px-4 py-2 text-sm text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white border-b-2 border-transparent hover:border-indigo-500 transition-colors"
          >
            {label}
          </Link>
        ))}
      </div>

      {children}
    </div>
  );
}