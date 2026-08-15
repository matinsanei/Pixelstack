'use client';

import { useTranslations } from 'next-intl';
import Link from 'next/link';
import {
  Plant,
  Coffee,
  Cube,
  Package,
  Storefront,
  HandCoins,
  Truck,
  MapPin,
  Tag,
  ShieldCheck,
  Clock,
  Headset,
  ArrowUpRight,
} from '@phosphor-icons/react';

interface AboutItem {
  name: string;
  desc: string;
}

/**
 * About Ghaem Plastic — a real company page (wholesale/retail plastic
 * products). Client component like the other static pages (cookies, support);
 * still server-rendered by Next, so LCP stays fast. The leftover "platform
 * manifesto" copy was dropped in favor of the actual business.
 */
export default function AboutPage() {
  const t = useTranslations('about');

  const products = t.raw('products') as AboutItem[];
  const shipping = t.raw('shipping') as AboutItem[];
  const why = t.raw('why') as AboutItem[];

  const productIcons = [Plant, Coffee, Cube, Package];
  const shippingIcons = [Storefront, HandCoins, Truck, MapPin];
  const whyIcons = [Tag, ShieldCheck, Clock, Headset];

  return (
    <main className="relative min-h-screen bg-gray-50 dark:bg-[#050505] text-gray-800 dark:text-gray-200 selection:bg-purple-600 selection:text-white overflow-hidden font-headings-vazirmatn">
      {/* Background pattern */}
      <div className="fixed inset-0 z-0 pointer-events-none">
        <div
          className="absolute inset-0 opacity-[0.02] dark:opacity-[0.03]"
          style={{
            backgroundImage: 'radial-gradient(#000 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />
        <div className="absolute top-0 w-full h-[40vh] bg-gradient-to-b from-purple-100/30 to-transparent dark:from-purple-900/5 dark:to-transparent blur-3xl" />
      </div>

      {/* ================= HERO ================= */}
      <section className="relative z-10 pt-32 pb-16 px-4 sm:px-8 lg:px-24">
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-purple-50 dark:bg-white/5 border border-purple-200 dark:border-white/10 backdrop-blur-sm text-xs font-bold tracking-widest uppercase text-purple-600 dark:text-purple-400 mb-4 shadow-[0_0_15px_rgba(124,58,237,0.08)] dark:shadow-[0_0_15px_rgba(124,58,237,0.15)] font-mono">
            {t('tag')}
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-7xl font-black uppercase tracking-tighter leading-[0.9] text-gray-900 dark:text-white">
            {t('title')}{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r rtl:bg-gradient-to-l from-purple-600 to-purple-400 dark:from-purple-400 dark:to-gray-600">
              {t('highlight')}
            </span>
          </h1>

          <p className="text-gray-500 dark:text-gray-500 text-sm sm:text-base max-w-2xl font-bold mt-4">
            {t('subtitle')}
          </p>
        </div>
      </section>

      {/* Divider */}
      <div className="relative z-10 max-w-5xl mx-auto px-4 sm:px-8 lg:px-24">
        <div className="h-px bg-gradient-to-r rtl:bg-gradient-to-l from-purple-200 dark:from-purple-900/50 via-purple-300 dark:via-purple-800/30 to-transparent" />
      </div>

      {/* ================= WHO WE ARE ================= */}
      <section className="relative z-10 py-16 px-4 sm:px-8 lg:px-24">
        <div className="max-w-5xl mx-auto space-y-6">
          <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-widest text-gray-900 dark:text-white">
            {t('whoTitle')}
          </h2>
          <div className="space-y-4 text-sm text-gray-600 dark:text-gray-400 leading-relaxed border-l-2 border-purple-200 dark:border-purple-900/30 pl-6 font-bold">
            <p>{t('whoP1')}</p>
            <p className="text-gray-500 dark:text-gray-500 font-normal">{t('whoP2')}</p>
          </div>
        </div>
      </section>

      {/* ================= PRODUCTS ================= */}
      <section id="products" className="relative z-10 py-16 px-4 sm:px-8 lg:px-24 bg-white dark:bg-[#0a0a0a] border-y border-gray-200 dark:border-white/[0.07]">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="space-y-2 text-center">
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-widest text-gray-900 dark:text-white">
              {t('productsTitle')}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-500 font-bold max-w-xl mx-auto">
              {t('productsSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {products.map((p, i) => {
              const Icon = productIcons[i] ?? Cube;
              return (
                <div
                  key={p.name}
                  className="bg-gray-50 dark:bg-[#050505] border border-gray-200 dark:border-white/10 p-6 hover:border-purple-400 dark:hover:border-purple-500/50 transition-colors group"
                >
                  <Icon className="w-8 h-8 text-purple-600 dark:text-purple-400 mb-4" />
                  <h3 className="text-base font-black text-gray-900 dark:text-white mb-2">{p.name}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{p.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= SHIPPING & DELIVERY ================= */}
      <section id="shipping" className="relative z-10 py-16 px-4 sm:px-8 lg:px-24">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="space-y-2 text-center">
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-widest text-gray-900 dark:text-white">
              {t('shippingTitle')}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-500 font-bold max-w-xl mx-auto">
              {t('shippingSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {shipping.map((s, i) => {
              const Icon = shippingIcons[i] ?? Truck;
              return (
                <div
                  key={s.name}
                  className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 flex gap-4 items-start hover:border-purple-400 dark:hover:border-purple-500/50 transition-colors"
                >
                  <div className="shrink-0 w-11 h-11 bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-900/40 rounded-lg flex items-center justify-center">
                    <Icon className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-black text-gray-900 dark:text-white">{s.name}</h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= WHY US ================= */}
      <section id="why" className="relative z-10 py-16 px-4 sm:px-8 lg:px-24 bg-white dark:bg-[#0a0a0a] border-t border-gray-200 dark:border-white/[0.07]">
        <div className="max-w-6xl mx-auto space-y-10">
          <div className="space-y-2 text-center">
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-widest text-gray-900 dark:text-white">
              {t('whyTitle')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {why.map((w, i) => {
              const Icon = whyIcons[i] ?? Tag;
              return (
                <div key={w.name} className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Icon className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0" />
                    <h3 className="text-sm font-black text-gray-900 dark:text-white">{w.name}</h3>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{w.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= CTA ================= */}
      <section className="relative z-10 bg-purple-600 text-white py-12 px-4 border-t-2 border-purple-700 dark:border-black">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight">{t('ctaTitle')}</h2>
            <p className="text-sm font-bold text-purple-200 mt-1">{t('ctaSubtitle')}</p>
          </div>
          <Link
            href="/support"
            className="bg-[#050505] text-white px-6 py-3 text-xs font-black uppercase tracking-widest hover:bg-white hover:text-black transition-colors flex items-center gap-3 border border-black"
          >
            {t('ctaButton')} <ArrowUpRight className="w-4 h-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
