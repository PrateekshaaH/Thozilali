import React, { useState, useEffect, useCallback } from 'react';
import {
  LifeBuoy,
  MessageSquare,
  CheckCircle2,
  Clock,
  Filter,
  RefreshCw,
  Send,
  X,
  User as UserIcon,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { TableSkeleton } from '../components/TableSkeleton';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';

export interface AdminTicketItem {
  id: string;
  user_id: string;
  user_name: string;
  user_type: string;
  subject: string;
  message: string;
  status: 'open' | 'resolved' | string;
  admin_reply: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminTicketListResponse {
  total: number;
  page: number;
  page_size: number;
  tickets: AdminTicketItem[];
}

export const Support: React.FC = () => {
  const { showToast } = useToast();

  const [tickets, setTickets] = useState<AdminTicketItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Filtering
  const [page, setPage] = useState<number>(1);
  const [pageSize] = useState<number>(10);
  const [statusFilter, setStatusFilter] = useState<string>('');

  // Modal State
  const [selectedTicket, setSelectedTicket] = useState<AdminTicketItem | null>(null);
  const [replyText, setReplyText] = useState<string>('');
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const fetchTickets = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        page,
        page_size: pageSize,
      };
      if (statusFilter) {
        params.status = statusFilter;
      }

      const response = await axiosClient.get<AdminTicketListResponse>(
        '/admin/support/tickets',
        { params }
      );
      setTickets(response.data.tickets || []);
      setTotal(response.data.total || 0);
    } catch (err: any) {
      const msg =
        err.response?.data?.detail ||
        'Failed to load support tickets. Please try again.';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, statusFilter, showToast]);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const handleRowClick = (ticket: AdminTicketItem) => {
    setSelectedTicket(ticket);
    setReplyText(ticket.admin_reply || '');
  };

  const handleCloseModal = () => {
    setSelectedTicket(null);
    setReplyText('');
  };

  const handleSendReply = async () => {
    if (!selectedTicket) return;
    const trimmed = replyText.trim();
    if (!trimmed) {
      showToast('Please type a reply before sending.', 'error');
      return;
    }

    setActionLoading(true);
    try {
      const res = await axiosClient.patch(
        `/admin/support/tickets/${selectedTicket.id}`,
        {
          admin_reply: trimmed,
        }
      );

      const updated = res.data;
      showToast('Reply submitted successfully!', 'success');

      // Update in selected ticket and table list
      setSelectedTicket((prev) =>
        prev ? { ...prev, admin_reply: updated.admin_reply, updated_at: updated.updated_at } : null
      );
      setTickets((prev) =>
        prev.map((t) => (t.id === selectedTicket.id ? { ...t, ...updated } : t))
      );
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to submit reply.';
      showToast(msg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkResolved = async () => {
    if (!selectedTicket) return;
    setActionLoading(true);
    try {
      const payload: { status: string; admin_reply?: string } = {
        status: 'resolved',
      };
      if (replyText.trim()) {
        payload.admin_reply = replyText.trim();
      }

      const res = await axiosClient.patch(
        `/admin/support/tickets/${selectedTicket.id}`,
        payload
      );

      const updated = res.data;
      showToast('Ticket marked as resolved!', 'success');

      setSelectedTicket((prev) =>
        prev
          ? {
              ...prev,
              status: 'resolved',
              admin_reply: updated.admin_reply,
              updated_at: updated.updated_at,
            }
          : null
      );
      setTickets((prev) =>
        prev.map((t) =>
          t.id === selectedTicket.id ? { ...t, status: 'resolved', ...updated } : t
        )
      );
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to mark ticket resolved.';
      showToast(msg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReopenTicket = async () => {
    if (!selectedTicket) return;
    setActionLoading(true);
    try {
      const res = await axiosClient.patch(
        `/admin/support/tickets/${selectedTicket.id}`,
        {
          status: 'open',
        }
      );

      const updated = res.data;
      showToast('Ticket reopened!', 'info');

      setSelectedTicket((prev) =>
        prev ? { ...prev, status: 'open', updated_at: updated.updated_at } : null
      );
      setTickets((prev) =>
        prev.map((t) => (t.id === selectedTicket.id ? { ...t, status: 'open', ...updated } : t))
      );
    } catch (err: any) {
      const msg = err.response?.data?.detail || 'Failed to reopen ticket.';
      showToast(msg, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const formatDateTime = (dateStr: string) => {
    if (!dateStr) return 'N/A';
    try {
      const d = new Date(dateStr);
      return `${d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })} at ${d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return dateStr;
    }
  };

  const totalPages = Math.ceil(total / pageSize) || 1;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#1A1412] tracking-tight">
            Customer Support
          </h1>
          <p className="text-xs text-[#6B5D56] mt-1">
            Review user help tickets, reply to inquiries, and resolve service issues.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex items-center space-x-3">
          <button
            onClick={() => fetchTickets()}
            disabled={loading}
            className="flex items-center space-x-1.5 px-3.5 py-2 bg-[#FFF8E7] hover:bg-[#F5EFE0] text-[#1A1412] border border-[#E8DFD3] rounded-xl text-xs font-semibold shadow-sm transition disabled:opacity-50 cursor-pointer"
            title="Refresh ticket list"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#7A1F3D] ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-[#FFF8E7] p-4 rounded-2xl border border-[#E8DFD3] shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-[#7A1F3D]" />
          <span className="text-xs font-semibold text-[#1A1412]">Status Filter:</span>
          <select
            value={statusFilter}
            onChange={handleFilterChange}
            className="bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl px-3 py-1.5 text-xs text-[#1A1412] font-medium focus:outline-none focus:ring-1 focus:ring-[#7A1F3D]"
          >
            <option value="">All Tickets</option>
            <option value="open">Open Only</option>
            <option value="resolved">Resolved Only</option>
          </select>
        </div>

        <div className="text-xs text-[#6B5D56] font-medium">
          Showing <span className="font-bold text-[#1A1412]">{tickets.length}</span> of{' '}
          <span className="font-bold text-[#1A1412]">{total}</span> tickets
        </div>
      </div>

      {/* Main Table Card */}
      <div className="bg-[#FFF8E7] rounded-2xl border border-[#E8DFD3] shadow-sm overflow-hidden">
        {loading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-sm text-[#9B2C2C] mb-3">{error}</p>
            <button
              onClick={() => fetchTickets()}
              className="text-xs bg-[#7A1F3D] text-white font-semibold px-4 py-2 rounded-xl"
            >
              Retry
            </button>
          </div>
        ) : tickets.length === 0 ? (
          <EmptyState
            icon={LifeBuoy}
            title="No support tickets found"
            message={
              statusFilter
                ? `There are currently no tickets matching the "${statusFilter}" filter.`
                : 'No support requests have been submitted by customers or providers yet.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#F5EFE0] border-b border-[#E8DFD3] text-xs font-serif font-bold text-[#6B5D56] uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-4">User</th>
                  <th className="px-6 py-4">User Type</th>
                  <th className="px-6 py-4">Subject</th>
                  <th className="px-6 py-4">Created Date</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD3]/60 bg-[#FFF8E7]">
                {tickets.map((t) => (
                  <tr
                    key={t.id}
                    onClick={() => handleRowClick(t)}
                    className="hover:bg-[#FFFCEF] transition-colors cursor-pointer group"
                  >
                    {/* User Name */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-3">
                        <div className="w-8 h-8 rounded-full bg-[#F9EBEF] text-[#7A1F3D] font-bold text-xs flex items-center justify-center border border-[#E8C4D0]">
                          {(t.user_name || 'U').charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="font-semibold text-[#1A1412] group-hover:text-[#7A1F3D] transition-colors">
                            {t.user_name}
                          </div>
                          <div className="text-[10px] text-[#6B5D56] font-mono">
                            {t.id.substring(0, 8)}...
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* User Type */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-block text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-md border ${
                          t.user_type === 'provider'
                            ? 'bg-[#E3F2FD] text-[#0D47A1] border-[#BBDEFB]'
                            : t.user_type === 'admin'
                            ? 'bg-[#F3E5F5] text-[#4A148C] border-[#E1BEE7]'
                            : 'bg-[#FFF3E0] text-[#E65100] border-[#FFE0B2]'
                        }`}
                      >
                        {t.user_type}
                      </span>
                    </td>

                    {/* Subject */}
                    <td className="px-6 py-4">
                      <div className="font-medium text-[#1A1412] line-clamp-1 max-w-xs">
                        {t.subject}
                      </div>
                      <div className="text-xs text-[#6B5D56] line-clamp-1 max-w-xs">
                        {t.message}
                      </div>
                    </td>

                    {/* Date */}
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-[#6B5D56]">
                      {formatDate(t.created_at)}
                    </td>

                    {/* Status Badge */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      {t.status === 'resolved' ? (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#E3F4E8] text-[#145A2D] border border-[#B6E4C4]">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Resolved</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#FFF3E0] text-[#ED6C02] border border-[#FFE0B2]">
                          <Clock className="w-3 h-3" />
                          <span>Open</span>
                        </span>
                      )}
                    </td>

                    {/* Action Button */}
                    <td className="px-6 py-4 whitespace-nowrap text-right">
                      <span className="text-xs font-semibold text-[#7A1F3D] group-hover:underline">
                        View & Reply &rarr;
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Bar */}
        {!loading && tickets.length > 0 && (
          <div className="p-4 border-t border-[#E8DFD3] flex items-center justify-between">
            <span className="text-xs text-[#6B5D56]">
              Page <span className="font-bold text-[#1A1412]">{page}</span> of{' '}
              <span className="font-bold text-[#1A1412]">{totalPages}</span>
            </span>
            <div className="flex space-x-2">
              <button
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                disabled={page <= 1}
                className="px-3 py-1.5 bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl text-xs font-semibold text-[#1A1412] hover:bg-[#F5EFE0] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Previous
              </button>
              <button
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                disabled={page >= totalPages}
                className="px-3 py-1.5 bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl text-xs font-semibold text-[#1A1412] hover:bg-[#F5EFE0] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ======================================================= */}
      {/* TICKET DETAIL & REPLY MODAL */}
      {/* ======================================================= */}
      {selectedTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
          <div className="bg-[#FFF8E7] w-full max-w-2xl rounded-2xl border border-[#E8DFD3] shadow-xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in duration-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#F5EFE0] border-b border-[#E8DFD3] flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 rounded-xl bg-[#F9EBEF] text-[#7A1F3D] flex items-center justify-center border border-[#E8C4D0]">
                  <MessageSquare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-base text-[#1A1412]">
                    Support Ticket Details
                  </h3>
                  <span className="text-[11px] text-[#6B5D56] font-mono">
                    ID: {selectedTicket.id}
                  </span>
                </div>
              </div>
              <button
                onClick={handleCloseModal}
                className="p-1 rounded-lg text-[#6B5D56] hover:bg-black/5 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-5 bg-[#FFFCEF]">
              {/* User Meta Row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#FFF8E7] p-3.5 rounded-xl border border-[#E8DFD3]">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#6B5D56] block">
                    User Name
                  </span>
                  <span className="text-xs font-semibold text-[#1A1412] flex items-center gap-1 mt-0.5">
                    <UserIcon className="w-3.5 h-3.5 text-[#7A1F3D]" />
                    {selectedTicket.user_name}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#6B5D56] block">
                    User Type
                  </span>
                  <span className="text-xs font-semibold text-[#1A1412] capitalize mt-0.5 block">
                    {selectedTicket.user_type}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#6B5D56] block">
                    Created
                  </span>
                  <span className="text-xs font-medium text-[#1A1412] mt-0.5 block">
                    {formatDate(selectedTicket.created_at)}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#6B5D56] block">
                    Status
                  </span>
                  <span
                    className={`inline-block text-[10px] uppercase font-bold px-2 py-0.5 rounded-md mt-0.5 ${
                      selectedTicket.status === 'resolved'
                        ? 'bg-[#E3F4E8] text-[#145A2D]'
                        : 'bg-[#FFF3E0] text-[#ED6C02]'
                    }`}
                  >
                    {selectedTicket.status}
                  </span>
                </div>
              </div>

              {/* Subject & User Message */}
              <div>
                <label className="text-[11px] font-bold text-[#6B5D56] uppercase tracking-wider block mb-1">
                  Subject
                </label>
                <div className="text-sm font-serif font-bold text-[#1A1412] bg-[#FFF8E7] p-3 rounded-xl border border-[#E8DFD3]">
                  {selectedTicket.subject}
                </div>
              </div>

              <div>
                <label className="text-[11px] font-bold text-[#6B5D56] uppercase tracking-wider block mb-1">
                  User Message
                </label>
                <div className="text-xs text-[#1A1412] bg-[#FFF8E7] p-4 rounded-xl border border-[#E8DFD3] whitespace-pre-wrap leading-relaxed">
                  {selectedTicket.message}
                </div>
              </div>

              {/* Existing Admin Reply Banner (if already replied) */}
              {selectedTicket.admin_reply && (
                <div className="bg-[#FAF1F4] border-l-4 border-[#7A1F3D] p-3.5 rounded-xl">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-bold text-[#7A1F3D] flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Current Admin Response
                    </span>
                    <span className="text-[10px] text-[#6B5D56]">
                      Last updated: {formatDateTime(selectedTicket.updated_at)}
                    </span>
                  </div>
                  <p className="text-xs text-[#1A1412] whitespace-pre-wrap leading-relaxed mt-1">
                    {selectedTicket.admin_reply}
                  </p>
                </div>
              )}

              {/* Reply Form */}
              <div>
                <label className="text-[11px] font-bold text-[#6B5D56] uppercase tracking-wider block mb-1">
                  {selectedTicket.admin_reply ? 'Update Reply' : 'Write Reply to User'}
                </label>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Type an official response. The user will see this in their app under My Tickets..."
                  className="w-full bg-[#FFF8E7] border border-[#E8DFD3] rounded-xl p-3 text-xs text-[#1A1412] placeholder-[#6B5D56]/60 focus:outline-none focus:ring-1 focus:ring-[#7A1F3D]"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-[#F5EFE0] border-t border-[#E8DFD3] flex flex-wrap items-center justify-between gap-3">
              <div>
                {selectedTicket.status === 'resolved' ? (
                  <button
                    onClick={handleReopenTicket}
                    disabled={actionLoading}
                    className="text-xs text-[#ED6C02] font-semibold hover:underline cursor-pointer disabled:opacity-50"
                  >
                    Reopen Ticket
                  </button>
                ) : (
                  <span className="text-xs text-[#6B5D56]">
                    Ticket is currently <strong className="text-[#ED6C02]">Open</strong>
                  </span>
                )}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={handleCloseModal}
                  className="px-4 py-2 bg-[#FFF8E7] hover:bg-[#E8DFD3] text-[#1A1412] border border-[#E8DFD3] rounded-xl text-xs font-semibold transition cursor-pointer"
                >
                  Close
                </button>
                <button
                  onClick={handleSendReply}
                  disabled={actionLoading || !replyText.trim()}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-[#7A1F3D] hover:bg-[#5E1730] text-white rounded-xl text-xs font-semibold shadow-md shadow-[#7A1F3D]/20 transition disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{actionLoading ? 'Saving...' : 'Send reply'}</span>
                </button>
                {selectedTicket.status !== 'resolved' && (
                  <button
                    onClick={handleMarkResolved}
                    disabled={actionLoading}
                    className="flex items-center space-x-1.5 px-4 py-2 bg-[#145A2D] hover:bg-[#0E3E1F] text-white rounded-xl text-xs font-semibold shadow-md shadow-[#145A2D]/20 transition disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{actionLoading ? 'Saving...' : 'Mark resolved'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Support;
