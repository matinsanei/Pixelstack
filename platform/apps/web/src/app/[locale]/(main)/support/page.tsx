'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  Phone as PhoneIcon,
  TelegramLogo,
  Clock,
  PaperPlaneTilt,
} from '@/generated-icons';
import EnterprisePageLayout from '../_components/EnterprisePageLayout';
import { useShop } from '@/core/providers/ShopContext';

/**
 * Generic storefront support page. Contact cards render only when shop copy
 * provides the underlying value — neutralized (empty) phone, telegram, or
 * hours hide that card instead of rendering a dead link.
 */
export default function SupportPage() {
  const t = useTranslations('support');
  const shop = useShop();
  // Shop contact wins over static copy; static copy wins over nothing.
  const contactPhone = shop.brand.supportPhone || t('warehousePhone');
  const contactTelegram = shop.brand.supportTelegram || t('salesTelegram');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderNo, setOrderNo] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const body = `${message}\n\n— ${name}\n${t('phoneLabel')}: ${phone}\n${t('orderLabel')}: ${orderNo}`;
    const url = typeof window !== 'undefined' ? window.location.href : '';
    window.open(
      `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(body)}`,
      '_blank',
      'noopener,noreferrer'
    );
  };

  const inputClass =
    'w-full px-4 py-2.5 bg-white dark:bg-[#050505] border border-gray-200 dark:border-white/10 rounded-lg text-sm text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:border-zinc-500 dark:focus:border-white/15 focus:ring-2 focus:ring-zinc-400/20 outline-none transition-all';

  return (
    <EnterprisePageLayout
      tag={t('tag')}
      title={t('title')}
      highlight={t('highlight')}
      subtitle={t('subtitle')}
      headingFont="shabnam"
    >
      {/* Contact cards: phone + sales (each hidden when its copy is empty) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {contactPhone ? (
          <a
            href={`tel:${contactPhone}`}
            className="group bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 hover:border-zinc-500 transition-colors"
          >
            <PhoneIcon className="w-6 h-6 text-zinc-900 dark:text-white mb-4" />
            <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-1">{t('warehouseTitle')}</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mb-3">{t('warehouseDesc')}</p>
            <p className="text-sm font-bold text-zinc-900 dark:text-white">
              {t('warehousePhoneLabel')}: <span dir="ltr">{contactPhone}</span>
            </p>
          </a>
        ) : null}

        <div className="bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
          <h3 className="text-sm font-black uppercase text-gray-900 dark:text-white mb-1">{t('salesTitle')}</h3>
          <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">{t('salesDesc')}</p>
          {contactTelegram ? (
            <a
              href={`https://t.me/${contactTelegram}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-zinc-900 hover:bg-zinc-900 text-white text-xs font-bold rounded-lg transition-colors w-full"
            >
              <TelegramLogo className="w-4 h-4" /> {t('telegram')}
            </a>
          ) : null}
        </div>
      </div>

      {/* Working hours (hidden when unset) */}
      {t('hours') ? (
        <div className="bg-gray-100 dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6 flex gap-4 items-start">
          <div className="shrink-0 w-11 h-11 bg-white dark:bg-[#050505] border border-gray-200 dark:border-white/10 rounded-lg flex items-center justify-center">
            <Clock className="w-5 h-5 text-zinc-900 dark:text-white" />
          </div>
          <div className="space-y-1">
            <h3 className="text-sm font-black text-gray-900 dark:text-white">{t('hoursTitle')}</h3>
            <p className="text-sm font-bold text-gray-700 dark:text-gray-300">{t('hours')}</p>
            {t('hoursNote') ? (
              <p className="text-xs text-gray-500 dark:text-gray-400">{t('hoursNote')}</p>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* Complaint form */}
      <div className="space-y-5">
        <div className="space-y-1">
          <h2 className="text-xl font-black uppercase tracking-widest text-gray-900 dark:text-white">{t('complaintTitle')}</h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">{t('complaintDesc')}</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4 bg-white dark:bg-[#0a0a0a] border border-gray-200 dark:border-white/10 p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} placeholder={t('nameLabel')} required />
            <input className={inputClass} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t('phoneLabel')} required />
          </div>
          <input className={inputClass} value={orderNo} onChange={(e) => setOrderNo(e.target.value)} placeholder={t('orderLabel')} />
          <textarea className={`${inputClass} min-h-28 resize-y`} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={t('messageLabel')} required />
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-6 py-3 bg-zinc-900 hover:bg-zinc-900 text-white text-sm font-bold rounded-lg transition-colors"
            >
              {t('submit')} <PaperPlaneTilt className="w-4 h-4" />
            </button>
            <p className="text-[11px] text-gray-400 dark:text-gray-500">{t('formNote')}</p>
          </div>
        </form>
      </div>
    </EnterprisePageLayout>
  );
}
