import React, { useState, useEffect, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

interface AdminBookingItem {
  booking_id: string;
  status: string;
  agreed_price: number;
  scheduled_time: string;
  completed_at: string | null;
  client_name: string;
  client_phone: string;
  provider_name: string;
  provider_phone: string;
  profile_title: string;
}

interface BookingSummary {
  total_bookings: number;
  bookings_by_status: Record<string, number>;
  total_revenue: number;
  total_users_by_type: Record<string, number>;
}

export const Bookings: React.FC = () => {
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [summary, setSummary] = useState<BookingSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [summaryLoading, setSummaryLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Filtering state
  const [skip, setSkip] = useState<number>(0);
  const [limit] = useState<number>(10);
  const [statusFilter, setStatusFilter] = useState<string>('');

  const fetchSummary = async () => {
    setSummaryLoading(true);
    try {
      const response = await axiosClient.get('/admin/bookings/summary');
      setSummary(response.data);
    } catch (err) {
      console.error('Failed to fetch booking summary:', err);
    } finally {
      setSummaryLoading(false);
    }
  };

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = { skip, limit };
      if (statusFilter) {
        params.status = statusFilter;
      }
      const response = await axiosClient.get('/admin/bookings', { params });
      setBookings(response.data.bookings || []);
      setTotal(response.data.total || 0);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch bookings. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [skip, limit, statusFilter]);

  useEffect(() => {
    fetchSummary();
  }, []);

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setStatusFilter(e.target.value);
    setSkip(0); // Reset to first page
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getStatusBadge = (statusStr: string) => {
    const s = statusStr.toLowerCase();
    switch (s) {
      case 'pending':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-950 text-amber-300 border border-amber-800/80">
            Pending
          </span>
        );
      case 'accepted':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-950 text-blue-300 border border-blue-800/80">
            Accepted
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-950 text-red-300 border border-red-800/80">
            Rejected
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800/80">
            In Progress
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800/80">
            Completed
          </span>
        );
      case 'paid':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-950 text-green-300 border border-green-800/80">
            Paid
          </span>
        );
      case 'cancelled':
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
            Cancelled
          </span>
        );
    }
  };

  const startCount = total > 0 ? skip + 1 : 0;
  const endCount = Math.min(skip + limit, total);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Bookings Management</h1>
        <p className="text-sm text-slate-400 mt-1">
          Monitor service requests, platform revenue, and booking status transitions.
        </p>
      </div>

      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Total Bookings Card */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-5 shadow-lg flex flex-col justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Bookings
          </span>
          {summaryLoading ? (
            <div className="h-8 w-16 bg-slate-700 animate-pulse rounded mt-2"></div>
          ) : (
            <div className="text-3xl font-extrabold text-white mt-2">
              {summary?.total_bookings ?? 0}
            </div>
          )}
          <span className="text-xs text-slate-500 mt-2">All time platform orders</span>
        </div>

        {/* Total Revenue Card */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-5 shadow-lg flex flex-col justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Paid Revenue
          </span>
          {summaryLoading ? (
            <div className="h-8 w-24 bg-slate-700 animate-pulse rounded mt-2"></div>
          ) : (
            <div className="text-3xl font-extrabold text-emerald-400 mt-2">
              {formatCurrency(summary?.total_revenue ?? 0)}
            </div>
          )}
          <span className="text-xs text-slate-500 mt-2">From completed & paid bookings</span>
        </div>

        {/* Status Breakdown Card */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-5 shadow-lg flex flex-col justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
            Status Breakdown
          </span>
          {summaryLoading ? (
            <div className="h-8 w-full bg-slate-700 animate-pulse rounded"></div>
          ) : (
            <div className="flex flex-wrap gap-1.5 mt-1">
              {Object.entries(summary?.bookings_by_status || {}).length === 0 ? (
                <span className="text-xs text-slate-500">No status data</span>
              ) : (
                Object.entries(summary?.bookings_by_status || {}).map(([st, count]) => (
                  <span
                    key={st}
                    className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-900 border border-slate-700 text-slate-300"
                  >
                    <strong className="text-white mr-1">{count}</strong> {st}
                  </span>
                ))
              )}
            </div>
          )}
          <span className="text-xs text-slate-500 mt-2">Current state distribution</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <h2 className="text-lg font-bold text-white tracking-tight">All Bookings</h2>

        {/* Status Filter */}
        <div className="flex items-center space-x-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Filter Status:
          </label>
          <select
            value={statusFilter}
            onChange={handleFilterChange}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="accepted">Accepted</option>
            <option value="rejected">Rejected</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm rounded-xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={fetchBookings}
            className="text-xs bg-red-900 hover:bg-red-800 px-3 py-1.5 rounded-md font-medium text-white transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Data Table */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3 text-slate-400">
            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm font-medium">Loading bookings data...</span>
          </div>
        ) : bookings.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            No bookings found matching the selected criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-900/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/80">
                <tr>
                  <th className="px-6 py-4 font-semibold">Client</th>
                  <th className="px-6 py-4 font-semibold">Provider</th>
                  <th className="px-6 py-4 font-semibold">Service Title</th>
                  <th className="px-6 py-4 font-semibold">Agreed Price</th>
                  <th className="px-6 py-4 font-semibold">Scheduled Time</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {bookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-slate-700/50 transition">
                    {/* Client */}
                    <td className="px-6 py-4">
                      <div className="font-medium text-white">{b.client_name}</div>
                      <div className="font-mono text-xs text-slate-400">{b.client_phone}</div>
                    </td>

                    {/* Provider */}
                    <td className="px-6 py-4">
                      <div className="font-medium text-white">{b.provider_name}</div>
                      <div className="font-mono text-xs text-slate-400">{b.provider_phone}</div>
                    </td>

                    {/* Service */}
                    <td className="px-6 py-4 font-medium text-indigo-300">
                      {b.profile_title}
                    </td>

                    {/* Agreed Price */}
                    <td className="px-6 py-4 font-semibold text-emerald-400 whitespace-nowrap">
                      {formatCurrency(b.agreed_price)}
                    </td>

                    {/* Scheduled Time */}
                    <td className="px-6 py-4 text-slate-400 whitespace-nowrap text-xs">
                      {formatDate(b.scheduled_time)}
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(b.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Controls */}
        <div className="px-6 py-4 bg-slate-900/60 border-t border-slate-700/80 flex items-center justify-between">
          <span className="text-xs text-slate-400 font-medium">
            Showing <span className="text-slate-200">{startCount}</span> to{' '}
            <span className="text-slate-200">{endCount}</span> of{' '}
            <span className="text-slate-200">{total}</span> bookings
          </span>

          <div className="flex space-x-2">
            <button
              disabled={skip === 0 || loading}
              onClick={() => setSkip((prev) => Math.max(0, prev - limit))}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Previous
            </button>
            <button
              disabled={skip + limit >= total || loading}
              onClick={() => setSkip((prev) => prev + limit)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
