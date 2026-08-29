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
    color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
    icon: "Clock"
  },
  paid: {
    label: "statusPaid",
    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    icon: "CheckCircle"
  },
  processing: {
    label: "statusProcessing",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    icon: "RefreshCw"
  },
  shipped: {
    label: "statusShipped",
    color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
    icon: "Truck"
  },
  delivered: {
    label: "statusDelivered",
    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    icon: "CheckCircle"
  },
  cancelled: {
    label: "statusCancelled",
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    icon: "XCircle"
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

          return {
            id: (order.id || 'N/A') as string,
            orderNumber: order.orderNumber || 'N/A',
            date: new Date(createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
            total: formatMoney(totalAmount, order.currency, 'en-US'),
            status: ((order.paymentStatus || order.status || 'pending') as string).toLowerCase() as Order['status'],
            paymentStatus: order.paymentStatus || 'unpaid',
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
            const config = statusConfig[order.status] || statusConfig.pending;
            return (
              <div
                key={order.id}
                onClick={() => router.push(`/${locale}/dashboard/orders/${order.id}`)}
                className="relative bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-2xl p-3 sm:p-4 md:p-5 hover:scale-[1.01] hover:border-purple-300 dark:hover:border-purple-700 cursor-pointer transition-all duration-300 opacity-0 animate-fade-in"
                style={{ animationDelay: `${idx * 100}ms` }}
              >
                {order.paymentStatus === 'unpaid' && (
                  <span className="absolute top-2 end-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-semibold bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/50">
                    <Icon name="AlertCircle" className="w-2.5 h-2.5" />
                    {t('statusUnpaid')}
                  </span>
                )}
                <div className="flex items-center gap-3 sm:gap-4">
                  {order.firstItemImage ? (
                    <div className="relative w-12 h-12 sm:w-14 sm:h-14 flex-shrink-0 bg-white dark:bg-[#1c1c22] rounded-xl overflow-hidden border border-gray-200 dark:border-white/5">
                      <Image
                        src={order.firstItemImage}
                        alt={order.orderNumber}
                        fill
                        className="object-contain p-1"
                        sizes="56px"
                      />
                    </div>
                  ) : (
                    <div className="p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-xl flex-shrink-0">
                      <Icon name="ShoppingBag" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <h4 className="font-semibold text-gray-900 dark:text-white text-sm sm:text-base truncate">
                        {order.orderNumber}
                      </h4>
                      <span className={`px-2 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-medium flex-shrink-0 ${config?.color || ''}`}>
                        {config ? t(config.label) : order.status}
                      </span>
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
                      <p className="font-bold text-gray-900 dark:text-white text-sm sm:text-base flex-shrink-0 whitespace-nowrap">{order.total}</p>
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