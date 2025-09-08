'use client';

import { motion } from 'framer-motion';
import Icon from '@/components/AppIcon';

export function DashboardLayoutClient({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-900 dark:to-gray-800 font-estedad transition-all duration-300">
      {/* Mobile-optimized header */}
      <div className="lg:hidden">
        <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
          <div className="px-4 py-4 flex items-center justify-between">
            <h1 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-primary-500 bg-clip-text text-transparent">
              داشبورد من
            </h1>
            <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors">
              <Icon name="Menu" className="w-6 h-6 text-gray-600 dark:text-gray-300" />
            </button>
          </div>
        </div>
      </div>

      {/* Main content */}
      {children}

      {/* Mobile navigation bar */}
      <div className="fixed bottom-0 left-0 right-0 bg-white dark:bg-gray-800 border-t border-gray-200 dark:border-gray-700 py-2 px-6 lg:hidden">
        <div className="flex justify-around items-center">
          <motion.button
            whileTap={{ scale: 0.95 }}
            className="flex flex-col items-center p-2 text-primary-600 dark:text-primary-400"
          >
            <Icon name="Home" className="w-6 h-6" />
            <span className="text-xs mt-1">خانه</span>
          </motion.button>
          
          <motion.button
            whileTap={{ scale: 0.95 }}
            className="flex flex-col items-center p-2 text-gray-600 dark:text-gray-400"
          >
            <Icon name="ShoppingBag" className="w-6 h-6" />
            <span className="text-xs mt-1">سفارش‌ها</span>
          </motion.button>
          
          <motion.button
            whileTap={{ scale: 0.95 }}
            className="flex flex-col items-center p-2 text-gray-600 dark:text-gray-400"
          >
            <Icon name="Settings" className="w-6 h-6" />
            <span className="text-xs mt-1">تنظیمات</span>
          </motion.button>
          
          <motion.button
            whileTap={{ scale: 0.95 }}
            className="flex flex-col items-center p-2 text-gray-600 dark:text-gray-400"
          >
            <Icon name="User" className="w-6 h-6" />
            <span className="text-xs mt-1">پروفایل</span>
          </motion.button>
        </div>
      </div>
    </div>
  );
}
