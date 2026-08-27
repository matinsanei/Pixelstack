"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Image from "next/image";
import { useTranslations, useLocale } from "next-intl";
import { useAuth } from "@/core/providers/AuthContext";
import Icon from "@/shared/ui/AppIcon";
import Button from "@/shared/ui/Button";
import { formatMoney } from "@/lib/format-money";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || '';

interface OrderItem {
  id: string;
  productName: string;
  variantName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  sku: string;
  imageUrl?: string;
  metadata?: Record<string, unknown>;
}

interface OrderDetail {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  currency: string;
  subtotal: string;
  taxAmount: string;
  shippingCost: string;
  discountAmount: string;
  totalAmount: string;
  paidAmount: string;
  notes: string;
  trackingNumber: string;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

const STATUS_KEYS = [
  'pending', 'paid', 'processing', 'shipped', 'delivered',
  'cancelled', 'unpaid', 'refunded', 'failed', 'cod_pending',
];

const statusColors: Record<string, string> = {
  pending:    "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
  paid:       "bg-green-100  text-green-700  dark:bg-green-900/30  dark:text-green-300",
  processing: "bg-blue-100   text-blue-700   dark:bg-blue-900/30   dark:text-blue-300",
  shipped:    "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
  delivered:  "bg-green-100  text-green-700  dark:bg-green-900/30  dark:text-green-300",
  cancelled:  "bg-red-100    text-red-700    dark:bg-red-900/30    dark:text-red-300",
};

const paymentStatusColors: Record<string, string> = {
  unpaid:   "bg-red-100    text-red-700    dark:bg-red-900/30    dark:text-red-300",
  paid:     "bg-green-100  text-green-700  dark:bg-green-900/30  dark:text-green-300",
  refunded: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300",
};

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const locale = useLocale();
  const t = useTranslations('dashboard.orderDetail');
  const { accessToken, isLoading: authLoading } = useAuth();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [shippingAddress, setShippingAddress] = useState<any>(null);

  const intlLocale = locale === 'fa' ? 'fa-IR' : 'en-US';

  const formatStatusLabel = (raw: string): string => {
    if (!raw) return raw;
    return STATUS_KEYS.includes(raw) ? t(`status.${raw}`) : raw;
  };

