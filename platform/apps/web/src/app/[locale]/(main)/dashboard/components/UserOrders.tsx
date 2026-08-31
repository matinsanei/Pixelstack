"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import { formatMoney } from "@/lib/format-money";
import { CURRENCY } from "@/config/currency";


interface OrderItem {
  productName?: string;
  quantity?: number;
  imageUrl?: string;
  metadata?: Record<string, unknown>;
}

interface Order {
  id: string;
  orderNumber: string;
  date: string;
  total: string;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  paymentStatus: string;
  items: number;
  currency: string;
  subtotal: number;
  firstItemImage?: string;
}

const statusConfig: Record<string, { label: string; color: string; icon: string }> = {
  pending: {
    label: "statusPending",
    color: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800/40",
    icon: "Clock"
  },
  paid: {
    label: "statusPaid",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800/40",
    icon: "CheckCircle"
  },
  processing: {
    label: "statusProcessing",
    color: "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-900/20 dark:text-blue-300 dark:border-blue-800/40",
    icon: "RefreshCw"
  },
  shipped: {
    label: "statusShipped",
    color: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/20 dark:text-violet-300 dark:border-violet-800/40",
    icon: "Truck"
  },
  delivered: {
    label: "statusDelivered",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800/40",
    icon: "CheckCircle"
  },
  cancelled: {
    label: "statusCancelled",
    color: "bg-red-50 text-red-700 border-red-200 dark:bg-red-900/20 dark:text-red-300 dark:border-red-800/40",
    icon: "XCircle"
  },
};

const paymentConfig: Record<string, { label: string; color: string; icon: string }> = {
  paid: {
    label: "statusPaid",
    color: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-300 dark:border-emerald-800/40",
    icon: "CheckCircle"
  },
  unpaid: {
    label: "statusUnpaid",
    color: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800/40",
    icon: "CreditCard"
  },
};

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || '');

