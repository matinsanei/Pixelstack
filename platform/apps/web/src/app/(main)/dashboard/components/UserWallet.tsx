import React from "react";
import { motion } from "framer-motion";
import Icon from "@/components/AppIcon";

interface Transaction {
  id: string;
  type: "credit" | "debit";
  amount: string;
  description: string;
  date: string;
  status: "completed" | "pending" | "failed";
}

const mockTransactions: Transaction[] = [
  {
    id: "TXN-001",
    type: "debit",
    amount: "۲,۴۵۰,۰۰۰",
    description: "پرداخت سفارش #12345",
    date: "1404/11/29 - 14:30",
    status: "completed",
  },
  {
    id: "TXN-002",
    type: "credit",
    amount: "۵۰۰,۰۰۰",
    description: "بازگشت وجه سفارش #12340",
    date: "1404/11/27 - 10:15",
    status: "completed",
  },
  {
    id: "TXN-003",
    type: "debit",
    amount: "۱,۲۳۰,۰۰۰",
    description: "پرداخت سفارش #12344",
    date: "1404/11/25 - 16:45",
    status: "pending",
  },
];

const UserWallet: React.FC = () => {
  const balance = "۳,۲۵۰,۰۰۰";

  return (
    <motion.section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      {/* Wallet Balance Card */}
      <div className="bg-gradient-to-br from-primary-600 via-primary-500 to-blue-500 rounded-2xl p-6 mb-6 text-white shadow-lg">
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-sm opacity-90 mb-1">موجودی کیف پول</p>
            <h2 className="text-3xl font-bold">
              {balance} <span className="text-base font-normal">تومان</span>
            </h2>
          </div>
          <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
            <Icon name="Wallet" className="w-6 h-6" />
          </div>
        </div>
        <div className="flex gap-3">
          <button className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl py-2.5 px-4 text-sm font-medium transition-all flex items-center justify-center gap-2">
            <Icon name="Plus" className="w-4 h-4" />
            افزایش موجودی
          </button>
          <button className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl py-2.5 px-4 text-sm font-medium transition-all flex items-center justify-center gap-2">
            <Icon name="ArrowDownToLine" className="w-4 h-4" />
            برداشت
          </button>
        </div>
      </div>

      {/* Transactions */}
      <div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
          تراکنش‌های اخیر
        </h3>
        
        <div className="space-y-3">
          {mockTransactions.map((txn, idx) => (
            <motion.div
              key={txn.id}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-xl p-4 border border-gray-200/60 dark:border-gray-600/60"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1">
                  <div className={`p-2 rounded-lg ${
                    txn.type === "credit" 
                      ? "bg-green-100 dark:bg-green-900/30" 
                      : "bg-red-100 dark:bg-red-900/30"
                  }`}>
                    <Icon 
                      name={txn.type === "credit" ? "ArrowDownToLine" : "ArrowUpFromLine"} 
                      className={`w-4 h-4 ${
                        txn.type === "credit" 
                          ? "text-green-600 dark:text-green-400" 
                          : "text-red-600 dark:text-red-400"
                      }`}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-gray-900 dark:text-white text-sm truncate">
                      {txn.description}
                    </p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {txn.date}
                    </p>
                  </div>
                </div>
                
                <div className="text-left">
                  <p className={`font-bold text-sm ${
                    txn.type === "credit" 
                      ? "text-green-600 dark:text-green-400" 
                      : "text-red-600 dark:text-red-400"
                  }`}>
                    {txn.type === "credit" ? "+" : "-"} {txn.amount}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {txn.status === "completed" ? "تکمیل شده" : 
                     txn.status === "pending" ? "در انتظار" : "ناموفق"}
                  </p>
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.section>
  );
};

export default UserWallet;
