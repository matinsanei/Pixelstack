"use client";

import React, { useState, useEffect, useRef } from "react";
import Icon from "@/shared/ui/AppIcon";
import { useAuth } from "@/core/providers/AuthContext";
import { useTranslations } from "next-intl";

interface Ticket {
  id: string;
  subject: string;
  description?: string;
  status: "open" | "in_progress" | "resolved" | "closed";
  priority: "low" | "medium" | "high";
  createdAt: string;
  lastUpdate: string;
  messages: number;
  category?: string;
  _createdAtRaw?: number;
}

interface Comment {
  id: string;
  ticketId: string;
  authorId: string;
  authorName?: string;
  content: string;
  isInternal: boolean;
  createdAt: string;
}

const statusColors: Record<string, string> = {
  open: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-emerald-200 dark:border-emerald-800",
  in_progress: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400 border-blue-200 dark:border-blue-800",
  resolved: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400 border-purple-200 dark:border-purple-800",
  closed: "bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400 border-gray-200 dark:border-gray-700",
};

const priorityColors: Record<string, string> = {
  low: "text-gray-400 dark:text-gray-500",
  medium: "text-amber-500",
  high: "text-red-500",
};

const API_BASE_URL = typeof window === "undefined"
  ? (process.env.API_BASE_URL || "http://custom-api:3000")
  : (process.env.NEXT_PUBLIC_API_URL || "http://api.pixelstack.cloud");

const statusLabel = (t: (key: string) => string, status: string) => {
  switch (status) {
    case "open": return t("statusOpen");
    case "in_progress": return t("statusInProgress");
    case "resolved": return t("statusResolved");
    case "closed": return t("statusClosed");
    default: return status;
  }
};

const priorityLabel = (t: (key: string) => string, priority: string) => {
  switch (priority) {
    case "low": return t("priorityLow");
    case "medium": return t("priorityMedium");
    case "high": return t("priorityHigh");
    default: return priority;
  }
};

