"use client";

import React, { useState, useEffect } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";

interface Ticket {
  id: string;
  subject: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "medium" | "high";
  createdAt: string;
  lastUpdate: string;
  messages: number;
}

const statusColors = {
  open: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 border-green-200 dark:border-green-900/30",
  in_progress: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 border-blue-200 dark:border-blue-900/30",
  resolved: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 border-purple-200 dark:border-purple-900/30",
  closed: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700",
};

const statusLabels = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
  closed: "Closed",
};

const priorityColors = {
  low: "text-gray-400",
  medium: "text-yellow-500",
  high: "text-red-500",
};

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const UserTickets: React.FC = () => {
  const t = useTranslations("dashboard.tickets");
  const { accessToken } = useAuth();
  const [filter, setFilter] = useState<"all" | "open" | "in_progress" | "resolved" | "closed">("all");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTicket, setNewTicket] = useState({
    subject: '',
    description: '',
    priority: 'medium' as 'low' | 'medium' | 'high',
  });

  const fetchTickets = async () => {
    if (!accessToken) {
      setLoading(false);
      return;
    }

    try {
      const url = filter === 'all' 
        ? `${API_BASE_URL}/api/tickets`
        : `${API_BASE_URL}/api/tickets?status=${filter}`;

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        throw new Error('Failed to fetch tickets');
      }

      const data = await response.json();

      const transformedTickets: Ticket[] = (data.data || []).map((ticket: Record<string, unknown>) => {
        const createdAt = ticket.createdAt || new Date();
        const updatedAt = ticket.updatedAt || ticket.createdAt || new Date();
        
        return {
          id: (ticket.id || ticket.ticketId || '') as string,
          subject: (ticket.subject || ticket.title || 'Support Ticket') as string,
          status: ((ticket.status as string)?.toLowerCase() || 'open') as Ticket['status'],
          priority: ((ticket.priority as string)?.toLowerCase() || 'medium') as Ticket['priority'],
          createdAt: new Date(createdAt as string | Date).toLocaleDateString('en-US'),
          lastUpdate: new Date(updatedAt as string | Date).toLocaleDateString('en-US'),
          messages: (ticket.commentCount || ticket.messages || 0) as number,
        };
      });

      setTickets(transformedTickets);
    } catch (err) {
      console.error('Error fetching tickets:', err);
      setError('Failed to load tickets');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTicket = async () => {
    if (!newTicket.subject.trim() || !newTicket.description.trim()) {
      setError('Please fill in all fields');
      return;
    }

    setCreating(true);
    setError(null);

    try {
      const response = await fetch(`${API_BASE_URL}/api/tickets`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          subject: newTicket.subject,
          description: newTicket.description,
          priority: newTicket.priority,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to create ticket');
      }

      setNewTicket({ subject: '', description: '', priority: 'medium' });
      setShowCreateModal(false);
      await fetchTickets();
    } catch (err) {
      console.error('Error creating ticket:', err);
      setError(err instanceof Error ? err.message : t('failedCreate'));
    } finally {
      setCreating(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [accessToken, filter]);

  const filteredTickets = filter === "all" 
    ? tickets 
    : tickets.filter(t => t.status === filter);

  if (loading) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-6">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/4"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/3"></div>
            </div>
            <div className="h-9 bg-gray-200 dark:bg-gray-700 rounded-xl w-28"></div>
          </div>
          <div className="flex gap-2">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-8 bg-gray-200 dark:bg-gray-700 rounded-xl w-16"></div>
            ))}
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-gray-50 dark:bg-[#2a2a30] rounded-2xl p-4 border border-gray-200 dark:border-white/5">
                <div className="flex flex-col sm:flex-row justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex items-start gap-3 mb-2">
                      <div className="w-9 h-9 bg-gray-200 dark:bg-gray-700 rounded-xl"></div>
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/2"></div>
                        <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-lg w-2/3"></div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-full w-16"></div>
                    <div className="w-4 h-4 bg-gray-200 dark:bg-gray-700 rounded-full"></div>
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

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">
            {t('title')}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
            Your requests and questions
          </p>
        </div>
        
        <button
          onClick={() => setShowCreateModal(!showCreateModal)}
          className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-purple-500/30 hover:shadow-purple-500/40 transition-all duration-200"
        >
          <Icon name={showCreateModal ? "X" : "Plus"} className="w-4 h-4" />
          {showCreateModal ? "Cancel" : "New Ticket"}
        </button>
      </div>

      {showCreateModal && (
        <div className="mb-6 p-6 bg-gray-50 dark:bg-[#2a2a30] rounded-2xl border border-purple-200 dark:border-purple-900/30">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl p-3 mb-4 text-sm text-red-600 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Subject <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={newTicket.subject}
                onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                placeholder={t('subjectPlaceholder')}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Priority
              </label>
              <select
                value={newTicket.priority}
                onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value as 'low' | 'medium' | 'high' })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
              >
                <option value="low">Low Priority</option>
                <option value="medium">Medium Priority</option>
                <option value="high">High Priority</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">
                Description <span className="text-red-500">*</span>
              </label>
              <textarea
                value={newTicket.description}
                onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                placeholder={t('descriptionPlaceholder')}
                rows={5}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow resize-none"
              />
            </div>

            <div className="flex gap-3 mt-2">
              <button
                onClick={handleCreateTicket}
                disabled={creating}
                className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/30"
              >
                {creating ? 'Creating...' : 'Create Ticket'}
              </button>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setError(null);
                }}
                className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-2 mb-6 overflow-x-auto p-2">
        {[
          { id: "all", label: "All" },
          { id: "open", label: "Open" },
          { id: "in_progress", label: "In Progress" },
          { id: "resolved", label: "Resolved" },
          { id: "closed", label: "Closed" },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setFilter(item.id as any)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
              filter === item.id
                ? "bg-purple-600 text-white shadow-md shadow-purple-500/30"
                : "bg-gray-100 dark:bg-[#2a2a30] text-gray-700 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-700"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="space-y-4">
        {filteredTickets.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto bg-gray-100 dark:bg-[#2a2a30] rounded-2xl flex items-center justify-center mb-4">
              <Icon name="Inbox" className="w-8 h-8 text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-gray-500 dark:text-gray-400">No tickets found</p>
          </div>
        ) : (
          filteredTickets.map((ticket, idx) => (
            <div
              key={ticket.id}
              className="bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-2xl p-4 md:p-5 hover:scale-[1.01] transition-all duration-300"
              style={{ animationDelay: `${idx * 50}ms` }}
            >
              <div className="flex flex-col sm:flex-row justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-start gap-3 mb-2">
                    <div className="p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-xl">
                      <Icon name="MessageSquare" className="w-5 h-5 text-purple-600 dark:text-purple-400" />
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
                          {ticket.messages} messages
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                  <span className={`px-3 py-1.5 rounded-full text-xs font-medium border ${statusColors[ticket.status]}`}>
                    {statusLabels[ticket.status]}
                  </span>
                  <Icon 
                    name="AlertCircle" 
                    className={`w-4 h-4 ${priorityColors[ticket.priority]}`}
                  />
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default UserTickets;