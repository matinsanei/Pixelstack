"use client";

import React, { useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/shared/ui/AppIcon";

// White-label configuration - easily customizable
const BRAND_CONFIG = {
  name: "PixelStack",
  tagline: "Enterprise E-Commerce Platform",
  description: "A modern, scalable white-label e-commerce solution built for performance and customization.",
  primaryColor: "#0969da", // GitHub blue
  accentColor: "#1f6feb",
};

const Footer: React.FC<{ className?: string }> = ({ className = "" }) => {
  const router = useRouter();
  const currentYear = useMemo(() => new Date().getFullYear(), []);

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
  className={`relative bg-[#0c0f13] text-gray-300 border-t border-white/[0.07] overflow-hidden ${className}`}
  role="contentinfo"
>
  {/* Background depth layers */}
  <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0c0f13] to-black/80 opacity-70 pointer-events-none" />
  <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(40,80,160,0.12),transparent_70%)] pointer-events-none" />
  <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(255,255,255,0.03),transparent)] pointer-events-none" />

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
            <div className="absolute inset-0 bg-[#1f6feb] blur-2xl opacity-20 group-hover:opacity-40 transition-all duration-300" />
            <div className="relative w-12 h-12 bg-gradient-to-br from-[#1f6feb] to-[#0969da] rounded-xl flex items-center justify-center shadow-[0_0_25px_-8px_#1f6feb]">
              <Icon name="Zap" size={24} color="white" strokeWidth={2.4} />
            </div>
          </div>

          <div className="flex flex-col">
            <span className="text-2xl font-semibold text-white tracking-tight">
              {BRAND_CONFIG.name}
            </span>
            <span className="text-xs text-gray-500 font-medium">
              {BRAND_CONFIG.tagline}
            </span>
          </div>
        </div>

        <p className="text-sm text-gray-400 leading-relaxed max-w-sm">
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
              className="w-10 h-10 bg-[#111318] hover:bg-[#1b1f24] border border-white/[0.08] hover:border-[#1f6feb]/40
              rounded-xl flex items-center justify-center transition-all duration-200 group backdrop-blur-sm"
            >
              <Icon
                name={social.icon}
                size={17}
                className="text-gray-400 group-hover:text-[#58a6ff] transition-colors"
              />
            </a>
          ))}
        </div>
      </div>

      {/* nav sections unchanged, but with improved colors */}
      {footerSections.map((section, index) => (
        <div key={index} className="space-y-4">
          <h3 className="text-xs font-semibold text-white/90 uppercase tracking-wider">
            {section.title}
          </h3>
          <ul className="space-y-2.5">
            {section.links.map((link, linkIndex) => (
              <li key={linkIndex}>
                <button
                  onClick={() => handleLinkClick(link.path)}
                  className="text-sm text-gray-400 hover:text-[#58a6ff] transition-all duration-150 inline-flex items-center gap-1 group"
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
    <div className="border-t border-white/[0.07] pt-14 pb-14">
      <div className="max-w-2xl mx-auto text-center space-y-5">

        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-[#1f6feb]/10 border border-[#1f6feb]/30 rounded-full">
          <Icon name="Mail" size={15} className="text-[#58a6ff]" />
          <span className="text-xs font-medium text-[#58a6ff]">
            Stay Updated
          </span>
        </div>

        <h3 className="text-3xl font-bold text-white tracking-tight">
          Subscribe to our newsletter
        </h3>

        <p className="text-sm text-gray-400 max-w-md mx-auto leading-relaxed">
          Get the latest updates, articles, and resources delivered to your inbox weekly.
        </p>

        <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto mt-7">
          <input
            type="email"
            placeholder="Enter your email"
            className="flex-1 px-4 py-2.5 bg-[#0c0f13] border border-white/[0.08]
            focus:border-[#1f6feb] focus:ring-2 focus:ring-[#1f6feb]/20 
            rounded-lg text-sm text-white placeholder-gray-500 transition-all outline-none"
          />

          <button
            className="px-6 py-2.5 bg-[#238636] hover:bg-[#2ea043] text-white text-sm font-semibold
            rounded-lg shadow-[0_6px_25px_-10px_#238636] transition-all duration-200 inline-flex items-center justify-center gap-2"
          >
            <span>Subscribe</span>
            <Icon name="ArrowRight" size={16} />
          </button>
        </div>
      </div>
    </div>

    {/* Bottom bar */}
    <div className="border-t border-white/[0.07] pt-10">
      <div className="flex flex-col lg:flex-row items-center justify-between gap-6">

        {/* left */}
        <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-gray-500">
          <span>© {currentYear} {BRAND_CONFIG.name}. All rights reserved.</span>

          <div className="flex items-center gap-4">
            {["Privacy", "Terms", "Security", "Status"].map((item, idx) => (
              <React.Fragment key={item}>
                {idx > 0 && <span className="text-white/[0.08]">•</span>}
                <button
                  onClick={() => handleLinkClick(`/${item.toLowerCase()}`)}
                  className="hover:text-[#58a6ff] transition-colors duration-150"
                >
                  {item}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Built by badge */}
        <div className="flex items-center gap-2 px-4 py-2 bg-[#0f1116] border border-white/[0.08] rounded-lg backdrop-blur-sm">
          <span className="text-xs text-gray-500">Built with</span>
          <Icon name="Heart" size={14} className="text-red-500 animate-pulse" />
          <span className="text-xs text-gray-500">by</span>
          <span className="text-xs font-semibold text-[#58a6ff]">Matin Sanei</span>
        </div>
      </div>
    </div>

  </div>
</footer>

  );
};

export default Footer;