const UserTickets: React.FC = () => {
  const t = useTranslations("dashboard.tickets");
  const { accessToken, user } = useAuth() as { accessToken: string; user: any };
  const [filter, setFilter] = useState<"all" | "open" | "in_progress" | "resolved" | "closed">("all");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newTicket, setNewTicket] = useState({ subject: "", description: "", priority: "medium" as "low" | "medium" | "high" });

  // Detail view state
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [sendingComment, setSendingComment] = useState(false);
  const commentsEndRef = useRef<HTMLDivElement>(null);

  const authHeaders = {
    Authorization: `Bearer ${accessToken}`,
    "Content-Type": "application/json",
  };

  const fetchTickets = async () => {
    if (!accessToken) { setLoading(false); return; }
    try {
      const url = filter === "all" ? `${API_BASE_URL}/api/tickets` : `${API_BASE_URL}/api/tickets?status=${filter}`;
      const response = await fetch(url, { headers: authHeaders });
      if (!response.ok) throw new Error("Failed to fetch tickets");
      const data = await response.json();
      const transformed: Ticket[] = (data.data || []).map((ticket: Record<string, any>) => ({
        id: (ticket.id || ticket.ticketId || "") as string,
        subject: (ticket.subject || ticket.title || "Support Ticket") as string,
        description: (ticket.description || "") as string,
        status: ((ticket.status as string)?.toLowerCase() || "open") as Ticket["status"],
        priority: ((ticket.priority as string)?.toLowerCase() || "medium") as Ticket["priority"],
        createdAt: new Date(ticket.createdAt || Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
        lastUpdate: new Date(ticket.updatedAt || ticket.createdAt || Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
        messages: (ticket.commentCount || ticket.messages || 0) as number,
        category: (ticket.category || "") as string,
        _createdAtRaw: new Date(ticket.createdAt || Date.now()).getTime(),
      }));
      transformed.sort((a, b) => (b._createdAtRaw ?? 0) - (a._createdAtRaw ?? 0));
      setTickets(transformed);
    } catch (err) {
      console.error("Error fetching tickets:", err);
        setError(t('loadError'));
    } finally {
      setLoading(false);
    }
  };

  const fetchTicketDetail = async (ticketId: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/tickets/${ticketId}`, { headers: authHeaders });
      if (!response.ok) throw new Error("Failed to fetch ticket");
      const data = await response.json();
      const t = data.data;
      setSelectedTicket({
        id: t.id,
        subject: t.subject || t.title || "",
        description: t.description || "",
        status: (t.status?.toLowerCase() || "open") as Ticket["status"],
        priority: (t.priority?.toLowerCase() || "medium") as Ticket["priority"],
        createdAt: new Date(t.createdAt || Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
        lastUpdate: new Date(t.updatedAt || t.createdAt || Date.now()).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" }),
        messages: t.commentCount || 0,
        category: t.category || "",
      });
    } catch (err) {
      console.error("Error fetching ticket detail:", err);
    }
  };

  const fetchComments = async (ticketId: string) => {
    setCommentsLoading(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/tickets/${ticketId}/comments`, { headers: authHeaders });
      if (!response.ok) throw new Error("Failed to fetch comments");
      const data = await response.json();
      setComments(
        (data.data || []).map((c: Record<string, any>) => ({
          id: c.id,
          ticketId: c.ticketId,
          authorId: c.authorId,
          authorName: c.authorName?.trim() || (c.authorId === user?._id ? t('you') : t('support')),
          content: c.content,
          isInternal: c.isInternal || false,
          createdAt: new Date(c.createdAt || Date.now()).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }),
        }))
      );
    } catch (err) {
      console.error("Error fetching comments:", err);
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleAddComment = async () => {
    if (!newComment.trim() || !selectedTicket) return;
    setSendingComment(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/tickets/${selectedTicket.id}/comments`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ content: newComment.trim() }),
      });
      if (!response.ok) throw new Error("Failed to send comment");
      setNewComment("");
      await fetchComments(selectedTicket.id);
      setTimeout(() => commentsEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (err) {
      console.error("Error adding comment:", err);
      setError(t('sendError'));
    } finally {
      setSendingComment(false);
    }
  };

  const handleCreateTicket = async () => {
    if (!newTicket.subject.trim() || !newTicket.description.trim()) {
      setError(t('fillFields'));
      return;
    }
    setCreating(true);
    setError(null);
    try {
      const response = await fetch(`${API_BASE_URL}/api/tickets`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({ subject: newTicket.subject, description: newTicket.description, priority: newTicket.priority }),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || "Failed to create ticket");
      }
      setNewTicket({ subject: "", description: "", priority: "medium" });
      setShowCreateModal(false);
      await fetchTickets();
    } catch (err) {
      console.error("Error creating ticket:", err);
      setError(err instanceof Error ? err.message : t('failedCreate'));
    } finally {
      setCreating(false);
    }
  };

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicket(ticket);
    fetchTicketDetail(ticket.id);
    fetchComments(ticket.id);
  };

  const handleBack = () => {
    setSelectedTicket(null);
    setComments([]);
    setNewComment("");
  };

  useEffect(() => {
    fetchTickets();
  }, [accessToken, filter]);

  // ─── Loading Skeleton ────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 sm:p-6 md:p-8 mb-6">
        <div className="animate-pulse space-y-4 sm:space-y-6">
          <div className="flex justify-between items-center">
            <div className="space-y-2">
              <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/4" />
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/3" />
            </div>
            <div className="h-9 bg-gray-200 dark:bg-gray-700 rounded-xl w-28" />
          </div>
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bg-gray-50 dark:bg-[#2a2a30] rounded-2xl p-3 sm:p-4 border border-gray-200 dark:border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-gray-200 dark:bg-gray-700 rounded-xl flex-shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded-lg w-1/2" />
                      <div className="h-5 w-16 bg-gray-200 dark:bg-gray-700 rounded-full flex-shrink-0" />
                    </div>
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded-lg w-2/3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // ─── Ticket Detail View ──────────────────────────────────────────────────
  if (selectedTicket) {
    return (
      <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl mb-6 overflow-hidden">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-200 dark:border-white/5 flex items-center gap-2 sm:gap-3">
          <button
            onClick={handleBack}
            className="p-1.5 sm:p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors flex-shrink-0"
          >
            <Icon name="ArrowLeft" className="w-5 h-5 text-gray-600 dark:text-gray-400" />
          </button>
          <div className="flex-1 min-w-0">
            <h3 className="text-base sm:text-lg font-bold text-gray-900 dark:text-white truncate">{selectedTicket.subject}</h3>
            <div className="flex items-center gap-1.5 sm:gap-2 mt-1 flex-wrap">
              <span className={`px-2 sm:px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-medium border ${statusColors[selectedTicket.status]}`}>
                {statusLabel(t, selectedTicket.status)}
              </span>
              <span className={`flex items-center gap-1 text-[10px] sm:text-xs ${priorityColors[selectedTicket.priority]}`}>
                <Icon name="AlertCircle" className="w-3 h-3" />
                {priorityLabel(t, selectedTicket.priority)}
              </span>
              <span className="text-[10px] sm:text-xs text-gray-400 dark:text-gray-500">•</span>
              <span className="text-[10px] sm:text-xs text-gray-400 dark:text-gray-500">{selectedTicket.createdAt}</span>
            </div>
          </div>
        </div>

        {/* Description */}
        {selectedTicket.description && (
          <div className="px-4 sm:px-6 py-3 sm:py-4 border-b border-gray-100 dark:border-white/5">
            <p className="text-xs sm:text-sm text-gray-700 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">{selectedTicket.description}</p>
          </div>
        )}

        {/* Comments */}
        <div className="px-4 sm:px-6 py-3 sm:py-4">
          <h4 className="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-400 mb-3 sm:mb-4 uppercase tracking-wider">{t('messages')}</h4>

          {commentsLoading ? (
            <div className="space-y-4">
              {[1, 2].map((i) => (
                <div key={i} className="animate-pulse flex gap-3">
                  <div className="w-8 h-8 bg-gray-200 dark:bg-gray-700 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 bg-gray-200 dark:bg-gray-700 rounded w-1/4" />
                    <div className="h-10 bg-gray-200 dark:bg-gray-700 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-8">
              <div className="w-12 h-12 mx-auto bg-gray-100 dark:bg-[#2a2a30] rounded-2xl flex items-center justify-center mb-3">
                <Icon name="MessageCircle" className="w-6 h-6 text-gray-400 dark:text-gray-500" />
              </div>
              <p className="text-sm text-gray-400 dark:text-gray-500">{t('noMessages')}</p>
            </div>
          ) : (
            <div className="space-y-4 max-h-96 overflow-y-auto pr-1 mb-4">
              {comments.map((comment) => {
                const isMine = comment.authorId === user?.id;
                return (
                  <div key={comment.id} className={`flex gap-3 ${isMine ? "flex-row-reverse" : ""}`}>
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 text-xs font-bold ${
                      isMine ? "bg-purple-600 text-white" : "bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                    }`}>
                      {comment.authorName?.charAt(0)?.toUpperCase() || "?"}
                    </div>
                    <div className={`max-w-[75%] ${isMine ? "items-end" : "items-start"}`}>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`text-xs font-medium ${isMine ? "text-purple-600 dark:text-purple-400" : "text-gray-600 dark:text-gray-400"}`}>
                          {comment.authorName}
                        </span>
                        <span className="text-xs text-gray-400 dark:text-gray-500">{comment.createdAt}</span>
                      </div>
                      <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                        isMine
                          ? "bg-purple-600 text-white rounded-tr-sm"
                          : "bg-gray-100 dark:bg-[#2a2a30] text-gray-800 dark:text-gray-200 rounded-tl-sm"
                      }`}>
                        {comment.content}
                      </div>
                    </div>
                  </div>
                );
              })}
              <div ref={commentsEndRef} />
            </div>
          )}
        </div>

        {/* Comment Input */}
        <div className="px-4 sm:px-6 py-3 sm:py-4 border-t border-gray-200 dark:border-white/5">
          <div className="flex gap-2 sm:gap-3">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleAddComment()}
              placeholder={t("typeMessage")}
              disabled={sendingComment}
              className="flex-1 px-3 sm:px-4 py-2 sm:py-2.5 bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/10 rounded-xl text-sm text-gray-900 dark:text-white placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow disabled:opacity-50"
            />
            <button
              onClick={handleAddComment}
              disabled={sendingComment || !newComment.trim()}
              className="px-3 sm:px-5 py-2 sm:py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-purple-500/30 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 flex-shrink-0"
            >
              {sendingComment ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Icon name="Send" className="w-4 h-4" />
              )}
              {t('send')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Ticket List View ────────────────────────────────────────────────────
  const filteredTickets = filter === "all" ? tickets : tickets.filter((t) => t.status === filter);

  return (
    <div className="bg-white dark:bg-[#1c1c22] border border-gray-200 dark:border-white/5 shadow-sm shadow-gray-200/50 dark:shadow-xl dark:shadow-black/10 rounded-2xl p-4 sm:p-6 md:p-8 mb-6">
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-xl p-4 mb-4">
          <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white">{t("title")}</h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">{t("yourRequests")}</p>
        </div>
        <button
          onClick={() => setShowCreateModal(!showCreateModal)}
          className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-sm font-semibold shadow-lg shadow-purple-500/30 hover:shadow-purple-500/40 transition-all duration-200"
        >
          <Icon name={showCreateModal ? "X" : "Plus"} className="w-4 h-4" />
          {showCreateModal ? t("cancel") : t("newTicket")}
        </button>
      </div>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="mb-6 p-6 bg-gray-50 dark:bg-[#2a2a30] rounded-2xl border border-purple-200 dark:border-purple-900/30">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t("subject")} <span className="text-red-500">*</span></label>
              <input
                type="text"
                value={newTicket.subject}
                onChange={(e) => setNewTicket({ ...newTicket, subject: e.target.value })}
                placeholder={t("subjectPlaceholder")}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t("priority")}</label>
              <select
                value={newTicket.priority}
                onChange={(e) => setNewTicket({ ...newTicket, priority: e.target.value as "low" | "medium" | "high" })}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow"
              >
                <option value="low">{t("priorityLow")}</option>
                <option value="medium">{t("priorityMedium")}</option>
                <option value="high">{t("priorityHigh")}</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">{t("description")} <span className="text-red-500">*</span></label>
              <textarea
                value={newTicket.description}
                onChange={(e) => setNewTicket({ ...newTicket, description: e.target.value })}
                placeholder={t("descriptionPlaceholder")}
                rows={4}
                className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-xl bg-white dark:bg-[#1c1c22] text-gray-900 dark:text-white text-sm placeholder:text-gray-400 focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-shadow resize-none"
              />
            </div>
            <div className="flex gap-3">
              <button
                onClick={handleCreateTicket}
                disabled={creating}
                className="px-6 py-2.5 bg-purple-600 hover:bg-purple-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-purple-500/30"
              >
                {creating ? t("subjectPlaceholder") : t("newTicket")}
              </button>
              <button
                onClick={() => { setShowCreateModal(false); setError(null); }}
                className="px-6 py-2.5 border border-gray-300 dark:border-gray-600 rounded-xl text-sm font-medium text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
              >
              {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-1">
        {[
          { id: "all", label: t('all') },
          { id: "open", label: t('statusOpen') },
          { id: "in_progress", label: t('statusInProgress') },
          { id: "resolved", label: t('statusResolved') },
          { id: "closed", label: t('statusClosed') },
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

      {/* Ticket List */}
      <div className="space-y-3">
        {filteredTickets.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto bg-gray-100 dark:bg-[#2a2a30] rounded-2xl flex items-center justify-center mb-4">
              <Icon name="Inbox" className="w-8 h-8 text-gray-400 dark:text-gray-500" />
            </div>
            <p className="text-gray-500 dark:text-gray-400">{t('noTickets')}</p>
          </div>
        ) : (
          filteredTickets.map((ticket) => (
            <button
              key={ticket.id}
              onClick={() => handleTicketClick(ticket)}
              className="w-full text-left bg-gray-50 dark:bg-[#2a2a30] border border-gray-200 dark:border-white/5 rounded-2xl p-3 sm:p-4 md:p-5 hover:bg-gray-100 dark:hover:bg-[#32323a] hover:border-purple-200 dark:hover:border-purple-900/30 transition-all duration-200 cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="p-2 sm:p-2.5 bg-purple-100 dark:bg-purple-900/30 rounded-xl group-hover:bg-purple-200 dark:group-hover:bg-purple-900/50 transition-colors flex-shrink-0">
                  <Icon name="MessageSquare" className="w-4 h-4 sm:w-5 sm:h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h4 className="font-semibold text-gray-900 dark:text-white text-sm sm:text-base truncate">{ticket.subject}</h4>
                    <span className={`px-2 sm:px-3 py-0.5 sm:py-1.5 rounded-full text-[10px] sm:text-xs font-medium border flex-shrink-0 ${statusColors[ticket.status]}`}>
                      {statusLabel(t, ticket.status)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[11px] sm:text-xs text-gray-500 dark:text-gray-400">
                    <span className="flex items-center gap-1 flex-shrink-0">
                      <Icon name="Hash" className="w-3 h-3" />
                      {ticket.id.slice(0, 8)}
                    </span>
                    <span className="flex-shrink-0">•</span>
                    <span className="flex-shrink-0">{ticket.createdAt}</span>
                    <span className="flex-shrink-0">•</span>
                    <span className="flex items-center gap-1 flex-shrink-0">
                      <Icon name="MessageCircle" className="w-3 h-3" />
                      {ticket.messages}
                    </span>
                  </div>
                </div>
                <Icon name="ChevronRight" className="w-4 h-4 text-gray-400 dark:text-gray-500 group-hover:text-purple-500 dark:group-hover:text-purple-400 transition-colors flex-shrink-0" />
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
};

export default UserTickets;
