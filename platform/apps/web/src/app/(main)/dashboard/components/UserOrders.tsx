"use client";

import React, { useEffect, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";

interface Order {
  id: string;
  date: string;
  total: string;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  items: number;
}

const statusConfig = {
  pending: { label: "Pending", color: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300", icon: "Clock" },
  processing: { label: "Processing", color: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300", icon: "RefreshCw" },
  shipped: { label: "Shipped", color: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300", icon: "Truck" },
  delivered: { label: "Delivered", color: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300", icon: "CheckCircle" },
  cancelled: { label: "Cancelled", color: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300", icon: "XCircle" },
};

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const UserOrders: React.FC = () => {
  const { accessToken } = useAuth();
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
        
        // Transform backend data to frontend format
        const transformedOrders: Order[] = (data.orders || []).map((order: Record<string, unknown>) => {
          const createdAt = order.createdAt || order.orderDate || new Date();
          const totalAmount = typeof order.totalAmount === 'number' ? order.totalAmount : (typeof order.total === 'number' ? order.total : 0);
          const itemsArray = Array.isArray(order.items) ? order.items : [];
          
          return {
            id: (order.id || order.orderId || 'N/A') as string,
            date: new Date(createdAt as string | Date).toLocaleDateString('en-US'),
            total: `$${totalAmount.toFixed(2)}`,
            status: ((order.status as string)?.toLowerCase() || 'pending') as Order['status'],
            items: (order.itemCount as number) || itemsArray.length || 0,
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

  if (loading) {
    return (
      <section className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/4"></div>
          <div className="h-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
          <div className="h-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6 opacity-0 animate-fade-in"
    >
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
            My Orders
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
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
          <Icon name="ShoppingBag" className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <p className="text-gray-500 dark:text-gray-400">No orders yet</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order, idx) => {
          const config = statusConfig[order.status];
          return (
            <div
              key={order.id}
              className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-2xl p-4 md:p-5 border border-gray-200/60 dark:border-gray-600/60 hover:shadow-lg transition-all duration-300 opacity-0 animate-fade-in"
              style={{ animationDelay: `${idx * 100}ms` }}
            >
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div className="p-2.5 bg-primary-100 dark:bg-primary-900/30 rounded-xl">
                    <Icon name="ShoppingBag" className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                      Order {order.id}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <Icon name="Calendar" className="w-3 h-3" />
                        {order.date}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Icon name="Package" className="w-3 h-3" />
                        {order.items} items
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="text-left">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Total</p>
                    <p className="font-bold text-gray-900 dark:text-white">
                      {order.total}
                    </p>
                  </div>
                  <span className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 ${config.color}`}>
                    <Icon name={config.icon as "Clock" | "RefreshCw" | "Truck" | "CheckCircle" | "XCircle"} className="w-3.5 h-3.5" />
                    {config.label}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
        </div>
      )}
    </section>
  );
};

export default UserOrders;