const UserOrders: React.FC = () => {
  const t = useTranslations("dashboard.orders");
  const { accessToken } = useAuth();
  const router = useRouter();
  const locale = useLocale();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchOrders = async () => {
      if (!accessToken) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`${API_BASE_URL}/api/orders`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        });

        if (!response.ok) {
          throw new Error(`Failed to fetch orders: ${response.status}`);
        }

        const data = await response.json();

        const transformedOrders: Order[] = (data.data || []).map((order: Record<string, any>) => {
          const createdAt = order.createdAt || new Date();
          const totalAmount = parseFloat(order.totalAmount) || parseFloat(order.total) || 0;

          const orderItems: OrderItem[] = order.items || [];
          const firstItem = orderItems[0];
          const firstItemImage = firstItem?.imageUrl
            || (typeof firstItem?.metadata === 'object' && firstItem?.metadata !== null
              ? (firstItem.metadata as Record<string, unknown>).imageUrl as string | undefined
              : undefined)
            || undefined;

          // enterprise: keep fulfillment status and payment status separate
          const rawStatus = (order.status || 'pending') as string;
          const rawPayment = (order.paymentStatus || 'unpaid') as string;
          return {
            id: (order.id || 'N/A') as string,
            orderNumber: order.orderNumber || 'N/A',
            date: new Date(createdAt).toLocaleDateString(locale === 'fa' ? 'fa-IR' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
            total: formatMoney(totalAmount, order.currency, locale),
            status: rawStatus.toLowerCase() as Order['status'],
            paymentStatus: rawPayment.toLowerCase(),
            items: order.items?.length || 0,
            currency: order.currency || CURRENCY.sourceCode,
            subtotal: totalAmount,
            firstItemImage,
          };
        });

        setOrders(transformedOrders);
      } catch (err) {
        console.error('Error fetching orders:', err);
        setError(t('loadError'));
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [accessToken]);

  // 🔥 اسکلتون لودینگ حرفه‌ای و هماهنگ با تم
  if (loading) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 sm:p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-4 sm:space-y-6">
          <div className="space-y-2">
            <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
          </div>

          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-50 dark:bg-[#2a2a30] rounded-2xl p-3 sm:p-4 border border-gray-200 dark:border-white/5">
              <div className="flex items-center gap-3 sm:gap-4">
                <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-gray-200 dark:bg-gray-700 flex-shrink-0"></div>
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
                    <div className="h-5 w-16 bg-gray-200 dark:bg-gray-700 rounded-xl flex-shrink-0"></div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16 flex-shrink-0"></div>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6 opacity-0 animate-fade-in transition-colors duration-300">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">
            {t('myOrders')}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            {t('yourRecentOrders')}
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto bg-gray-100 dark:bg-[#2a2a30] rounded-2xl flex items-center justify-center mb-4">
            <Icon name="ShoppingBag" className="w-8 h-8 text-gray-400 dark:text-gray-500" />
          </div>
          <p className="text-gray-500 dark:text-gray-400">{t('noOrdersYet')}</p>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order, idx) => {
            const normalizedStatus = (order.status || 'pending').toLowerCase();
            const normalizedPayment = (order.paymentStatus || 'unpaid').toLowerCase();
            const isAwaitingPayment = normalizedStatus === 'pending' && normalizedPayment === 'unpaid';
            const statusInfo = statusConfig[normalizedStatus] || statusConfig.pending;
            const paymentInfo = paymentConfig[normalizedPayment] || paymentConfig.unpaid;
            return (
              <div
                key={order.id}
                onClick={() => router.push(`/${locale}/dashboard/orders/${order.id}`)}
                className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 rounded-2xl p-4 md:p-5 hover:border-purple-200 dark:hover:border-purple-500/30 hover:shadow-sm cursor-pointer transition-all duration-200 opacity-0 animate-fade-in"
                style={{ animationDelay: `${idx * 80}ms` }}
              >
                <div className="flex items-center gap-3 sm:gap-4">
                  {order.firstItemImage ? (
                    <div className="relative w-12 h-12 sm:w-14 sm:h-14 flex-shrink-0 bg-gray-50 dark:bg-[#2a2a30] rounded-xl overflow-hidden border border-gray-200 dark:border-white/5">
                      <Image
                        src={order.firstItemImage}
                        alt={order.orderNumber}
                        fill
                        className="object-contain p-1"
                        sizes="56px"
                      />
                    </div>
                  ) : (
                    <div className="p-2.5 bg-[#F3F0FF] dark:bg-purple-500/15 border border-purple-100 dark:border-purple-500/20 rounded-xl flex-shrink-0">
                      <Icon name="ShoppingBag" className="w-5 h-5 text-[#7C3AED] dark:text-purple-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    {/* header: order number + badges inline (no absolute overlap) */}
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <h4 className="font-semibold text-gray-900 dark:text-white text-sm sm:text-[15px] truncate">
                        {order.orderNumber}
                      </h4>
                      <div className="flex items-center gap-1.5 flex-shrink-0 flex-wrap justify-end">
                        {isAwaitingPayment ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-300 dark:border-amber-800/40">
                            <Icon name="Clock" className="w-3 h-3" />
                            {t('statusUnpaid')}
                          </span>
                        ) : (
                          <>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${paymentInfo.color}`}>
                              <Icon name={paymentInfo.icon} className="w-3 h-3" />
                              {t(paymentInfo.label)}
                            </span>
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium border ${statusInfo.color}`}>
                              <Icon name={statusInfo.icon} className="w-3 h-3" />
                              {t(statusInfo.label)}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                      <div className="flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400 min-w-0">
                        <span className="flex items-center gap-1 flex-shrink-0">
                          <Icon name="Calendar" className="w-3 h-3" />
                          {order.date}
                        </span>
                        <span className="flex-shrink-0">•</span>
                        <span className="flex items-center gap-1 flex-shrink-0">
                          <Icon name="Package" className="w-3 h-3" />
                          {order.items} {order.items === 1 ? t('item') : t('items')}
                        </span>
                      </div>
                      <p className="font-bold text-gray-900 dark:text-white text-sm sm:text-[15px] flex-shrink-0 whitespace-nowrap">{order.total}</p>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default UserOrders;