import { getTranslations, setRequestLocale } from 'next-intl/server';
import Link from 'next/link';
import {
  SignIn,
  Key,
  GoogleLogo,
  ShoppingCart,
  Package,
  ArrowsLeftRight,
  Receipt,
  MagnifyingGlass,
  Eye,
  ListChecks,
  MapPin,
  CreditCard,
  CheckCircle,
  ChartLine,
  Lightbulb,
  ArrowUpRight,
  Info,
  UserPlus,
} from '@phosphor-icons/react/dist/ssr';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';

export default async function HelpPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations('help');

  const loginMethods = t.raw('loginSection.methods') as Array<{
    name: string;
    badge: string;
    desc: string;
    path: string;
    steps: string[];
    tip: string;
  }>;

  const cartFeatures = t.raw('cartSection.features') as Array<{ name: string; desc: string }>;
  const guideSteps = t.raw('guideSection.steps') as Array<{ n: string; title: string; desc: string }>;
  const tips = t.raw('tips.items') as string[];

  const loginIcons = [SignIn, Key, GoogleLogo];
  const cartIcons = [ShoppingCart, ListChecks, ArrowsLeftRight, Receipt];
  const guideIcons = [MagnifyingGlass, Eye, ShoppingCart, MapPin, CreditCard, ChartLine];

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="shabnam"
    >
      {/* ================= LOGIN ================= */}
      <section className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-widest text-gray-900 dark:text-white flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-purple-600 flex items-center justify-center shrink-0">
              <SignIn className="w-4 h-4 text-white" weight="bold" />
            </span>
            {t('loginSection.title')}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed border-l-2 border-purple-200 dark:border-purple-900/30 pl-6">
            {t('loginSection.desc')}
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {loginMethods.map((m, i) => {
            const Icon = loginIcons[i] ?? SignIn;
            return (
              <div
                key={m.name}
                className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 flex flex-col gap-4 hover:border-purple-300 dark:hover:border-purple-500/30 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-100 dark:border-purple-900/40 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-purple-600 dark:text-purple-400" weight="duotone" />
                  </div>
                  <span className="text-[10px] font-black tracking-widest uppercase px-2 py-1 rounded-full bg-gray-900 dark:bg-white text-white dark:text-black">
                    {m.badge}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-black text-gray-900 dark:text-white">{m.name}</h3>
                  <p className="text-[11px] font-bold text-purple-600 dark:text-purple-400 mt-1" dir="ltr">
                    {m.path}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed mt-2">{m.desc}</p>
                </div>
                <ol className="space-y-1.5">
                  {m.steps.map((s, idx) => (
                    <li key={idx} className="flex gap-2 text-xs text-gray-600 dark:text-gray-400">
                      <span className="shrink-0 w-5 h-5 rounded-full bg-gray-100 dark:bg-white/5 border border-gray-200 dark:border-white/10 flex items-center justify-center text-[11px] font-bold text-gray-700 dark:text-gray-300">
                        {idx + 1}
                      </span>
                      <span className="leading-5">{s}</span>
                    </li>
                  ))}
                </ol>
                <div className="mt-auto flex gap-2 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 rounded-lg p-3">
                  <Info className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[11px] leading-relaxed text-amber-800 dark:text-amber-300">{m.tip}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="bg-purple-50 dark:bg-purple-900/10 border border-purple-200 dark:border-purple-900/30 p-5 flex gap-3">
            <UserPlus className="w-5 h-5 text-purple-600 dark:text-purple-400 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-gray-700 dark:text-gray-300">{t('loginSection.registerNote')}</p>
          </div>
          <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-5 flex gap-3">
            <Info className="w-5 h-5 text-gray-500 dark:text-gray-400 shrink-0 mt-0.5" />
            <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-400">{t('loginSection.sessionNote')}</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link href="/auth" className="inline-flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-xs font-black uppercase tracking-widest rounded-lg transition-colors">
            {t('links.goAuth')} <ArrowUpRight className="w-4 h-4" />
          </Link>
          <Link href="/auth/login" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 text-gray-900 dark:text-white text-xs font-bold rounded-lg transition-colors">
            {t('links.goLogin')}
          </Link>
          <Link href="/auth/register" className="inline-flex items-center gap-2 px-5 py-2.5 bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 text-gray-900 dark:text-white text-xs font-bold rounded-lg transition-colors">
            {t('links.goRegister')}
          </Link>
        </div>
      </section>

      {/* ================= CART ================= */}
      <section className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-widest text-gray-900 dark:text-white flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-emerald-600 flex items-center justify-center shrink-0">
              <ShoppingCart className="w-4 h-4 text-white" weight="bold" />
            </span>
            {t('cartSection.title')}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed border-l-2 border-emerald-200 dark:border-emerald-900/30 pl-6">
            {t('cartSection.desc')}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {cartFeatures.map((f, i) => {
            const Icon = cartIcons[i] ?? Package;
            return (
              <div
                key={f.name}
                className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 flex gap-4 hover:border-emerald-300 dark:hover:border-emerald-500/20 transition-colors"
              >
                <div className="shrink-0 w-10 h-10 rounded-lg bg-emerald-50 dark:bg-emerald-900/15 border border-emerald-100 dark:border-emerald-900/30 flex items-center justify-center">
                  <Icon className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-black text-gray-900 dark:text-white">{f.name}</h3>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">{f.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-4 flex gap-3">
          <CheckCircle className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" weight="duotone" />
          <p className="text-xs leading-relaxed text-gray-600 dark:text-gray-400">{t('cartSection.limits')}</p>
        </div>

        <Link href="/cart" className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black uppercase tracking-widest rounded-lg transition-colors">
          {t('cartSection.cta')} <ShoppingCart className="w-4 h-4" />
        </Link>
      </section>

      {/* ================= GUIDE STEPS ================= */}
      <section className="space-y-6">
        <div className="space-y-2">
          <h2 className="text-xl sm:text-2xl font-black uppercase tracking-widest text-gray-900 dark:text-white flex items-center gap-3">
            <span className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center shrink-0">
              <Lightbulb className="w-4 h-4 text-white" weight="bold" />
            </span>
            {t('guideSection.title')}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400 leading-relaxed border-l-2 border-indigo-200 dark:border-indigo-900/30 pl-6">
            {t('guideSection.desc')}
          </p>
        </div>

        <div className="space-y-4">
          {guideSteps.map((s, idx) => {
            const Icon = guideIcons[idx] ?? Package;
            const isLast = idx === guideSteps.length - 1;
            return (
              <div key={s.n} className="relative flex gap-4">
                {/* timeline line */}
                {!isLast && (
                  <div className="absolute left-[19px] top-[40px] bottom-[-16px] w-px bg-gray-200 dark:bg-white/10 hidden sm:block" />
                )}
                <div className="shrink-0 w-10 h-10 rounded-xl bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 flex items-center justify-center shadow-sm">
                  <Icon className="w-5 h-5 text-indigo-600 dark:text-indigo-400" weight="duotone" />
                </div>
                <div className="flex-1 bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-5">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[11px] font-black tracking-widest px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-500/20">
                      {s.n}
                    </span>
                    <h3 className="text-sm font-black text-gray-900 dark:text-white">{s.title}</h3>
                  </div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed whitespace-pre-line">{s.desc}</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-indigo-50 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/20 rounded-xl p-5 flex gap-3">
          <Info className="w-5 h-5 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
          <p className="text-xs leading-relaxed text-indigo-900 dark:text-indigo-300">{t('guideSection.wholesale')}</p>
        </div>
      </section>

      {/* ================= TIPS ================= */}
      <section className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
        <h2 className="text-sm font-black uppercase tracking-widest text-gray-900 dark:text-white mb-4 flex items-center gap-2">
          <Lightbulb className="w-5 h-5 text-amber-500" weight="duotone" /> {t('tips.title')}
        </h2>
        <ul className="space-y-3">
          {tips.map((tip, i) => (
            <li key={i} className="flex gap-3 text-xs leading-relaxed text-gray-600 dark:text-gray-400">
              <CheckCircle className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0 mt-0.5" weight="fill" />
              <span>{tip}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ================= QUICK LINKS ================= */}
      <section className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {[
          { href: '/products', label: t('links.goProducts') },
          { href: '/cart', label: t('links.goCart') },
          { href: '/support', label: t('links.goSupport') },
          { href: '/faq', label: t('links.goFaq') },
          { href: '/about', label: locale === 'fa' ? 'درباره ما' : 'About' },
          { href: '/dashboard', label: locale === 'fa' ? 'داشبورد' : 'Dashboard' },
        ].map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className="group flex items-center justify-between gap-2 px-4 py-3 bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 hover:border-purple-300 dark:hover:border-purple-500/30 hover:bg-purple-50 dark:hover:bg-purple-500/5 transition-colors"
          >
            <span className="text-xs font-bold text-gray-900 dark:text-white">{l.label}</span>
            <ArrowUpRight className="w-4 h-4 text-gray-400 group-hover:text-purple-600 dark:group-hover:text-purple-400 transition-colors shrink-0" />
          </Link>
        ))}
      </section>
    </EnterprisePageLayout>
  );
}
