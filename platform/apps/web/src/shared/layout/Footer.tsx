"use client";

import React, { useMemo, useCallback } from "react";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import { useTranslations } from "next-intl";

// White-label configuration - easily customizable
const BRAND_CONFIG = {
  name: "PixelStack",
  tagline: "Enterprise E-Commerce Platform",
  description: "A modern, scalable white-label e-commerce solution built for performance and customization.",
  primaryColor: "#9333ea", // Purple
  accentColor: "#7c3aed",
};

const GithubIcon = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z"/>
  </svg>
);

const Footer: React.FC<{ className?: string }> = ({ className = "" }) => {
  const router = useRouter();
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const t = useTranslations('footer');
  const tc = useTranslations('common');

  const footerSections = useMemo(
    () => [
      {
        title: "Product",
        links: [
          { name: "Features", path: "/features" },
          { name: "Pricing", path: "/pricing" },
          { name: "Documentation", path: "/docs" },
          { name: "API Reference", path: "/api" },
          { name: "Changelog", path: "/changelog" },
        ],
      },
      {
        title: "Company",
        links: [
          { name: "About", path: "/about" },
          { name: "Blog", path: "/blog" },
          { name: "Careers", path: "/careers" },
          { name: "Contact", path: "/contact" },
          { name: "Partners", path: "/partners" },
        ],
      },
      {
        title: "Resources",
        links: [
          { name: "Community", path: "/community" },
          { name: "Support", path: "/support" },
          { name: "Status", path: "/status" },
          { name: "Security", path: "/security" },
          { name: "White Label", path: "/white-label" },
        ],
      },
      {
        title: "Legal",
        links: [
          { name: "Privacy", path: "/privacy" },
          { name: "Terms", path: "/terms" },
          { name: "License", path: "/license" },
          { name: "Cookies", path: "/cookies" },
        ],
      },
    ],
    []
  );

  const socialLinks = useMemo(
    () => [
      { name: "GitHub", icon: "Github", url: "https://github.com" },
      { name: "Twitter", icon: "Twitter", url: "https://twitter.com" },
      { name: "LinkedIn", icon: "Linkedin", url: "https://linkedin.com" },
      { name: "Discord", icon: "MessageCircle", url: "https://discord.com" },
    ],
    []
  );

  const handleLinkClick = useCallback(
    (path: string) => {
      try {
        if (path.startsWith("http")) {
          window.open(path, "_blank", "noopener noreferrer");
        } else {
          router.push(path);
        }
      } catch (error) {
        console.error("Navigation error:", error);
      }
    },
    [router]
  );

  return (
<footer 
  className={`relative bg-gray-50 dark:bg-[#0c0f13] text-gray-600 dark:text-gray-300 border-t border-gray-200 dark:border-white/[0.07] overflow-hidden ${className}`}
  role="contentinfo"
>
  {/* Background depth layers (dark mode only) */}
  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0c0f13] to-black/80 opacity-70 pointer-events-none dark:block hidden" />
  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(40,80,160,0.12),transparent_70%)] pointer-events-none dark:block hidden" />
  <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.03),transparent)] pointer-events-none dark:block hidden" />

  <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
    {/* Main grid */}
    <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-10 lg:gap-14 mb-20">
      
      {/* Brand */}
      <div className="col-span-2 space-y-7">
        <div 
          className="flex items-center gap-4 group cursor-pointer" 
          onClick={() => router.push("/")}
        >
          <div className="relative">
            {/* Glow */}
            <div className="absolute inset-0 bg-purple-400 dark:bg-[#1f6feb] blur-2xl opacity-10 dark:opacity-20 group-hover:opacity-20 dark:group-hover:opacity-40 transition-all duration-300" />
            <div className="relative w-12 h-12 bg-gradient-to-br from-purple-500 dark:from-[#1f6feb] to-purple-600 dark:to-[#0969da] rounded-xl flex items-center justify-center shadow-lg shadow-purple-500/20 dark:shadow-[0_0_25px_-8px_#1f6feb]">
              <Icon name="Zap" size={24} color="white" strokeWidth={2.4} />
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-2xl font-semibold text-gray-900 dark:text-white tracking-tight">
              {BRAND_CONFIG.name}
            </span>
            <span className="text-xs text-gray-400 dark:text-gray-500 font-medium">
              {BRAND_CONFIG.tagline}
            </span>
          </div>
        </div>

        <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed max-w-sm">
          {BRAND_CONFIG.description}
        </p>

        {/* Social links refined */}
        <div className="flex items-center gap-3">
          {socialLinks.map((social) => (
            <a
              key={social.name}
              href={social.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={social.name}
              className="w-10 h-10 bg-gray-100 dark:bg-[#111318] hover:bg-purple-50 dark:hover:bg-[#1b1f24] border border-gray-200 dark:border-white/[0.08] hover:border-purple-400 dark:hover:border-[#1f6feb]/40
              rounded-xl flex items-center justify-center transition-all duration-200 group backdrop-blur-sm"
            >
              {social.name === "GitHub" ? (
                <GithubIcon className="w-[17px] h-[17px] text-gray-500 dark:text-gray-400 group-hover:text-purple-600 dark:group-hover:text-[#58a6ff] transition-colors" />
              ) : (
                <Icon
                  name={social.icon}
                  size={17}
                  className="text-gray-500 dark:text-gray-400 group-hover:text-purple-600 dark:group-hover:text-[#58a6ff] transition-colors"
                />
              )}
            </a>
          ))}
        </div>
      </div>

      {/* nav sections unchanged, but with improved colors */}
      {footerSections.map((section, index) => (
        <div key={index} className="space-y-4">
          <h3 className="text-xs font-semibold text-gray-900 dark:text-white/90 uppercase tracking-wider">
            {section.title}
          </h3>
          <ul className="space-y-2.5">
            {section.links.map((link, linkIndex) => (
              <li key={linkIndex}>
                <button
                  onClick={() => handleLinkClick(link.path)}
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-[#58a6ff] transition-all duration-150 inline-flex items-center gap-1 group"
                >
                  <span>{link.name}</span>
                  <Icon
                    name="ArrowRight"
                    size={12}
                    className="opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200"
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>

    {/* Newsletter */}
    <div className="border-t border-gray-200 dark:border-white/[0.07] pt-14 pb-14">
      <div className="max-w-2xl mx-auto text-center space-y-5">

        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-purple-50 dark:bg-[#1f6feb]/10 border border-purple-200 dark:border-[#1f6feb]/30 rounded-full">
          <Icon name="Mail" size={15} className="text-purple-600 dark:text-[#58a6ff]" />
          <span className="text-xs font-medium text-purple-600 dark:text-[#58a6ff]">
            Stay Updated
          </span>
        </div>

        <h3 className="text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
          Subscribe to our newsletter
        </h3>

        <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
          Get the latest updates, articles, and resources delivered to your inbox weekly.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto mt-7">
          <input
            type="email"
            placeholder={t('emailPlaceholder')}
            className="flex-1 px-4 py-2.5 bg-white dark:bg-[#0c0f13] border border-gray-200 dark:border-white/[0.08]
            focus:border-purple-500 dark:focus:border-[#1f6feb] focus:ring-2 focus:ring-purple-500/20 dark:focus:ring-[#1f6feb]/20 
            rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-all outline-none"
          />

          <button
            className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 dark:bg-[#238636] dark:hover:bg-[#2ea043] text-white text-sm font-semibold
            rounded-lg shadow-lg shadow-purple-500/20 dark:shadow-[0_6px_25px_-10px_#238636] transition-all duration-200 inline-flex items-center justify-center gap-2"
          >
            <span>{tc('subscribe')}</span>
            <Icon name="ArrowRight" size={16} />
          </button>
        </div>
      </div>
    </div>

    {/* Bottom bar */}
    <div className="border-t border-gray-200 dark:border-white/[0.07] pt-10">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-6">

        {/* left */}
        <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-gray-500">
          <span>© {currentYear} {BRAND_CONFIG.name}. All rights reserved.</span>

          <div className="flex items-center gap-4">
            {["Privacy", "Terms", "Security", "Status"].map((item, idx) => (
              <React.Fragment key={item}>
                {idx > 0 && <span className="text-gray-300 dark:text-white/[0.08]">•</span>}
                <button
                  onClick={() => handleLinkClick(`/${item.toLowerCase()}`)}
                  className="hover:text-purple-600 dark:hover:text-[#58a6ff] transition-colors duration-150"
                >
                  {item}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Built by badge */}
        <div className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-[#0f1116] border border-gray-200 dark:border-white/[0.08] rounded-lg backdrop-blur-sm">
          <span className="text-xs text-gray-500">{tc('builtWith')}</span>
          <Icon name="Heart" size={14} className="text-red-500 animate-pulse" />
          <span className="text-xs text-gray-500">{tc('by')}</span>
          <span className="text-xs font-semibold text-purple-600 dark:text-[#58a6ff]">Matin Sanei</span>
        </div>
      </div>
    </div>

  </div>
</footer>

  );
};

export default Footer;