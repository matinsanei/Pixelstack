"use client";

import React, { useMemo, useCallback } from "react";
import { useRouter } from "@/i18n/navigation";
import Icon from "@/shared/ui/AppIcon";
import Logo from "./navbarcomponents/Logo";
import { useTranslations, useLocale } from "next-intl";
import { branding } from "@/config/branding";
import { useShop } from "@/core/providers/ShopContext";

// HUB-STYLE FOOTER: hairline top border, neutral zinc text, zero gradients,
// zero accent colors. Link columns + brand column + quiet bottom bar.
const Footer: React.FC<{ className?: string }> = ({ className = "" }) => {
  const router = useRouter();
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const t = useTranslations('footer');
  const locale = useLocale();
  const shop = useShop();
  const companyName = shop.brand.name || (locale === 'fa' ? 'فروشگاه اینترنتی' : 'Online store');
  const descriptionText = shop.brand.tagline || shop.brand.seoDescription || '';
  const shopAddress = (shop.brand.address || '').trim();
  const supportPhone = (shop.brand.supportPhone || '').trim();
  const supportTelegram = (shop.brand.supportTelegram || '').trim();
  const social = shop.brand.social || {};
  const socialLinks = [social.instagram, social.twitter, social.telegram].filter((v): v is string => !!v && v.trim().length > 0);
  const mapHref = shop.brand.mapLat != null && shop.brand.mapLng != null
    ? `https://www.google.com/maps?q=${shop.brand.mapLat},${shop.brand.mapLng}`
    : shopAddress
      ? `https://www.google.com/maps?q=${encodeURIComponent(shopAddress)}`
      : '';

  // Footer navigation: generic store sections. Links with an empty label
  // (neutralized shop copy) are filtered out so no dead buttons render.
  const footerSections = useMemo(
    () => [
      {
        title: t('sectionCategories'),
        links: [
          { name: t('allCategories'), path: "/categories" },
          { name: t('allProducts'), path: "/products" },
        ].filter((link) => link.name),
      },
      {
        title: t('sectionServices'),
        links: [
          { name: t('trackOrder'), path: "/dashboard" },
          { name: t('shippingMethods'), path: "/about#shipping" },
          { name: t('returnPolicy'), path: "/terms" },
          { name: t('wholesaleGuide'), path: "/about#why" },
        ].filter((link) => link.name),
      },
      {
        title: t('sectionAboutUs'),
        links: [
          { name: t('contactWarehouse'), path: "/support" },
          { name: t('aboutCompany'), path: "/about" },
          { name: t('complaints'), path: "/support" },
        ].filter((link) => link.name),
      },
      {
        title: t('sectionLegal'),
        links: [
          { name: t('terms'), path: "/terms" },
          { name: t('privacy'), path: "/privacy" },
        ].filter((link) => link.name),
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
      className={`bg-white dark:bg-black text-zinc-500 border-t border-zinc-200 dark:border-zinc-900 ${className}`}
      role="contentinfo"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr] gap-8">
          {/* Brand */}
          <div className="col-span-2 md:col-span-1 space-y-4">
            <Logo showText size={32} />
            {descriptionText ? (
              <p className="text-[13px] leading-6 max-w-xs">{descriptionText}</p>
            ) : null}

            {shopAddress ? (
              <div className="space-y-1.5 max-w-xs">
                {mapHref ? (
                  <a
                    href={mapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-1.5 text-[13px] leading-6 hover:text-zinc-900 dark:hover:text-white transition-colors"
                  >
                    <Icon name="MapPin" size={14} className="mt-1 shrink-0" />
                    <span>{shopAddress}</span>
                  </a>
                ) : (
                  <p className="flex items-start gap-1.5 text-[13px] leading-6">
                    <Icon name="MapPin" size={14} className="mt-1 shrink-0" />
                    <span>{shopAddress}</span>
                  </p>
                )}
              </div>
            ) : null}

            {supportPhone || supportTelegram ? (
              <div className="space-y-1.5 max-w-xs">
                {supportPhone ? (
                  <a
                    href={`tel:${supportPhone.replace(/[^+\d]/g, "")}`}
                    className="flex items-center gap-1.5 text-[13px] hover:text-zinc-900 dark:hover:text-white transition-colors"
                  >
                    <Icon name="Phone" size={14} />
                    <span dir="ltr">{supportPhone}</span>
                  </a>
                ) : null}
                {supportTelegram ? (
                  <a
                    href={supportTelegram.startsWith('http') ? supportTelegram : `https://t.me/${supportTelegram.replace(/^@/, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[13px] hover:text-zinc-900 dark:hover:text-white transition-colors"
                  >
                    <Icon name="Send" size={14} />
                    <span dir="ltr">{supportTelegram}</span>
                  </a>
                ) : null}
              </div>
            ) : null}

            {socialLinks.length > 0 ? (
              <div className="flex items-center gap-3">
                {socialLinks.map((href) => (
                  <a
                    key={href}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-zinc-900 dark:hover:text-white transition-colors"
                  >
                    <Icon name="ExternalLink" size={16} />
                  </a>
                ))}
              </div>
            ) : null}
          </div>

          {footerSections.map((section, index) => (
            <div key={index} className="space-y-3">
              <h3 className="text-xs font-semibold text-zinc-900 dark:text-white uppercase tracking-wider whitespace-nowrap">
                {section.title}
              </h3>
              <ul className="space-y-2">
                {section.links.map((link, linkIndex) => (
                  <li key={linkIndex}>
                    <button
                      onClick={() => handleLinkClick(link.path)}
                      className="text-sm hover:text-zinc-900 dark:hover:text-white transition-colors whitespace-nowrap"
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
        <div className="border-t border-zinc-200 dark:border-zinc-900 mt-10 pt-6">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <span>© {currentYear} {companyName}. {t('allRightsReserved')}</span>
            <div className="flex items-center gap-4">
              <button
                onClick={() => handleLinkClick("/privacy")}
                className="hover:text-zinc-900 dark:hover:text-white transition-colors"
              >
                {t('privacy')}
              </button>
              <button
                onClick={() => handleLinkClick("/terms")}
                className="hover:text-zinc-900 dark:hover:text-white transition-colors"
              >
                {t('terms')}
              </button>
            </div>
            <p className="flex items-center gap-1.5">
              <span>{t('poweredBy')}</span>
              <a
                href={branding.urls.pixelstack}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-zinc-700 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors"
              >
                PixelStack
              </a>
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
