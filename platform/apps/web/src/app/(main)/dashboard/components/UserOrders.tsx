import React from "react";
import { motion } from "framer-motion";
import Icon from "@/components/AppIcon";

interface Order {
  id: string;
  date: string;
  total: string;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  items: number;
}

const mockOrders: Order[] = [
  {
    id: "ORD-12345",
    date: "1404/11/29",
    total: "۲,۴۵۰,۰۰۰",
    status: "delivered",
    items: 3,
  },
  {
    id: "ORD-12344",
    date: "1404/11/25",
    total: "۱,۲۳۰,۰۰۰",
    status: "shipped",
    items: 2,
  },
  {
    id: "ORD-12343",
    date: "1404/11/20",
    total: "۸۹۰,۰۰۰",
    status: "processing",
    items: 1,
  },
];

const statusConfig = {
  pending: { label: "در انتظار", color: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300", icon: "Clock" },
  processing: { label: "در حال پردازش", color: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300", icon: "RefreshCw" },
  shipped: { label: "ارسال شده", color: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300", icon: "Truck" },
  delivered: { label: "تحویل داده شده", color: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300", icon: "CheckCircle" },
  cancelled: { label: "لغو شده", color: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300", icon: "XCircle" },
};

const UserOrders: React.FC = () => {
  return (
    <motion.section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex justify-between items-center mb-6">
        <div>
          <h3 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
            سفارشات من
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            لیست سفارشات اخیر شما
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {mockOrders.map((order, idx) => {
          const config = statusConfig[order.status];
          return (
            <motion.div
              key={order.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-2xl p-4 md:p-5 border border-gray-200/60 dark:border-gray-600/60 hover:shadow-lg transition-all duration-300"
            >
              <div className="flex flex-col sm:flex-row justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div className="p-2.5 bg-primary-100 dark:bg-primary-900/30 rounded-xl">
                    <Icon name="ShoppingBag" className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                      سفارش {order.id}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <Icon name="Calendar" className="w-3 h-3" />
                        {order.date}
                      </span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Icon name="Package" className="w-3 h-3" />
                        {order.items} محصول
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center justify-between sm:justify-end gap-4">
                  <div className="text-left">
                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">مبلغ کل</p>
                    <p className="font-bold text-gray-900 dark:text-white">
                      {order.total} <span className="text-xs font-normal">تومان</span>
                    </p>
                  </div>
                  <span className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1 ${config.color}`}>
                    <Icon name={config.icon as "Clock" | "RefreshCw" | "Truck" | "CheckCircle" | "XCircle"} className="w-3.5 h-3.5" />
                    {config.label}
                  </span>
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </motion.section>
  );
};

export default UserOrders;
