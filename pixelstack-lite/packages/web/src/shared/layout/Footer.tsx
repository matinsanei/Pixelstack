"use client";

import React, { useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";

const Footer: React.FC<{ className?: string }> = ({ className = "" }) => {
  const router = useRouter();
  const currentYear = useMemo(() => new Date().getFullYear(), []);

  const footerLinks = useMemo(
    () => [
      {
        title: "Platform",
        links: [
          { name: "Status", path: "/status" },
        ],
      },
      {
        title: "Community",
        links: [
          { name: "Blog", path: "/blog" },
          { name: "Support", path: "/support" },
          { name: "FAQ", path: "/faq" },
        ],
      },
      {
        title: "Legal",
        links: [
          { name: "Privacy", path: "/privacy" },
          { name: "Terms", path: "/terms" },
          { name: "Security", path: "/security" },
        ],
      },
    ],
    []
  );

  const handleLinkClick = useCallback(
    (path: string) => {
      try {
        router.push(path);
      } catch (error) {
        console.error("Navigation error:", error);
      }
    },
    [router]
  );

  return (
    <footer
      className={`relative bg-[#0a0a0f] text-gray-400 overflow-hidden ${className}`}
      role="contentinfo"
    >
      {/* Purple accent bar */}
      <div className="h-1 w-full bg-gradient-to-r from-purple-600 via-purple-500 to-indigo-500" />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 mb-12">
          {/* Brand */}
          <div className="col-span-2 sm:col-span-1">
            <span
              onClick={() => router.push("/")}
              className="text-lg font-bold text-white tracking-tight cursor-pointer hover:text-purple-400 transition-colors"
            >
              PixelStack
            </span>
            <p className="text-xs text-gray-500 mt-2 leading-relaxed">
              Digital Experience Platform
            </p>
          </div>

          {footerLinks.map((section, index) => (
            <div key={index} className="space-y-3">
              <h3 className="text-xs font-semibold text-white/80 uppercase tracking-wider">
                {section.title}
              </h3>
              <ul className="space-y-2">
                {section.links.map((link, linkIndex) => (
                  <li key={linkIndex}>
                    <button
                      onClick={() => handleLinkClick(link.path)}
                      className="text-sm text-gray-500 hover:text-purple-400 transition-colors"
                    >
                      {link.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div className="border-t border-white/[0.06] pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-gray-600">
          <span>&copy; {currentYear} PixelStack. All rights reserved.</span>
          <span>
            Built with <span className="text-purple-500">&hearts;</span> by PixelStack
          </span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
