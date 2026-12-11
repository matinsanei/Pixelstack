"use client";

import React, { useEffect, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import MainHeader from '@/shared/layout/Mainheader';
import Icon from '@/shared/ui/AppIcon';
import Button from '@/shared/ui/Button';
import { useAuth } from '@/core/providers/AuthContext';
import { formatMoney } from '@/lib/format-money';
import { useTranslations, useLocale } from 'next-intl';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

export default function OrderSuccessPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { accessToken } = useAuth();
  const txId = searchParams.get('txId');
  const guestOrderNumber = searchParams.get('order');
  const [order, setOrder] = useState<any>(null);
  const [orderDetail, setOrderDetail] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const t = useTranslations('checkout');
  const locale = useLocale();
  const intlLocale = locale === 'fa' ? 'fa-IR' : 'en-US';

  useEffect(() => {
    if (!txId || !accessToken) { setLoading(false); return; }

    const fetchOrder = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/payments/status/${txId}`, {
          headers: { 'Authorization': `Bearer ${accessToken}` },
        });
        if (res.ok) {
          const data = await res.json();
          setOrder(data.data);
          // Fetch full order breakdown (subtotal/shipping/discount/tax/total) via orders API
          const orderId = data.data?.orderId;
          if (orderId) {
            try {
              const orderRes = await fetch(`${API_BASE_URL}/api/orders/${orderId}`, {
                headers: { 'Authorization': `Bearer ${accessToken}` },
              });
              if (orderRes.ok) {
                const od = await orderRes.json();
                setOrderDetail(od.data || od);
              }
            } catch {}
          }
        }
      } catch { }
      setLoading(false);
    };
    fetchOrder();
  }, [txId, accessToken]);

  return (
    <div className="min-h-screen bg-white dark:bg-[#101015] flex flex-col transition-colors duration-300">
      <MainHeader />
      <main className="flex-1 flex items-center justify-center px-4 pt-20 pb-12">
        <div className="max-w-lg w-full">
          {/* Animated success icon */}
          <div className="text-center mb-8">
            <div className="relative inline-flex">
              <div className="absolute inset-0 rounded-full bg-green-400/20 dark:bg-green-500/10 animate-ping"></div>
              <div className="relative w-24 h-24 from-green-400 to-green-600 dark:from-green-500 dark:to-green-700 rounded-full flex items-center justify-center shadow-lg shadow-green-500/25 dark:shadow-green-500/10">
                <Icon name="Check" className="w-12 h-12 text-white" strokeWidth={3} />
              </div>
            </div>
          </div>

          {/* Card */}
          <div className="bg-white dark:bg-[#1c1c22] border border-gray-200/80 dark:border-white/5 rounded-3xl p-8 shadow-xl shadow-gray-200/50 dark:shadow-2xl dark:shadow-black/20">
            <h1 className="text-2xl md:text-3xl font-bold text-gray-900 dark:text-white text-center mb-2">
              {t('orderSuccessTitle')}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-center mb-8">
              {t('orderSuccessDesc')}
            </p>

            {/* Order Details Card */}
            {order && (
              <div className="bg-gray-50 dark:bg-[#2a2a30] rounded-2xl p-5 mb-6 border border-gray-100 dark:border-white/5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Icon name="Package" className="w-4 h-4 text-zinc-900 dark:text-white" />
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">{t('orderDetails')}</span>
                  </div>
                  <span className="px-2.5 py-1 bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400 text-xs font-medium rounded-lg">
                    {t('paid')}
                  </span>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">{t('amount')}</span>
                    <span className="font-bold text-gray-900 dark:text-white">
                      {formatMoney(Number(orderDetail?.totalAmount ?? order.amount) || 0, orderDetail?.currency ?? order.currency, intlLocale) || '—'}
                    </span>
                  </div>
                  {orderDetail && (
                    <>
                      <div className="border-t border-gray-200 dark:border-white/5 my-2" />
                      <div className="flex justify-between text-gray-500 dark:text-gray-400">
                        <span>جمع اقلام</span>
                        <span className="text-gray-900 dark:text-white">{formatMoney(parseFloat(orderDetail.subtotal || '0'), orderDetail.currency, intlLocale)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 dark:text-gray-400">
                        <span>هزینه ارسال</span>
                        <span className="text-gray-900 dark:text-white">
                          {(() => {
                            const ship = parseFloat(orderDetail.shippingCost || '0');
                            const notes = (() => { try { return JSON.parse(orderDetail.notes || '{}'); } catch { return {}; } })();
                            const isPostPaid = notes?.isPostPaid;
                            if (ship === 0) return isPostPaid ? 'پس‌کرایه' : 'رایگان';
                            return formatMoney(ship, orderDetail.currency, intlLocale) + (isPostPaid ? ' (پس‌کرایه)' : '');
                          })()}
                        </span>
                      </div>
                      {parseFloat(orderDetail.discountAmount || '0') > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                          <span>تخفیف {orderDetail.voucherCode ? `(${orderDetail.voucherCode})` : ''}</span>
                          <span className="font-medium">-{formatMoney(parseFloat(orderDetail.discountAmount), orderDetail.currency, intlLocale)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-gray-500 dark:text-gray-400">
                        <span>مالیات</span>
                        <span className="text-gray-900 dark:text-white">{formatMoney(parseFloat(orderDetail.taxAmount || '0'), orderDetail.currency, intlLocale)}</span>
                      </div>
                      <div className="flex justify-between font-bold border-t border-gray-200 dark:border-white/5 pt-2">
                        <span className="text-gray-900 dark:text-white">مبلغ کل</span>
                        <span className="text-zinc-900 dark:text-white">{formatMoney(parseFloat(orderDetail.totalAmount || '0'), orderDetail.currency, intlLocale)}</span>
                      </div>
                    </>
                  )}
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">{t('reference')}</span>
                    <span className="font-mono text-gray-900 dark:text-white text-xs">{txId?.slice(0, 16)}...</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">{t('date')}</span>
                    <span className="text-gray-900 dark:text-white">
                      {new Date().toLocaleDateString(intlLocale, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Guest / COD Order Reference Card */}
            {!order && guestOrderNumber && (
              <div className="bg-gray-50 dark:bg-[#2a2a30] rounded-2xl p-5 mb-6 border border-gray-100 dark:border-white/5">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Icon name="Package" className="w-4 h-4 text-zinc-900 dark:text-white" />
                    <span className="text-sm font-semibold text-gray-900 dark:text-white">{t('orderDetails')}</span>
                  </div>
                </div>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">{t('reference')}</span>
                    <span className="font-mono text-gray-900 dark:text-white text-xs">{guestOrderNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-500 dark:text-gray-400">{t('date')}</span>
                    <span className="text-gray-900 dark:text-white">
                      {new Date().toLocaleDateString(intlLocale, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Info banner */}
            <div className="flex items-start gap-3 p-4 bg-zinc-50 dark:bg-white/10 border border-zinc-200/50 dark:border-white/15 rounded-xl mb-8">
              <Icon name="Info" className="w-5 h-5 text-zinc-900 dark:text-white mt-0.5 shrink-0" />
              <p className="text-sm text-zinc-900 dark:text-zinc-300">
                {t('confirmationEmail')}
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Button
                onClick={() => router.push(`/${locale}/dashboard?tab=orders`)}
                fullWidth
                className="bg-zinc-900 hover:bg-zinc-900 text-white rounded-xl shadow-lg shadow-sm dark:shadow-sm transition-all duration-200 hover:scale-[1.02] h-12 font-semibold"
              >
                <Icon name="LayoutDashboard" className="w-4 h-4 mr-2" />
                {t('viewMyOrders')}
              </Button>
              <Button
                onClick={() => router.push(`/${locale}/products`)}
                fullWidth
                variant="outline"
                className="rounded-xl border-gray-200 dark:border-white/10 hover:bg-gray-50 dark:hover:bg-[#2a2a30] transition-all duration-200 h-12 font-semibold"
              >
                <Icon name="ShoppingBag" className="w-4 h-4 mr-2" />
                {t('continueShopping')}
              </Button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
