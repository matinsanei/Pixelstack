"use client";

import React, { useMemo, useCallback, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import Image from "next/image";
import Icon from "@/shared/ui/AppIcon";
import { useTranslations, useLocale } from "next-intl";
import { branding } from "@/config/branding";
import { useShop } from "@/core/providers/ShopContext";

const Footer: React.FC<{ className?: string }> = ({ className = "" }) => {
  const router = useRouter();
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const t = useTranslations("footer");
  const locale = useLocale();
  const shop = useShop();
  const isFa = locale === "fa";

  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const companyName =
    shop.brand.name || (isFa ? "سارا استادیو" : "Sara Studio");
  const descriptionText =
    shop.brand.tagline ||
    shop.brand.seoDescription ||
    (isFa
      ? "هر کوک، یادگاری از صبر و هنر دست — تابلوهای دکوراتیو، زیورآلات و هدایای گلدوزی‌شده روی کتان طبیعی."
      : "Every stitch is a keepsake of patience and craft — hand-embroidered wall art, jewelry, and heirloom gifts on natural linen.");
  const shopAddress = (shop.brand.address || "").trim();
  const supportPhone = (shop.brand.supportPhone || "").trim();
  const supportTelegram = (shop.brand.supportTelegram || "").trim();
  const social = shop.brand.social || {};
  const socialLinks = [social.instagram, social.twitter, social.telegram].filter(
    (v): v is string => !!v && v.trim().length > 0
  );
  const mapHref =
    shop.brand.mapLat != null && shop.brand.mapLng != null
      ? `https://www.google.com/maps?q=${shop.brand.mapLat},${shop.brand.mapLng}`
      : shopAddress
        ? `https://www.google.com/maps?q=${encodeURIComponent(shopAddress)}`
        : "";

  const footerSections = useMemo(
    () => [
      {
        title: t("sectionCategories"),
        links: [
          { name: t("allCategories"), path: "/categories" },
          { name: t("allProducts"), path: "/products" },
        ].filter((link) => link.name),
      },
      {
        title: t("sectionServices"),
        links: [
          { name: t("trackOrder"), path: "/dashboard" },
          { name: t("shippingMethods"), path: "/about#shipping" },
          { name: t("returnPolicy"), path: "/terms" },
          { name: t("wholesaleGuide"), path: "/about#why" },
        ].filter((link) => link.name),
      },
      {
        title: t("sectionAboutUs"),
        links: [
          { name: t("contactWarehouse"), path: "/support" },
          { name: t("aboutCompany"), path: "/about" },
          { name: t("complaints"), path: "/support" },
        ].filter((link) => link.name),
      },
      {
        title: t("sectionLegal"),
        links: [
          { name: t("terms"), path: "/terms" },
          { name: t("privacy"), path: "/privacy" },
        ].filter((link) => link.name),
      },
    ],
    [t]
  );

  const craftPromises = useMemo(
    () =>
      isFa
        ? [
            { title: "دوخت کاملاً دست‌دوز", desc: "اجرا با نخ‌های ابریشمی رنگ‌ثابت و کتان طبیعی" },
            { title: "بسته‌بندی هدیه اختصاصی", desc: "کیسه پارچه‌ای، روبان و کارت یادگاری دست‌نویس" },
            { title: "ارسال مطمئن سراسری", desc: "تحویل بسته‌بندی‌شده به تمام شهرهای ایران" },
          ]
        : [
            { title: "100% Hand-Embroidered", desc: "Colorfast silk floss on natural linen" },
            { title: "Signature Gift Wrapping", desc: "Linen pouch, ribbon, and handwritten note" },
            { title: "Nationwide Safe Delivery", desc: "Carefully packed and shipped to your door" },
          ],
    [isFa]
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

  const handleSubscribe = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (!email.trim() || !email.includes("@")) return;
      setSubscribed(true);
      setEmail("");
    },
    [email]
  );

  const scrollToTop = useCallback(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  return (
    <footer
      className={`relative overflow-hidden bg-[#1c261a] text-[#d7d7cb] pt-5 ${className}`}
      role="contentinfo"
    >
      {/* Hand-sewn running-stitch seam spaced cleanly below the top edge */}
      <div aria-hidden="true" className="w-full px-3 sm:px-6">
        <div
          className="h-0 w-full border-t-[1.5px] border-dashed border-[#d7d7cb]/45"
          style={{ filter: "drop-shadow(0 1px 0 rgba(54, 62, 51, 0.95))" }}
        />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-5 sm:px-8 lg:px-12">
        {/* Upper Editorial Band: Grand Sara Calligraphy + Studio Letter Card */}
        <div className="py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center border-b border-[#363e33]">
          <div className="lg:col-span-7 space-y-5 text-start">
            <button
              type="button"
              onClick={() => router.push("/")}
              aria-label={`${companyName} Home`}
              className="inline-flex items-center focus:outline-none focus-visible:ring-2 focus-visible:ring-[#d7d7cb]/60 rounded-lg transition-transform duration-150 ease-out enabled:active:scale-[0.96]"
              dir="ltr"
            >
              <Image
                src="/images/sara-logo-cream.png"
                alt={companyName}
                width={230}
                height={80}
                unoptimized
                className="h-16 sm:h-20 w-auto object-contain"
              />
            </button>
            <p className="text-sm sm:text-base leading-[1.9] text-[#d7d7cb]/85 max-w-xl">
              {descriptionText}
            </p>
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[24px] bg-[#262f25] border border-[#454d42] p-6 sm:p-7 text-start">
              <p className="text-xs font-medium text-[#d7d7cb]/70 mb-1.5">
                {isFa ? "نامه‌های آتلیه" : "Studio Letters"}
              </p>
              <h3 className="text-lg sm:text-xl font-semibold text-[#d7d7cb] rtl:tracking-normal">
                {isFa
                  ? "اولین نفری باشید که از آثار جدید باخبر می‌شود"
                  : "Be the first to discover new stitched pieces"}
              </h3>

              {subscribed ? (
                <div className="mt-5 rounded-xl bg-[#1c261a] border border-[#454d42] px-4 py-3 text-sm text-[#d7d7cb]">
                  {isFa
                    ? "ایمیل شما با موفقیت ثبت شد. سپاس از همراهی‌تان!"
                    : "Thank you — your email has been noted."}
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="mt-5 flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isFa ? "you@example.com" : "you@example.com"}
                    aria-label={isFa ? "ایمیل شما" : "Your email"}
                    className="flex-1 min-w-0 rounded-xl bg-[#1c261a] border border-[#454d42] px-4 py-3 text-sm text-[#d7d7cb] placeholder:text-[#5b6258] focus:outline-none focus:border-[#d7d7cb]/60 transition-colors"
                  />
                  <button
                    type="submit"
                    className="shrink-0 rounded-xl bg-[#d7d7cb] text-[#1c261a] px-6 py-3 text-sm font-semibold hover:bg-[#d7d7cb]/90 transition-[background-color,transform] duration-150 ease-out enabled:active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d7d7cb]"
                  >
                    {isFa ? "عضویت" : "Join"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* Middle Band: 4 Link Columns + Studio Contact */}
        <div className="py-12 sm:py-14 grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-8 lg:gap-10 text-start">
          {footerSections.map((section, index) => (
            <div key={index} className="space-y-4">
              <h3 className="text-xs sm:text-sm font-semibold text-[#d7d7cb] pb-2.5 border-b border-[#363e33]">
                {section.title}
              </h3>
              <ul className="space-y-3">
                {section.links.map((link, linkIndex) => (
                  <li key={linkIndex}>
                    <button
                      type="button"
                      onClick={() => handleLinkClick(link.path)}
                      className="text-sm text-[#d7d7cb]/75 hover:text-[#d7d7cb] transition-colors"
                    >
                      {link.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="col-span-2 md:col-span-4 lg:col-span-1 space-y-4">
            <h3 className="text-xs sm:text-sm font-semibold text-[#d7d7cb] pb-2.5 border-b border-[#363e33]">
              {isFa ? "ارتباط با کارگاه" : "Atelier Contact"}
            </h3>
            <div className="space-y-2.5 text-sm text-[#d7d7cb]/80">
              {shopAddress ? (
                mapHref ? (
                  <a
                    href={mapHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-2 leading-6 hover:text-[#d7d7cb] transition-colors"
                  >
                    <Icon name="MapPin" size={15} className="mt-1 shrink-0 text-[#5b6258]" />
                    <span>{shopAddress}</span>
                  </a>
                ) : (
                  <p className="flex items-start gap-2 leading-6">
                    <Icon name="MapPin" size={15} className="mt-1 shrink-0 text-[#5b6258]" />
                    <span>{shopAddress}</span>
                  </p>
                )
              ) : null}

              {supportPhone ? (
                <a
                  href={`tel:${supportPhone.replace(/[^+\d]/g, "")}`}
                  className="flex items-center gap-2 hover:text-[#d7d7cb] transition-colors"
                >
                  <Icon name="Phone" size={15} className="text-[#5b6258]" />
                  <span dir="ltr">{supportPhone}</span>
                </a>
              ) : null}

              {supportTelegram ? (
                <a
                  href={
                    supportTelegram.startsWith("http")
                      ? supportTelegram
                      : `https://t.me/${supportTelegram.replace(/^@/, "")}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 hover:text-[#d7d7cb] transition-colors"
                >
                  <Icon name="Send" size={15} className="text-[#5b6258]" />
                  <span dir="ltr">{supportTelegram}</span>
                </a>
              ) : null}

              {socialLinks.length > 0 ? (
                <div className="flex items-center gap-2.5 pt-2">
                  {socialLinks.map((href) => (
                    <a
                      key={href}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#262f25] border border-[#454d42] text-[#d7d7cb]/85 hover:bg-[#363e33] hover:text-[#d7d7cb] transition-colors"
                    >
                      <Icon name="ExternalLink" size={14} />
                    </a>
                  ))}
                </div>
              ) : (
                <p className="text-xs leading-6 text-[#d7d7cb]/65">
                  {isFa
                    ? "برای سفارش اختصاصی و مشاوره، از بخش پشتیبانی پیام دهید."
                    : "For custom orders and consultations, reach out via Support."}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Artisanal Promises Strip */}
        <div className="py-8 border-t border-[#363e33] grid grid-cols-1 sm:grid-cols-3 gap-6 text-start">
          {craftPromises.map((item, idx) => (
            <div key={idx} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="mt-2 h-1.5 w-1.5 rounded-full bg-[#5b6258] shrink-0"
              />
              <div>
                <p className="text-sm font-semibold text-[#d7d7cb]">{item.title}</p>
                <p className="text-xs leading-6 text-[#d7d7cb]/70 mt-0.5">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Subtle Oversized Signature Watermark */}
        <div
          aria-hidden="true"
          className="pt-4 pb-8 flex items-center justify-center select-none pointer-events-none"
          dir="ltr"
        >
          <Image
            src="/images/sara-logo-cream.png"
            alt=""
            width={460}
            height={160}
            unoptimized
            className="w-60 sm:w-80 lg:w-[420px] h-auto object-contain opacity-[0.07]"
          />
        </div>
      </div>

      {/* Elevated Bottom Bar */}
      <div className="bg-[#262f25] border-t border-[#454d42]">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 lg:px-12 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#d7d7cb]/75">
          <span>
            © {currentYear} {companyName}. {t("allRightsReserved")}
          </span>

          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => handleLinkClick("/privacy")}
              className="hover:text-[#d7d7cb] transition-colors"
            >
              {t("privacy")}
            </button>
            <span className="h-3 w-px bg-[#5b6258]" aria-hidden="true" />
            <button
              type="button"
              onClick={() => handleLinkClick("/terms")}
              className="hover:text-[#d7d7cb] transition-colors"
            >
              {t("terms")}
            </button>
          </div>

          <div className="flex items-center gap-4">
            <p className="flex items-center gap-1.5 text-[#d7d7cb]/65">
              <span>{t("poweredBy")}</span>
              <a
                href={branding.urls.pixelstack}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#d7d7cb] hover:underline transition-colors"
              >
                PixelStack
              </a>
            </p>
            <button
              type="button"
              onClick={scrollToTop}
              aria-label={isFa ? "بازگشت به بالا" : "Back to top"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#363e33] border border-[#454d42] text-[#d7d7cb] hover:bg-[#454d42] transition-[background-color,transform] duration-150 ease-out enabled:active:scale-[0.96]"
            >
              <Icon name="ArrowUp" size={14} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
