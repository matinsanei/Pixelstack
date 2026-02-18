import React, { useState } from "react";
import { motion } from "framer-motion";
import Icon from "@/components/AppIcon";
import Button from "@/components/ui/Button";

interface Ticket {
  id: string;
  subject: string;
  status: "open" | "pending" | "closed";
  priority: "low" | "medium" | "high";
  createdAt: string;
  lastUpdate: string;
  messages: number;
}

// Mock data
const mockTickets: Ticket[] = [
  {
    id: "TCK-001",
    subject: "مشکل در پرداخت سفارش",
    status: "open",
    priority: "high",
    createdAt: "1404/11/28",
    lastUpdate: "1404/11/29",
    messages: 3,
  },
  {
    id: "TCK-002",
    subject: "سوال درباره محصول",
    status: "pending",
    priority: "medium",
    createdAt: "1404/11/25",
    lastUpdate: "1404/11/27",
    messages: 5,
  },
  {
    id: "TCK-003",
    subject: "درخواست مرجوعی",
    status: "closed",
    priority: "low",
    createdAt: "1404/11/20",
    lastUpdate: "1404/11/22",
    messages: 8,
  },
];

const statusColors = {
  open: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
  pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
  closed: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300",
};

const statusLabels = {
  open: "باز",
  pending: "در انتظار",
  closed: "بسته شده",
};

const priorityColors = {
  low: "text-gray-500",
  medium: "text-yellow-500",
  high: "text-red-500",
};

const UserTickets: React.FC = () => {
  const [filter, setFilter] = useState<"all" | "open" | "pending" | "closed">("all");

  const filteredTickets = filter === "all" 
    ? mockTickets 
    : mockTickets.filter(t => t.status === filter);

  return (
    <motion.section
      className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h3 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
            تیکت‌های پشتیبانی
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            درخواست‌ها و سوالات شما
          </p>
        </div>
        
        <Button
          size="sm"
          className="bg-gradient-to-r from-primary-600 to-blue-500 text-white shadow-lg hover:shadow-xl"
        >
          <Icon name="Plus" className="w-4 h-4 ml-2" />
          تیکت جدید
        </Button>
      </div>

      {/* Filters */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {[
          { id: "all", label: "همه" },
          { id: "open", label: "باز" },
          { id: "pending", label: "در انتظار" },
          { id: "closed", label: "بسته شده" },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setFilter(item.id as "all" | "open" | "pending" | "closed")}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
              filter === item.id
                ? "bg-gradient-to-r from-primary-600 to-blue-500 text-white shadow-md"
                : "bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Tickets List */}
      <div className="space-y-4">
        {filteredTickets.map((ticket, idx) => (
          <motion.div
            key={ticket.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-2xl p-4 md:p-5 border border-gray-200/60 dark:border-gray-600/60 hover:shadow-lg transition-all duration-300"
          >
            <div className="flex flex-col sm:flex-row justify-between gap-3">
              <div className="flex-1">
                <div className="flex items-start gap-3 mb-2">
                  <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-lg">
                    <Icon name="MessageSquare" className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                  </div>
                  <div className="flex-1">
                    <h4 className="font-semibold text-gray-900 dark:text-white mb-1">
                      {ticket.subject}
                    </h4>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-gray-400">
                      <span className="flex items-center gap-1">
                        <Icon name="Hash" className="w-3 h-3" />
                        {ticket.id}
                      </span>
                      <span>•</span>
                      <span>{ticket.createdAt}</span>
                      <span>•</span>
                      <span className="flex items-center gap-1">
                        <Icon name="MessageCircle" className="w-3 h-3" />
                        {ticket.messages} پیام
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                <span className={`px-3 py-1 rounded-full text-xs font-medium ${statusColors[ticket.status]}`}>
                  {statusLabels[ticket.status]}
                </span>
                <Icon 
                  name="AlertCircle" 
                  className={`w-4 h-4 ${priorityColors[ticket.priority]}`}
                />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {filteredTickets.length === 0 && (
        <div className="text-center py-12">
          <Icon name="Inbox" className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <p className="text-gray-500 dark:text-gray-400">تیکتی یافت نشد</p>
        </div>
      )}
    </motion.section>
  );
};

export default UserTickets;
