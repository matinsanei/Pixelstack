"use client";

import React, { useState, useEffect } from "react";
import Icon from "@/components/AppIcon";
import Button from "@/components/ui/Button";
import { useAuth } from "@/contexts/AuthContext";

interface Ticket {
  id: string;
  subject: string;
  status: "open" | "pending" | "closed";
  priority: "low" | "medium" | "high";
  createdAt: string;
  lastUpdate: string;
  messages: number;
}

const statusColors = {
  open: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
  pending: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300",
  closed: "bg-gray-100 text-gray-700 dark:bg-gray-900 dark:text-gray-300",
};

const statusLabels = {
  open: "Open",
  pending: "Pending",
  closed: "Closed",
};

const priorityColors = {
  low: "text-gray-500",
  medium: "text-yellow-500",
  high: "text-red-500",
};

const API_BASE_URL = typeof window === 'undefined'
  ? (process.env.API_BASE_URL || 'http://custom-api:3000')
  : (process.env.NEXT_PUBLIC_API_URL || 'http://api.pixelstack.cloud');

const UserTickets: React.FC = () => {
  const { accessToken } = useAuth();
  const [filter, setFilter] = useState<"all" | "open" | "pending" | "closed">("all");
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

      const transformedTickets: Ticket[] = (data.tickets || []).map((ticket: Record<string, unknown>) => {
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

      // Reset form and close modal
      setNewTicket({ subject: '', description: '', priority: 'medium' });
      setShowCreateModal(false);
      
      // Refresh tickets list
      await fetchTickets();
    } catch (err) {
      console.error('Error creating ticket:', err);
      setError(err instanceof Error ? err.message : 'Failed to create ticket');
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
      <section className="bg-gradient-to-br from-white via-white to-primary-50/10 dark:from-gray-800 dark:via-gray-800 dark:to-primary-950/20 backdrop-blur-xl rounded-3xl shadow-xl shadow-gray-900/5 dark:shadow-primary-500/5 border border-gray-200/50 dark:border-gray-700/50 p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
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

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h3 className="text-xl font-bold bg-gradient-to-r from-primary-600 to-blue-600 bg-clip-text text-transparent">
            Support Tickets
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Your requests and questions
          </p>
        </div>
        
        <Button
          size="sm"
          onClick={() => setShowCreateModal(true)}
          className="bg-gradient-to-r from-primary-600 to-blue-500 text-white shadow-lg hover:shadow-xl"
        >
          <Icon name="Plus" className="w-4 h-4 ml-2" />
          New Ticket
        </Button>
      </div>

      {/* Create Ticket Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold text-gray-900 dark:text-white">Create New Ticket</h3>
                <button
                  onClick={() => setShowCreateModal(false)}
                  className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                >
                  <Icon name="X" className="w-5 h-5 text-gray-500" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-4">
              {error && (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
                  <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Subject
                </label>
                <input
                  type="text"
                  value={newTicket.subject}
                  onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                  placeholder="Brief description of your issue"
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Priority
                </label>
                <select
                  value={newTicket.priority}
                  onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value as 'low' | 'medium' | 'high' })}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Description
                </label>
                <textarea
                  value={newTicket.description}
                  onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                  placeholder="Provide detailed information about your issue..."
                  rows={6}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent resize-none"
                />
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 dark:border-gray-700 flex gap-3">
              <button
                onClick={() => setShowCreateModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateTicket}
                disabled={creating}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-primary-600 to-blue-500 text-white rounded-lg hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {creating ? 'Creating...' : 'Create Ticket'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {[
          { id: "all", label: "All" },
          { id: "open", label: "Open" },
          { id: "pending", label: "Pending" },
          { id: "closed", label: "Closed" },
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
          <div
            key={ticket.id}
            className="bg-gradient-to-br from-gray-50 to-gray-100/50 dark:from-gray-700/50 dark:to-gray-800/50 rounded-2xl p-4 md:p-5 border border-gray-200/60 dark:border-gray-600/60 hover:shadow-lg transition-all duration-300 opacity-0 animate-fade-in"
            style={{ animationDelay: `${idx * 100}ms` }}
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
                        {ticket.messages} messages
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
          </div>
        ))}
      </div>

      {filteredTickets.length === 0 && (
        <div className="text-center py-12">
          <Icon name="Inbox" className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600 mb-4" />
          <p className="text-gray-500 dark:text-gray-400">No tickets found</p>
        </div>
      )}
    </section>
  );
};

export default UserTickets;
