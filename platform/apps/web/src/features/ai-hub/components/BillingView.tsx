'use client';

import React from 'react';
import { FiCreditCard, FiActivity, FiCheckCircle, FiPlusCircle } from 'react-icons/fi';
import { toast } from 'sonner';
import { MOCK_API_CONTRIBUTIONS, type AiModel, type UsageLogItem } from '../data/models';
import { AnimatedCounter } from '@/components/ui/animated-counter';
import GitHubActivity from '@/components/ui/github-activity';
import { Faq } from '@/components/ui/faq';

interface BillingViewProps {
  isFa: boolean;
  walletBalanceToman: number;
  onTopUp: (amountToman: number) => void;
  models: AiModel[];
  usageLogs: UsageLogItem[];
}

export default function BillingView({
  isFa,
  walletBalanceToman,
  onTopUp,
  models,
  usageLogs,
}: BillingViewProps) {
  const packages = [
    {
      id: 'starter',
      title: isFa ? 'بسته استارتر' : 'Starter Pack',
      amount: 100000,
      bonus: isFa ? 'مناسب تست و پروژه‌های کوچک' : 'Great for testing & side projects',
    },
    {
      id: 'pro',
      title: isFa ? 'بسته حرفه‌ای' : 'Pro Developer',
      amount: 500000,
      bonus: isFa ? '+ ۵٪ اعتبار هدیه • محبوب' : '+5% bonus credit • Popular',
      popular: true,
    },
    {
      id: 'scale',
      title: isFa ? 'بسته سازمانی' : 'Enterprise Scale',
      amount: 2000000,
      bonus: isFa ? '+ ۱۰٪ اعتبار هدیه • اولویت صف' : '+10% bonus • Priority routing',
    },
  ];

  const handleBuy = (amount: number) => {
    onTopUp(amount);
    toast.success(
      isFa
        ? `موجودی کیف پول به مبلغ ${amount.toLocaleString('fa-IR')} تومان شارژ شد (موکاپ زرین‌پال)`
        : `Wallet topped up by ${amount.toLocaleString('en-US')} IRT (Mock ZarinPal)`,
    );
  };

  return (
    <div className="flex-1 px-4 sm:px-8 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Wallet Balance Banner */}
        <div className="p-6 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
              <FiCreditCard className="w-4 h-4 text-indigo-500" />
              <span>{isFa ? 'موجودی فعلی کیف پول API' : 'Current API Wallet Balance'}</span>
            </div>
            <div className="mt-2 text-3xl font-bold text-zinc-900 dark:text-zinc-50 flex items-baseline gap-2">
              <span dir="ltr" className="inline-block">
                <AnimatedCounter value={walletBalanceToman} />
              </span>
              <span className="text-base font-normal text-zinc-500">
                {isFa ? 'تومان' : 'IRT'}
              </span>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
              {isFa
                ? 'پرداخت آنلاین ریالی با درگاه زرین‌پال • کسر خودکار بر اساس توکن مصرفی واقعی'
                : 'Instant top-up via ZarinPal • Pay-as-you-go token metering'}
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 px-3.5 py-2 rounded-xl font-medium self-start sm:self-center">
            <FiCheckCircle className="w-4 h-4" />
            <span>{isFa ? 'متصل به ماژول Wallet و ZarinPal' : 'Wallet & ZarinPal Ready'}</span>
          </div>
        </div>

        {/* Top-up Packages */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {packages.map((pkg) => (
            <div
              key={pkg.id}
              className={`p-5 rounded-2xl border flex flex-col justify-between gap-4 ${
                pkg.popular
                  ? 'bg-indigo-600/5 dark:bg-indigo-500/10 border-indigo-500/50'
                  : 'bg-white dark:bg-[#141418] border-black/10 dark:border-white/10'
              }`}
            >
              <div>
                <div className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {pkg.title}
                </div>
                <div className="mt-2 text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                  <span dir="ltr" className="inline-block">
                    {pkg.amount.toLocaleString(isFa ? 'fa-IR' : 'en-US')}
                  </span>{' '}
                  <span className="text-xs font-normal text-zinc-500">
                    {isFa ? 'تومان' : 'IRT'}
                  </span>
                </div>
                <div className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
                  {pkg.bonus}
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleBuy(pkg.amount)}
                className="w-full h-10 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition flex items-center justify-center gap-1.5"
              >
                <FiPlusCircle className="w-4 h-4" />
                <span>{isFa ? 'شارژ آنی (تست)' : 'Instant Top-Up (Mock)'}</span>
              </button>
            </div>
          ))}
        </div>

        {/* Recent Usage Logs */}
        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-black/5 dark:border-white/5 flex items-center justify-between">
            <span className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
              <FiActivity className="w-4 h-4 text-indigo-500" />
              <span>{isFa ? 'گزارش مصرف لحظه‌ای API' : 'Recent API Metering Logs'}</span>
            </span>
            <span className="text-[11px] text-zinc-400">
              {isFa ? 'به‌روزرسانی زنده' : 'Live telemetry'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-zinc-50 dark:bg-white/5 text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'زمان' : 'Time'}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'مدل' : 'Model'}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'توکن‌ها' : 'Tokens'}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'تاخیر' : 'Latency'}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'هزینه' : 'Cost'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {usageLogs.map((log) => (
                  <tr key={log.id} className="text-zinc-700 dark:text-zinc-300">
                    <td className="py-3 px-4 font-mono">
                      {isFa ? log.timestamp : log.timestampEn || log.timestamp}
                    </td>
                    <td className="py-3 px-4 font-mono text-indigo-600 dark:text-indigo-400">
                      {log.modelApiId}
                    </td>
                    <td className="py-3 px-4">
                      {log.promptTokens + log.completionTokens}{' '}
                      <span className="text-zinc-400">
                        ({log.promptTokens}↑ / {log.completionTokens}↓)
                      </span>
                    </td>
                    <td className="py-3 px-4">{log.latencyMs}ms</td>
                    <td className="py-3 px-4 font-semibold">
                      <span dir="ltr" className="inline-block">
                        {log.costToman.toLocaleString(isFa ? 'fa-IR' : 'en-US')}
                      </span>{' '}
                      {isFa ? 'ت' : 'IRT'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Transparent Pricing Table */}
        <div className="rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-black/5 dark:border-white/5 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFa ? 'جدول تعرفه مدل‌ها (به ازای ۱ میلیون توکن)' : 'Model Pricing (Per 1M Tokens)'}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-start">
              <thead className="bg-zinc-50 dark:bg-white/5 text-zinc-500 dark:text-zinc-400">
                <tr>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'مدل' : 'Model'}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'ورودی' : 'Input'}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'خروجی' : 'Output'}</th>
                  <th className="py-2.5 px-4 text-start font-medium">{isFa ? 'کانتکست' : 'Context'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5 dark:divide-white/5">
                {models.map((m) => (
                  <tr key={m.id} className="text-zinc-700 dark:text-zinc-300">
                    <td className="py-3 px-4 font-medium text-zinc-900 dark:text-zinc-100">
                      {m.name} <span className="text-zinc-400 font-mono text-[11px]">({m.provider})</span>
                    </td>
                    <td className="py-3 px-4">
                      {m.inputPriceToman > 0 ? (
                        <>
                          <span dir="ltr" className="inline-block">
                            {m.inputPriceToman.toLocaleString(isFa ? 'fa-IR' : 'en-US')}
                          </span>{' '}
                          {isFa ? 'تومان' : 'IRT'}
                        </>
                      ) : (
                        '-'
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <span dir="ltr" className="inline-block">
                        {m.outputPriceToman.toLocaleString(isFa ? 'fa-IR' : 'en-US')}
                      </span>{' '}
                      {isFa ? (m.category === 'image' ? 'ت / تصویر' : 'تومان') : 'IRT'}
                    </td>
                    <td className="py-3 px-4">{m.contextWindow}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {/* API Activity Heatmap & Billing FAQ */}
        <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-4 overflow-x-auto">
          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFa ? 'نمای کلی فراخوانی‌های API' : 'API Call Activity Heatmap'}
          </div>
          <div dir="ltr">
            <GitHubActivity contributions={MOCK_API_CONTRIBUTIONS} accent="#6366F1" />
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white dark:bg-[#141418] border border-black/10 dark:border-white/10 space-y-3">
          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
            {isFa ? 'سوالات متداول صورتحساب و API' : 'Billing & API FAQ'}
          </div>
          <Faq
            items={[
              {
                id: 'faq-1',
                question: isFa
                  ? 'آیا کدهای OpenAI SDK بدون تغییر روی این سرویس کار می‌کنند؟'
                  : 'Do existing OpenAI SDKs work without code changes?',
                answer: isFa
                  ? 'بله، فقط کافی است base_url را به https://api.artemify.cloud/v1 تغییر دهید و کلید اختصاصی خود را قرار دهید.'
                  : 'Yes! Just point base_url to https://api.artemify.cloud/v1 and pass your Artemify API key.',
              },
              {
                id: 'faq-2',
                question: isFa
                  ? 'نحوه محاسبه هزینه توکن‌ها به چه صورت است؟'
                  : 'How is token usage metered?',
                answer: isFa
                  ? 'بر اساس تعداد دقیق توکن‌های ورودی و خروجی هر درخواست به‌صورت لحظه‌ای از کیف پول تومانی شما کسر می‌شود.'
                  : 'Every request is metered by exact prompt and completion tokens and deducted atomically from your wallet.',
              },
            ]}
          />
        </div>
      </div>
    </div>
  );
}