  useEffect(() => {
    if (authLoading || !accessToken) return;

    const fetchOrder = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/api/orders/${params.orderId}`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) throw new Error('Order not found');

        const data = await response.json();
        setOrder(data.data);

        if (data.data?.notes) {
          try { setShippingAddress(JSON.parse(data.data.notes)); } catch {}
        }
      } catch {
        setError(t('loadError'));
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.orderId, accessToken, authLoading]);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-white dark:bg-gray-950 flex items-center justify-center">
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-4 border-purple-200/30 dark:border-purple-500/20 border-t-purple-600 animate-spin" />
        </div>
      </div>
    );
  }

  // ── Error ──────────────────────────────────────────────────────────────────
  if (error || !order) {
    return (
      <div className="min-h-screen bg-white dark:bg-gray-950 flex items-center justify-center">
        <div className="text-center">
          <Icon name="AlertCircle" className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-gray-500 dark:text-gray-400 mb-4">{error || t('notFound')}</p>
          <Button
            onClick={() => router.back()}
            className="bg-purple-600 hover:bg-purple-500 text-white rounded-xl"
          >
            {t('back')}
          </Button>
        </div>
      </div>
    );
  }

  const isRtl = locale === 'fa';
  const shipping = shippingAddress || {};
  const orderStatus  = statusColors[order.status]        || statusColors.pending;
  const payStatus    = paymentStatusColors[order.paymentStatus] || paymentStatusColors.unpaid;

  const timelineSteps = [
    { key: 'pending',    label: t('timeline.pending'),    icon: 'ShoppingBag'  },
    { key: 'paid',       label: t('timeline.paid'),       icon: 'CreditCard'   },
    { key: 'processing', label: t('timeline.processing'), icon: 'Package'      },
    { key: 'shipped',    label: t('timeline.shipped'),    icon: 'Truck'        },
    { key: 'delivered',  label: t('timeline.delivered'),  icon: 'CheckCircle'  },
  ];

  const currentStepIdx = timelineSteps.findIndex(
    (s) => s.key === order.paymentStatus || s.key === order.status,
  );

  const placedOn = new Intl.DateTimeFormat(intlLocale, {
    year: 'numeric', month: 'long', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  }).format(new Date(order.createdAt));

  // ── Shared card class (theme-aware) ───────────────────────────────────────
  const card = "bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/[0.06] rounded-2xl";

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 py-8 px-4">
      <div className="max-w-4xl mx-auto">

        {/* ── Header ────────────────────────────────────────────────────── */}
        <div className="flex items-center gap-3 sm:gap-4 mb-6 sm:mb-8">
          <button
            onClick={() => router.back()}
            className={`p-2 rounded-xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-white/[0.06] hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0 ${isRtl ? '-scale-x-100' : ''}`}
          >
            <Icon name={isRtl ? "ArrowRight" : "ArrowLeft"} className="w-5 h-5 text-gray-500 dark:text-gray-400" />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-2xl font-bold text-gray-900 dark:text-white truncate">
              {order.orderNumber}
            </h1>
            <p className="text-gray-500 dark:text-gray-400 text-xs sm:text-sm truncate">
              {t('placedOn', { date: placedOn })}
            </p>
          </div>
        </div>

        {/* ── Status Bar ────────────────────────────────────────────────── */}
        <div className={`${card} p-4 sm:p-6 mb-4 sm:mb-6`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
              {t('orderStatusTitle')}
            </h2>
            <div className="flex gap-2 sm:gap-3">
              <span className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs sm:text-sm font-medium ${orderStatus}`}>
                {formatStatusLabel(order.status)}
              </span>
              <span className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs sm:text-sm font-medium ${payStatus}`}>
                {formatStatusLabel(order.paymentStatus)}
              </span>
            </div>
          </div>

          {/* Timeline */}
          <div className="flex items-start gap-1 sm:gap-2 mt-4 overflow-x-auto pb-2 -mx-1 px-1">
            {timelineSteps.map((step, idx) => {
              const isActive  = idx <= currentStepIdx;
              const isCurrent = idx === currentStepIdx;
              return (
                <React.Fragment key={step.key}>
                  <div className={`flex flex-col items-center min-w-[60px] sm:min-w-[80px] ${isActive ? 'text-purple-600 dark:text-purple-400' : 'text-gray-400 dark:text-gray-600'}`}>
                    <div className={`
                      w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center mb-1.5 sm:mb-2 transition-all
                      ${isCurrent
                        ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/30'
                        : isActive
                          ? 'bg-purple-100 dark:bg-purple-900/50 text-purple-600 dark:text-purple-400'
                          : 'bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-600'
                      }
                    `}>
                      <Icon name={step.icon} className="w-4 h-4 sm:w-5 sm:h-5" />
                    </div>
                    <span className="text-[10px] sm:text-xs text-center leading-tight">
                      {step.label}
                    </span>
                  </div>
                  {idx < timelineSteps.length - 1 && (
                    <div className={`
                      flex-1 h-0.5 min-w-[12px] sm:min-w-[20px] rounded-full mt-4 sm:mt-5
                      ${idx < currentStepIdx
                        ? 'bg-purple-600 dark:bg-purple-500'
                        : 'bg-gray-200 dark:bg-gray-700'
                      }
                    `} />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {/* ── Main grid ─────────────────────────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">

          {/* Order Items */}
          <div className={`${card} p-4 sm:p-6`}>
            <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center gap-2">
              <Icon name="Package" className="w-4 h-4 sm:w-5 sm:h-5 text-purple-500" />
              {t('items')}
            </h2>
            {order.items && order.items.length > 0 ? (
              <div className="space-y-2 sm:space-y-3">
                {order.items.map((item, idx) => {
                  const itemImage =
                    item.imageUrl ??
                    (typeof item.metadata === 'object' && item.metadata !== null
                      ? (item.metadata as Record<string, unknown>).imageUrl as string | undefined
                      : undefined);
                  return (
                    <div
                      key={item.id || idx}
                      className="flex items-center gap-3 p-2.5 sm:p-3 bg-gray-50 dark:bg-gray-800 rounded-xl"
                    >
                      {itemImage ? (
                        <div className="relative w-10 h-10 sm:w-12 sm:h-12 flex-shrink-0 bg-white dark:bg-gray-700 rounded-lg overflow-hidden">
                          <Image
                            src={itemImage}
                            alt={item.productName || t('productFallback')}
                            fill
                            className="object-contain p-0.5"
                            sizes="48px"
                          />
                        </div>
                      ) : (
                        <div className="w-10 h-10 sm:w-12 sm:h-12 flex-shrink-0 bg-purple-100 dark:bg-purple-900/30 rounded-lg flex items-center justify-center">
                          <Icon name="Package" className="w-5 h-5 text-purple-500 dark:text-purple-400" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="text-gray-900 dark:text-white font-medium text-sm truncate">
                          {item.productName || t('productFallback')}
                        </p>
                        {item.variantName && (
                          <p className="text-gray-500 dark:text-gray-400 text-xs truncate">
                            {item.variantName}
                          </p>
                        )}
                        <p className="text-gray-400 dark:text-gray-500 text-xs">
                          x{new Intl.NumberFormat(intlLocale).format(item.quantity)}
                        </p>
                      </div>
                      <div className={`text-right flex-shrink-0 ${isRtl ? 'text-left' : ''}`}>
                        <p className="text-gray-900 dark:text-white font-medium text-sm">
                          {formatMoney(item.unitPrice, order.currency, intlLocale)}
                        </p>
                        <p className="text-purple-600 dark:text-purple-400 text-xs font-semibold">
                          {formatMoney(item.totalPrice, order.currency, intlLocale)}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="text-gray-500 dark:text-gray-400 text-center py-4">
                {t('noItems')}
              </p>
            )}
          </div>

          {/* Right column */}
          <div className="space-y-4 sm:space-y-6">

            {/* Shipping Address */}
            {shipping.firstName && (
              <div className={`${card} p-4 sm:p-6`}>
                <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center gap-2">
                  <Icon name="MapPin" className="w-4 h-4 sm:w-5 sm:h-5 text-purple-500" />
                  {t('shippingAddress')}
                </h2>
                <div className="space-y-1.5 sm:space-y-2 text-sm">
                  <p className="text-gray-900 dark:text-white font-medium">
                    {shipping.firstName} {shipping.lastName}
                  </p>
                  <p className="text-gray-500 dark:text-gray-400 break-words">
                    {shipping.streetAddress1}
                  </p>
                  <p className="text-gray-500 dark:text-gray-400">
                    {shipping.city}, {shipping.postalCode}
                  </p>
                  <p className="text-gray-500 dark:text-gray-400">{shipping.country}</p>
                  {shipping.phone && (
                    <p className="text-gray-500 dark:text-gray-400 flex items-center gap-2">
                      <Icon name="Phone" className="w-3 h-3" />
                      {shipping.phone}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Order Summary */}
            <div className={`${card} p-4 sm:p-6`}>
              <h2 className="text-base sm:text-lg font-semibold text-gray-900 dark:text-white mb-3 sm:mb-4 flex items-center gap-2">
                <Icon name="Receipt" className="w-4 h-4 sm:w-5 sm:h-5 text-purple-500" />
                {t('summary')}
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between text-gray-500 dark:text-gray-400">
                  <span>{t('subtotal')}</span>
                  <span className="text-gray-900 dark:text-white">
                    {formatMoney(parseFloat(order.subtotal || '0'), order.currency, intlLocale)}
                  </span>
                </div>
                {(() => {
                  const ship = parseFloat(order.shippingCost || '0');
                  const notesObj = (() => { try { return JSON.parse((order as any).notes || '{}'); } catch { return {}; } })();
                  const isPostPaid = !!(notesObj as any).isPostPaid;
                  const voucherCode = (order as any).voucherCode || (notesObj as any).voucherCode || '';
                  return (
                    <>
                      <div className="flex justify-between text-gray-500 dark:text-gray-400">
                        <span>{t('shipping')}</span>
                        <span className="text-gray-900 dark:text-white">
                          {ship === 0 ? (isPostPaid ? 'پس‌کرایه' : 'رایگان') : formatMoney(ship, order.currency, intlLocale) + (isPostPaid ? ' (پس‌کرایه)' : '')}
                        </span>
                      </div>
                      {parseFloat(order.discountAmount || '0') > 0 && (
                        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                          <span>{t('discount')} {voucherCode ? `(${voucherCode})` : ''}</span>
                          <span className="font-medium">-{formatMoney(parseFloat(order.discountAmount), order.currency, intlLocale)}</span>
                        </div>
                      )}
                    </>
                  );
                })()}
                <div className="flex justify-between text-gray-500 dark:text-gray-400">
                  <span>{t('tax')}</span>
                  <span className="text-gray-900 dark:text-white">
                    {formatMoney(parseFloat(order.taxAmount || '0'), order.currency, intlLocale)}
                  </span>
                </div>
                <div className="border-t border-gray-200 dark:border-white/[0.06] pt-3 flex justify-between">
                  <span className="text-gray-900 dark:text-white font-bold text-lg">
                    {t('total')}
                  </span>
                  <span className="text-purple-600 dark:text-purple-400 font-bold text-lg">
                    {formatMoney(parseFloat(order.totalAmount || '0'), order.currency, intlLocale)}
                  </span>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
