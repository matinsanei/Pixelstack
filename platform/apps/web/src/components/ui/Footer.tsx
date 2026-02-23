"use client";

import React, { useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/AppIcon";

// White-label configuration - easily customizable
const BRAND_CONFIG = {
  name: "PixelStack",
  tagline: "Enterprise E-Commerce Platform",
  description: "A modern, scalable white-label e-commerce solution built for performance and customization.",
  primaryColor: "#0969da", // GitHub blue
  accentColor: "#1f6feb",
};

const Footer: React.FC = () => {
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
      className="relative bg-[#0d1117] text-gray-300 pb-20 lg:pb-0 border-t border-[#30363d]" 
      role="contentinfo"
    >
      {/* Subtle gradient overlay */}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#0d1117] to-[#010409] pointer-events-none opacity-60" />
      
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        {/* Main content grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-8 lg:gap-12 mb-16">
          {/* Brand section */}
          <div className="col-span-2 space-y-6">
            <div className="flex items-center gap-3 group cursor-pointer" onClick={() => router.push("/")}>
              <div className="relative">
                <div className="absolute inset-0 bg-[#1f6feb] blur-xl opacity-20 group-hover:opacity-40 transition-opacity" />
                <div className="relative w-10 h-10 bg-gradient-to-br from-[#1f6feb] to-[#0969da] rounded-lg flex items-center justify-center shadow-lg shadow-[#1f6feb]/20">
                  <Icon name="Zap" size={22} color="white" strokeWidth={2.5} />
                </div>
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-bold text-white tracking-tight">{BRAND_CONFIG.name}</span>
                <span className="text-xs text-gray-500 font-medium">{BRAND_CONFIG.tagline}</span>
              </div>
            </div>

            <p className="text-sm text-gray-400 leading-relaxed max-w-sm">
              {BRAND_CONFIG.description}
            </p>

            {/* Social links */}
            <div className="flex items-center gap-2">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-9 h-9 bg-[#21262d] hover:bg-[#30363d] border border-[#30363d] hover:border-[#484f58] rounded-lg flex items-center justify-center transition-all duration-200 group"
                  aria-label={social.name}
                >
                  <Icon 
                    name={social.icon} 
                    size={16} 
                    className="text-gray-400 group-hover:text-[#58a6ff] transition-colors" 
                  />
                </a>
              ))}
            </div>
          </div>

          {/* Navigation sections */}
          {footerSections.map((section, index) => (
            <div key={index} className="space-y-4">
              <h3 className="text-xs font-semibold text-white uppercase tracking-wider">
                {section.title}
              </h3>
              <ul className="space-y-2.5">
                {section.links.map((link, linkIndex) => (
                  <li key={linkIndex}>
                    <button
                      onClick={() => handleLinkClick(link.path)}
                      className="text-sm text-gray-400 hover:text-[#58a6ff] transition-colors duration-150 inline-flex items-center gap-1 group"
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

        {/* Newsletter section */}
        <div className="border-t border-[#21262d] pt-12 pb-12">
          <div className="max-w-2xl mx-auto text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#1f6feb]/10 border border-[#1f6feb]/20 rounded-full mb-2">
              <Icon name="Mail" size={14} className="text-[#58a6ff]" />
              <span className="text-xs font-medium text-[#58a6ff]">Stay Updated</span>
            </div>
            <h3 className="text-2xl font-bold text-white">Subscribe to our newsletter</h3>
            <p className="text-sm text-gray-400 max-w-md mx-auto">
              Get the latest updates, articles, and resources delivered to your inbox weekly.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto mt-6">
              <input
                type="email"
                placeholder="Enter your email"
                className="flex-1 px-4 py-2.5 bg-[#0d1117] border border-[#30363d] hover:border-[#484f58] focus:border-[#1f6feb] focus:ring-2 focus:ring-[#1f6feb]/20 rounded-lg text-sm text-white placeholder-gray-500 outline-none transition-all duration-200"
              />
              <button
                className="px-6 py-2.5 bg-[#238636] hover:bg-[#2ea043] text-white text-sm font-semibold rounded-lg transition-colors duration-200 inline-flex items-center justify-center gap-2 shadow-lg shadow-[#238636]/20"
              >
                <span>Subscribe</span>
                <Icon name="ArrowRight" size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="border-t border-[#21262d] pt-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center gap-4 text-xs text-gray-500">
              <span>© {currentYear} {BRAND_CONFIG.name}. All rights reserved.</span>
              <div className="flex items-center gap-4">
                {["Privacy", "Terms", "Security", "Status"].map((item, idx) => (
                  <React.Fragment key={item}>
                    {idx > 0 && <span className="text-[#30363d]">•</span>}
                    <button
                      className="hover:text-[#58a6ff] transition-colors duration-150"
                      onClick={() => handleLinkClick(`/${item.toLowerCase()}`)}
                    >
                      {item}
                    </button>
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Built by badge */}
            <div className="flex items-center gap-2 px-4 py-2 bg-[#161b22] border border-[#30363d] rounded-lg">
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