"use client";

import React, { useMemo, useCallback } from "react";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import Logo from "./navbarcomponents/Logo";
import { useTranslations, useLocale } from "next-intl";
import { branding } from "@/config/branding";

const Footer: React.FC<{ className?: string }> = ({ className = "" }) => {
  const router = useRouter();
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const t = useTranslations('footer');
  const tc = useTranslations('common');
  const locale = useLocale();
  const companyName = locale === 'fa' ? branding.companyNameFa : branding.companyName;

  // Footer navigation structured around Ghaem Plastic's actual business:
  // product lines, customer service, about, and legal.
  const footerSections = useMemo(
    () => [
      {
        title: t('sectionCategories'),
        links: [
          { name: t('allCategories'), path: "/categories" },
          { name: t('allProducts'), path: "/products" },
        ],
      },
      {
        title: t('sectionServices'),
        links: [
          { name: t('trackOrder'), path: "/dashboard" },
          { name: t('shippingMethods'), path: "/about#shipping" },
          { name: t('returnPolicy'), path: "/terms" },
          { name: t('wholesaleGuide'), path: "/about#why" },
        ],
      },
      {
        title: t('sectionAboutUs'),
        links: [
          { name: t('contactWarehouse'), path: "/support" },
          { name: t('aboutCompany'), path: "/about" },
          { name: t('complaints'), path: "/support" },
        ],
      },
      {
        title: t('sectionLegal'),
        links: [
          { name: t('terms'), path: "/terms" },
          { name: t('privacy'), path: "/privacy" },
        ],
      },
    ],
    [t]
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
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-8 lg:gap-12 xl:gap-16 mb-16">
          
          {/* Brand */}
          <div className="col-span-2 lg:col-span-2 space-y-6">
            <Logo showText size={48} />
            <p className="text-[13px] text-gray-500 dark:text-gray-400 leading-6 max-w-xs">
              {t('description')}
            </p>

            {/* Store address — links to Google Maps at the exact coordinates */}
            <div className="space-y-2 max-w-xs">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-900 dark:text-white/90 uppercase tracking-wider">
                <Icon name="MapPin" size={14} className="text-purple-600 dark:text-purple-400" />
                {t('addressLabel')}
              </div>
              <a
                href="https://www.google.com/maps?q=32.665029,51.6993697"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-start gap-1.5 text-[13px] text-gray-500 dark:text-gray-400 leading-6 hover:text-purple-600 dark:hover:text-[#C084FC] transition-colors duration-150 group max-w-[300px]"
              >
                <span>{t('address')}</span>
                <Icon
                  name="ExternalLink"
                  size={12}
                  className="mt-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
                />
              </a>
            </div>
      </div>

      {/* nav sections unchanged, but with improved colors */}
      {footerSections.map((section, index) => (
        <div key={index} className="space-y-4">
          <h3 className="text-xs font-semibold text-gray-900 dark:text-white/90 uppercase tracking-wider whitespace-nowrap">
            {section.title}
          </h3>
          <ul className="space-y-2.5">
            {section.links.map((link, linkIndex) => (
              <li key={linkIndex}>
                <button
                  onClick={() => handleLinkClick(link.path)}
                  className="text-sm text-gray-500 dark:text-gray-400 hover:text-purple-600 dark:hover:text-[#58a6ff] transition-all duration-150 inline-flex items-center gap-1 group whitespace-nowrap"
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

    {/* Featured: Blog + FAQ — always two columns (even on mobile), with
        slightly smaller text so the titles stay on one line per card. */}
    <div className="grid grid-cols-2 gap-4 sm:gap-5 mb-16">
      <button
        onClick={() => handleLinkClick("/blog")}
        className="group relative overflow-hidden rounded-2xl bg-gradient-to-br rtl:bg-gradient-to-bl from-purple-600 to-purple-500 text-white p-5 sm:p-10 text-start flex flex-col gap-3 sm:gap-4 shadow-lg shadow-purple-500/25 hover:shadow-purple-500/40 hover:-translate-y-0.5 transition-all"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-white/15 backdrop-blur flex items-center justify-center shrink-0">
            <Icon name="Book" size={20} className="text-white" />
          </div>
          <Icon name="ArrowRight" size={18} className="opacity-80 group-hover:translate-x-1 rtl:rotate-180 transition-transform" />
        </div>
        <h3 className="text-base sm:text-3xl font-black uppercase tracking-tight leading-tight">{t('blogCardTitle')}</h3>
        <p className="text-[11px] sm:text-sm text-purple-100 font-medium leading-snug sm:leading-relaxed">{t('blogCardDesc')}</p>
      </button>

      <button
        onClick={() => handleLinkClick("/faq")}
        className="group relative overflow-hidden rounded-2xl bg-white dark:bg-[#0f1116] border border-gray-200 dark:border-white/10 p-5 sm:p-10 text-start flex flex-col gap-3 sm:gap-4 hover:border-purple-400 dark:hover:border-purple-500/50 hover:-translate-y-0.5 transition-all"
      >
        <div className="flex items-center justify-between">
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-purple-50 dark:bg-purple-500/10 border border-purple-200 dark:border-purple-500/20 flex items-center justify-center shrink-0">
            <Icon name="HelpCircle" size={20} className="text-purple-600 dark:text-purple-300" />
          </div>
          <Icon name="ArrowRight" size={18} className="opacity-60 group-hover:opacity-100 group-hover:translate-x-1 rtl:rotate-180 transition-all text-gray-400 dark:text-gray-500 group-hover:text-purple-500 dark:group-hover:text-purple-400" />
        </div>
        <h3 className="text-base sm:text-3xl font-black uppercase tracking-tight leading-tight text-gray-900 dark:text-white">{t('faqCardTitle')}</h3>
        <p className="text-[11px] sm:text-sm text-gray-500 dark:text-gray-400 font-medium leading-snug sm:leading-relaxed">{t('faqCardDesc')}</p>
      </button>
    </div>

    {/* Newsletter */}
    <div className="border-t border-gray-200/60 dark:border-white/[0.06] pt-10">
      <div className="max-w-2xl mx-auto bg-gray-50/70 dark:bg-white/[0.03] border border-gray-200/60 dark:border-white/[0.06] rounded-2xl p-6 sm:p-8 text-center space-y-5 mb-6">

        <div className="inline-flex items-center gap-2 px-4 py-1.5 bg-purple-50 dark:bg-[#1f6feb]/10 border border-purple-200 dark:border-[#1f6feb]/30 rounded-full">
          <Icon name="Mail" size={15} className="text-purple-600 dark:text-[#58a6ff]" />
          <span className="text-xs font-medium text-purple-600 dark:text-[#58a6ff]">
            {t('stayUpdated')}
          </span>
        </div>

        <h3 className="text-2xl sm:text-3xl font-bold text-gray-900 dark:text-white tracking-tight">
          {t('subscribeTitle')}
        </h3>

        <p className="text-sm text-gray-500 dark:text-gray-400 max-w-md mx-auto leading-relaxed">
          {t('subscribeDescription')}
        </p>

        <div className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto mt-7">
          <input
            type="email"
            placeholder={t('emailPlaceholder')}
            className="flex-1 px-4 py-3 bg-white dark:bg-[#0c0f13] border border-gray-300 dark:border-white/15
            focus:border-purple-500 dark:focus:border-[#1f6feb] focus:ring-2 focus:ring-purple-500/20 dark:focus:ring-[#1f6feb]/20 
            rounded-xl text-sm sm:text-[15px] text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 transition-all outline-none"
          />

          <button
            disabled={true}
            className="px-7 py-3 bg-purple-600 hover:bg-purple-500 dark:bg-[#238636] dark:hover:bg-[#2ea043] text-white text-sm sm:text-[15px] font-bold
            rounded-xl shadow-lg shadow-purple-500/20 dark:shadow-[0_6px_25px_-10px_#238636] transition-all duration-200 inline-flex items-center justify-center gap-2 shrink-0"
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
          <span>© {currentYear} {companyName}. {t('allRightsReserved')}</span>

          <div className="flex items-center gap-4">
            {[
              { key: "privacy", path: "/privacy" },
              { key: "terms", path: "/terms" },
            ].map((item, idx) => (
              <React.Fragment key={item.key}>
                {idx > 0 && <span className="text-gray-300 dark:text-white/[0.08]">•</span>}
                <button
                  onClick={() => handleLinkClick(item.path)}
                  className="hover:text-purple-600 dark:hover:text-[#58a6ff] transition-colors duration-150"
                >
                  {t(item.key)}
                </button>
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* Platform signature — quiet, professional credit line. The
            PixelStack link gets a subtle grow-from-left underline on hover. */}
        <div className="flex justify-center sm:justify-start">
          <p className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-2">
            <span>
              {t('poweredBy')}{' '}
              <a
                href={branding.urls.pixelstack}
                target="_blank"
                rel="noopener noreferrer"
                className="relative font-semibold text-gray-600 dark:text-gray-300 hover:text-purple-600 dark:hover:text-[#C084FC] transition-colors duration-200
                  after:absolute after:-bottom-0.5 after:left-0 after:h-px after:w-0 after:bg-purple-500 dark:after:bg-[#C084FC]
                  hover:after:w-full after:transition-all after:duration-300"
              >
                PixelStack
              </a>
            </span>
            <span className="w-1 h-1 rounded-full bg-gray-300 dark:bg-white/15" aria-hidden="true" />
            <span>
              {t('builtBy')}{' '}
              <span className="font-semibold text-gray-600 dark:text-gray-300">
                Matin Sanei
              </span>
            </span>
          </p>
        </div>
      </div>
    </div>

  </div>
</footer>

  );
};

export default Footer;