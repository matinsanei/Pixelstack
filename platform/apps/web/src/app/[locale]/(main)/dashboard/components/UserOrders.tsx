"use client";

import React, { useEffect, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useRouter } from "next/navigation";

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
}

const statusConfig: Record<string, { label: string; color: string; icon: string }> = {
  pending: {
    label: "Pending",
    color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300",
    icon: "Clock"
  },
  paid: {
    label: "Paid",
    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    icon: "CheckCircle"
  },
  processing: {
    label: "Processing",
    color: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
    icon: "RefreshCw"
  },
  shipped: {
    label: "Shipped",
    color: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300",
    icon: "Truck"
  },
  delivered: {
    label: "Delivered",
    color: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    icon: "CheckCircle"
  },
  cancelled: {
    label: "Cancelled",
    color: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300",
    icon: "XCircle"
  },
};

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const UserOrders: React.FC = () => {
  const { accessToken } = useAuth();
  const router = useRouter();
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
          
          return {
            id: (order.id || 'N/A') as string,
            orderNumber: order.orderNumber || 'N/A',
            date: new Date(createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }),
            total: `${order.currency || 'IRR'} ${totalAmount.toLocaleString()}`,
            status: ((order.paymentStatus || order.status || 'pending') as string).toLowerCase() as Order['status'],
            paymentStatus: order.paymentStatus || 'unpaid',
            items: order.items?.length || 0,
            currency: order.currency || 'IRR',
            subtotal: totalAmount,
          };
        });

        setOrders(transformedOrders);
      } catch (err) {
        console.error('Error fetching orders:', err);
        setError('Failed to load orders');
      } finally {
        setLoading(false);
      }
    };

    fetchOrders();
  }, [accessToken]);

  // 🔥 اسکلتون لودینگ حرفه‌ای و هماهنگ با تم
  if (loading) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-6">
          <div className="space-y-2">
            <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
            <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
          </div>
          
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-gray-50 dark:bg-[#2a2a30] rounded-2xl p-4 border border-gray-200 dark:border-white/5">
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-gray-700"></div>
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
                  </div>
                </div>
                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="space-y-1">
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-12"></div>
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-16"></div>
                  </div>
                  <div className="h-6 w-20 bg-gray-200 dark:bg-gray-700 rounded-xl"></div>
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
            My Orders
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Your recent orders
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
          <p className="text-gray-500 dark:text-gray-400">No orders yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order, idx) => {
            const config = statusConfig[order.status] || statusConfig.pending;
            return (
              <div
                key={order.id}
                onClick={() => router.push(`/en/dashboard/orders/${order.id}`)}
                className="bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-2xl p-4 md:p-5 hover:scale-[1.01] hover:border-purple-300 dark:hover:border-purple-700 cursor-pointer transition-all duration-300 opacity-0 animate-fade-in"
                style={{ animationDelay: `${idx * 100}ms` }}
              >
                <div className="flex flex-col sm:flex-row justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1">
                    <div className="p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
                      <Icon name="ShoppingBag" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                        {order.orderNumber}
                      </h4>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                        <span className="flex items-center gap-1">
                          <Icon name="Calendar" className="w-3 h-3" />
                          {order.date}
                        </span>
                        <span>•</span>
                        <span className="flex items-center gap-1">
                          <Icon name="Package" className="w-3 h-3" />
                          {order.paymentStatus}
                        </span>
                      </div>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between sm:justify-end gap-4">
                    <div className="text-left">
                      <p className="text-xs text-gray-500 dark:text-gray-400">Total</p>
                      <p className="font-bold text-gray-900 dark:text-white">{order.total}</p>
                    </div>
                    <span className={`px-3 py-1.5 rounded-xl text-xs font-medium ${config?.color || ''}`}>
                      {config?.label || order.status}
                    </span>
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