"use client";

import React, { useEffect, useState } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";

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
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const UserWallet: React.FC = () => {
  const { accessToken } = useAuth();
  const [balance, setBalance] = useState("$0.00");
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

        setBalance(`$${(walletData.balance || 0).toFixed(2)}`);

        const transformedTransactions: Transaction[] = (transactionsData.transactions || []).map((txn: Record<string, unknown>) => {
          const amount = typeof txn.amount === 'number' ? txn.amount : 0;
          const createdAt = txn.createdAt || txn.date || new Date();
          
          return {
            id: (txn.id || txn.transactionId || '') as string,
            type: ((txn.type as string)?.toLowerCase() || 'debit') as Transaction['type'],
            amount: `$${Math.abs(amount).toFixed(2)}`,
            description: (txn.description || txn.note || 'Transaction') as string,
            date: new Date(createdAt as string | Date).toLocaleString('en-US'),
            status: ((txn.status as string)?.toLowerCase() || 'completed') as Transaction['status'],
          };
        });

        setTransactions(transformedTransactions);
      } catch (err) {
        console.error('Error fetching wallet data:', err);
        setError('Failed to load wallet data');
      } finally {
        setLoading(false);
      }
    };

    fetchWalletData();
  }, [accessToken]);

  if (loading) {
    return (
      <section className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-4">
          <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded-2xl"></div>
          <div className="h-20 bg-gray-200 dark:bg-gray-700 rounded"></div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6 opacity-0 animate-fade-in-up"
    >
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 mb-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Wallet Balance Card */}
      <div className="bg-gradient-to-br from-primary-600 via-primary-500 to-blue-500 rounded-2xl p-6 mb-6 text-white shadow-lg">
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-sm opacity-90 mb-1">Wallet Balance</p>
            <h2 className="text-3xl font-bold">{balance}</h2>
          </div>
          <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
            <Icon name="Wallet" className="w-6 h-6" />
          </div>
        </div>
        <div className="flex gap-3">
          <button className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl py-2.5 px-4 text-sm font-medium transition-all flex items-center justify-center gap-2">
            <Icon name="Plus" className="w-4 h-4" />
            Add Funds
          </button>
          <button className="flex-1 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-xl py-2.5 px-4 text-sm font-medium transition-all flex items-center justify-center gap-2">
            <Icon name="ArrowDownToLine" className="w-4 h-4" />
            Withdraw
          </button>
        </div>
      </div>

      {/* Transactions */}
      <div>
        <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
          Recent Transactions
        </h3>
        
        {transactions.length === 0 ? (
          <div className="text-center py-8">
            <Icon name="Wallet" className="w-12 h-12 mx-auto text-gray-300 dark:text-gray-600 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 text-sm">No transactions yet</p>
          </div>
        ) : (
          <div className="space-y-3">
            {transactions.map((txn, idx) => (
            <div
              key={txn.id}
              className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-xl p-4 border border-gray-200/60 dark:border-gray-600/60 opacity-0 animate-fade-in"
              style={{ animationDelay: `${idx * 100}ms` }}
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
                    {txn.status === "completed" ? "Completed" : 
                     txn.status === "pending" ? "Pending" : "Failed"}
                  </p>
                </div>
              </div>
            </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default UserWallet;
