"use client";

import React, { useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Icon from "@/components/AppIcon"; 
import Button from "@/components/ui/Button"; 

const Footer: React.FC = () => {
  const router = useRouter();

  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const footerSections = useMemo(
    () => [
      {
        title: "خدمات مشتریان",
        links: [
          { name: "راهنمای خرید", path: "/help/buying-guide" },
          { name: "شیوه‌های پرداخت", path: "/help/payment-methods" },
          { name: "حمل و نقل", path: "/help/shipping" },
          { name: "مرجوعی کالا", path: "/help/returns" },
          { name: "گارانتی محصولات", path: "/help/warranty" },
        ],
      },
      {
        title: "درباره IgniteStackیک",
        links: [
          { name: "درباره ما", path: "/about-us" },
          { name: "تماس با ما", path: "/contact" },
          { name: "فرصت‌های شغلی", path: "/careers" },
          { name: "اخبار و مقالات", path: "/blog" },
          { name: "سوالات متداول", path: "/faq" },
        ],
      },
    ],
    []
  );

  const socialLinks = useMemo(
    () => [
      { name: "Instagram", icon: "Instagram", url: "https://instagram.com/ghaemplastic" },
      { name: "Telegram", icon: "Send", url: "https://t.me/ghaemplastic" },
      { name: "WhatsApp", icon: "MessageCircle", url: "https://wa.me/989123456789" },
      { name: "LinkedIn", icon: "Linkedin", url: "https://linkedin.com/company/ghaemplastic" },
    ],
    []
  );

  const contactInfo = useMemo(
    () => ({
      phone: "0312285053-38",
      email: "info@ghaemplastic.com",
      address: "استان اصفهان، شهرستان اصفهان، بخش مركزي، شهر اصفهان، احمد آباد، كوچه شهيد محسن موذني [38]، خيابان ولي عصر، پلاك 469-، طبقه همكف",
      workingHours: "شنبه تا پنج‌شنبه: 8:00 تا 20:00",
    }),
    []
  );

  const certificates = useMemo(
    () => [
      { name: "ISO 9001", icon: "Award" },
      { name: "استاندارد ملی", icon: "Shield" },
      { name: "تایید کیفیت", icon: "CheckCircle" },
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
    <footer className="bg-slate-800 text-white pb-18 lg:pb-0" role="contentinfo" aria-label="فوتر سایت IgniteStackیک">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 sm:gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-xl flex items-center justify-center">
                <Icon name="Package" size={28} color="white" strokeWidth={2.5} aria-hidden="true" />
              </div>
              <div className="flex flex-col">
                <span className="text-2xl font-bold text-white leading-tight">IgniteStack</span>
                <span className="text-sm text-slate-300 leading-tight">پلاستیک شاپ</span>
              </div>
            </div>

            <p className="text-slate-300 leading-relaxed text-sm sm:text-base">
              IgniteStackیک با بیش از ۱۰ سال تجربه در زمینه تولید و فروش محصولات پلاستیکی، ارائه‌دهنده بهترین کیفیت و قیمت در
              بازار ایران است. ما متعهد به حفظ محیط زیست و تولید محصولات قابل بازیافت هستیم.
            </p>

            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Icon name="Phone" size={18} className="text-indigo-400" aria-hidden="true" />
                <a href={`tel:${contactInfo.phone}`} className="text-slate-300 hover:text-indigo-400 transition-colors">
                  {contactInfo.phone}
                </a>
              </div>
              <div className="flex items-center gap-3">
                <Icon name="Mail" size={18} className="text-indigo-400" aria-hidden="true" />
                <a href={`mailto:${contactInfo.email}`} className="text-slate-300 hover:text-indigo-400 transition-colors">
                  {contactInfo.email}
                </a>
              </div>
              <div className="flex items-start gap-3">
                <Icon name="MapPin" size={18} className="text-indigo-400 mt-0.5" aria-hidden="true" />
                <span className="text-slate-300">{contactInfo.address}</span>
              </div>
              <div className="flex items-center gap-3">
                <Icon name="Clock" size={18} className="text-indigo-400" aria-hidden="true" />
                <span className="text-slate-300">{contactInfo.workingHours}</span>
              </div>
            </div>

            <div className="flex items-center gap-4">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 bg-slate-700 hover:bg-indigo-600 rounded-lg flex items-center justify-center transition-colors duration-200"
                  aria-label={`ما را در ${social.name} دنبال کنید`}
                >
                  <Icon name={social.icon} size={18} aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {footerSections.map((section, index) => (
            <div key={index} className="space-y-4">
              <h3 className="text-lg font-semibold text-white mb-4">{section.title}</h3>
              <ul className="space-y-3">
                {section.links.map((link, linkIndex) => (
                  <li key={linkIndex}>
                    <button
                      onClick={() => handleLinkClick(link.path)}
                      className="text-slate-300 hover:text-indigo-400 transition-colors duration-200 text-sm"
                    >
                      {link.name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}

          <div className="hidden lg:flex justify-center lg:justify-end" dir="rtl">
            <picture>
              <source srcSet="/right-hand-low.webp" media="(max-width: 1023px)" width={80} height={80} />
              <source srcSet="/right-hand.webp" media="(min-width: 1024px)" width={160} height={160} />
              <Image
                src="/right-hand.webp"
                alt="آیکون دست راست IgniteStackیک"
                width={160}
                height={160}
                className="object-contain"
                loading="lazy"
              />
            </picture>
          </div>
        </div>

        <div className="mt-12 pt-8 border-t border-slate-700">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">
            <div>
              <h4 className="text-lg font-semibold text-white mb-4">گواهینامه‌ها و مجوزها</h4>
              <div className="flex flex-wrap gap-6">
                {certificates.map((cert, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <Icon name={cert.icon} size={20} className="text-indigo-400" aria-hidden="true" />
                    <span className="text-sm text-slate-300">{cert.name}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-center lg:text-right w-full lg:w-auto">
              <h4 className="text-lg font-semibold text-white mb-4">عضویت در خبرنامه</h4>
              <div className="flex flex-col sm:flex-row gap-2 max-w-md mx-auto lg:mx-0">
                <input
                  type="email"
                  placeholder="ایمیل شما"
                  className="px-4 py-2 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 outline-none transition-all duration-200 w-full"
                  aria-label="ایمیل برای عضویت در خبرنامه"
                />
                <Button
                  variant="primary"
                  size="sm"
                  iconName="Send"
                  iconPosition="left"
                  className="w-full sm:w-auto"
                >
                  عضویت
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-slate-700 bg-slate-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-4">
            <div className="flex flex-col lg:flex-row items-center gap-4 text-sm text-slate-400">
              <span>© {currentYear} IgniteStackیک. تمامی حقوق محفوظ است.</span>
              <div className="flex items-center gap-4">
                <button
                  className="hover:text-indigo-400 transition-colors duration-200"
                  onClick={() => handleLinkClick("/privacy")}
                >
                  حریم خصوصی
                </button>
                <span>|</span>
                <button
                  className="hover:text-indigo-400 transition-colors duration-200"
                  onClick={() => handleLinkClick("/terms")}
                >
                  شرایط استفاده
                </button>
                <span>|</span>
                <button
                  className="hover:text-indigo-400 transition-colors duration-200"
                  onClick={() => handleLinkClick("/rules")}
                >
                  قوانین سایت
                </button>
              </div>
            </div>

            <div dir="ltr" className="flex items-center justify-center py-4 text-center" style={{ backgroundColor: "rgb(15 23 42)" }}>
              <span className="text-sm font-light tracking-tight text-gray-300">
                Handcrafted with precision by
              </span>
              <Icon name="Heart" size={20} className="text-red-500 mx-2 animate-pulse" aria-hidden="true" />
              <span className="text-xl md:text-2xl font-mono font-bold text-blue-400 ml-2">
                Matin Sanei
              </span>
              <span className="text-sm font-light tracking-tight text-gray-300 ml-2">
                for Ghaem Plast.
              </span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;