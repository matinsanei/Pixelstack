"use client";

import React, { useEffect, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";

interface Transaction {
  id: string;
  type: "credit" | "debit";
  amount: string;
  description: string;
  date: string;
  status: "completed" | "pending" | "failed";
}

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || '');

const CURRENCY_SYMBOLS: Record<string, string> = {
  IRR: "ریال",
  IRT: "تومان",
  USD: "$",
  EUR: "€",
};

// Format wallet amounts with the channel currency (IRR for this store).
// IRR/IRT are zero-decimal currencies — never show a trailing ".00".
const formatAmount = (value: string | number, currency: string): string => {
  const num = typeof value === "number" ? value : parseFloat(value || "0") || 0;
  const symbol = CURRENCY_SYMBOLS[currency] || currency;
  const formatted = num.toLocaleString("en-US", {
    maximumFractionDigits: currency === "IRR" || currency === "IRT" ? 0 : 2,
  });
  return `${formatted} ${symbol}`.trim();
};

const UserWallet: React.FC = () => {
  const t = useTranslations("dashboard.wallet");
  const { accessToken } = useAuth();
  const [balance, setBalance] = useState("0");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchWalletData = async () => {
      if (!accessToken) {
        setLoading(false);
        return;
      }

      try {
        const [walletRes, transactionsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/wallet`, {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
          }),
          fetch(`${API_BASE_URL}/api/wallet/transactions?limit=10`, {
            headers: {
              'Authorization': `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
          }),
        ]);

        if (!walletRes.ok || !transactionsRes.ok) {
          throw new Error('Failed to fetch wallet data');
        }

        const walletData = await walletRes.json();
        const transactionsData = await transactionsRes.json();

        // GET /api/wallet returns { success, data: wallet } where wallet carries
        // { balance, lockedBalance, currency }. currency is the channel currency
        // (IRR for this store) — never hardcode a `$` symbol.
        const wallet = (walletData?.data || walletData) as { balance?: string | number; currency?: string };
        const currency = wallet?.currency || "IRR";
        const walletBalance = typeof wallet?.balance === "number" ? wallet.balance : parseFloat(wallet?.balance || "0") || 0;

        setBalance(formatAmount(walletBalance, currency));

        const transformedTransactions: Transaction[] = (transactionsData.transactions || []).map((txn: Record<string, unknown>) => {
          const amount = typeof txn.amount === 'number' ? txn.amount : parseFloat((txn.amount as string) || '0') || 0;
          const createdAt = txn.createdAt || txn.date || new Date();

          return {
            id: (txn.id || txn.transactionId || '') as string,
            type: ((txn.type as string)?.toLowerCase() || 'debit') as Transaction['type'],
            amount: formatAmount(Math.abs(amount), currency),
            description: (txn.description || txn.note || 'Transaction') as string,
            date: new Date(createdAt as string | Date).toLocaleString('en-US'),
            status: ((txn.status as string)?.toLowerCase() || 'completed') as Transaction['status'],
          };
        });

        setTransactions(transformedTransactions);
      } catch (err) {
        console.error('Error fetching wallet data:', err);
        setError(t('loadError'));
      } finally {
        setLoading(false);
      }
    };

    fetchWalletData();
  }, [accessToken]);

  // 🔥 اسکلتون لودینگ حرفه‌ای
  if (loading) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-6">
          {/* Wallet Balance Card Skeleton */}
          <div className="bg-gradient-to-r from-gray-200 via-gray-300 to-gray-200 dark:from-[#2a2a30] dark:via-[#3a3a40] dark:to-[#2a2a30] rounded-2xl p-6 h-40">
            <div className="space-y-2">
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/4"></div>
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/2"></div>
            </div>
            <div className="flex gap-3 mt-4">
              <div className="flex-1 h-10 bg-gray-200 dark:bg-gray-700 rounded-xl"></div>
              <div className="flex-1 h-10 bg-gray-200 dark:bg-gray-700 rounded-xl"></div>
            </div>
          </div>

          {/* Transactions Skeleton */}
          <div className="space-y-3">
            <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/4"></div>
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-gray-50 dark:bg-[#2a2a30] rounded-xl p-4 border border-gray-200 dark:border-white/5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1">
                    <div className="w-10 h-10 bg-gray-200 dark:bg-gray-700 rounded-lg"></div>
                    <div className="flex-1 space-y-2">
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/2"></div>
                      <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/3"></div>
                    </div>
                  </div>
                  <div className="space-y-1 text-right">
                    <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-lg w-16 ml-auto"></div>
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-lg w-12 ml-auto"></div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6 opacity-0 animate-fade-in transition-colors duration-300">
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl p-4 mb-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Wallet Balance Card */}
      <div className="bg-gradient-to-br from-purple-600 to-purple-500 rounded-2xl p-6 mb-6 text-white shadow-lg shadow-purple-500/30">
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-sm opacity-90 mb-1">{t('balance')}</p>
            <h2 className="text-3xl font-bold">{balance}</h2>
          </div>
          <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
            <Icon name="Wallet" className="w-6 h-6" />
          </div>
        </div>
        <div className="flex gap-3">
          <button className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl py-2.5 px-4 text-sm font-medium transition-all flex items-center justify-center gap-2">
            <Icon name="Plus" className="w-4 h-4" />
            {t('addFunds')}
          </button>
          <button className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl py-2.5 px-4 text-sm font-medium transition-all flex items-center justify-center gap-2">
            <Icon name="ArrowDownToLine" className="w-4 h-4" />
            {t('withdraw')}
          </button>
        </div>
      </div>

      {/* Transactions */}
      <div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
          {t('recentTransactions')}
        </h3>
        
        {transactions.length === 0 ? (
          <div className="text-center py-8">
            <div className="w-16 h-16 mx-auto bg-gray-100 dark:bg-[#2a2a30] rounded-2xl flex items-center justify-center mb-4">
              <Icon name="Wallet" className="w-8 h-8 text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-gray-500 dark:text-gray-400 text-sm">{t('noTransactions')}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.map((txn, idx) => (
              <div
                key={txn.id}
                className="bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-xl p-4 hover:scale-[1.01] transition-all duration-300"
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 flex-1">
                    <div className={`p-2.5 rounded-xl ${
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
                      {txn.status === "completed" ? t('statusCompleted') : 
                       txn.status === "pending" ? t('statusPending') : t('statusFailed')}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default UserWallet;