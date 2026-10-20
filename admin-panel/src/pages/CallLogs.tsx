import React, { useState, useEffect, useCallback } from 'react';
import {
  PhoneCall,
  Phone,
  Clock,
  RefreshCw,
  Filter,
  CheckCircle2,
  XCircle,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { TableSkeleton } from '../components/TableSkeleton';
import { EmptyState } from '../components/EmptyState';

interface CallLogItem {
  id: string;
  booking_id: string;
  caller_id: string;
  caller_name: string;
  caller_phone: string | null;
  receiver_id: string;
  receiver_name: string;
  receiver_phone: string | null;
  twilio_call_sid: string | null;
  status: string;
  duration_seconds: number | null;
  created_at: string;
  ended_at: string | null;
}

interface CallLogListResponse {
  items: CallLogItem[];
  total: number;
  page: number;
  limit: number;
  pages: number;
}

export const CallLogs: React.FC = () => {
  const [callLogs, setCallLogs] = useState<CallLogItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(15);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const fetchCallLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = {
        page,
        limit,
      };
      if (statusFilter) {
        params.status = statusFilter;
      }
      if (startDate) {
        // format as ISO start of day
        params.start_date = new Date(`${startDate}T00:00:00`).toISOString();
      }
      if (endDate) {
        // format as ISO end of day
        params.end_date = new Date(`${endDate}T23:59:59`).toISOString();
      }

      const response = await axiosClient.get<CallLogListResponse>('/admin/calls', { params });
      setCallLogs(response.data.items || []);
      setTotal(response.data.total || 0);
      setTotalPages(response.data.pages || 1);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch call logs. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusFilter, startDate, endDate]);

  useEffect(() => {
    fetchCallLogs();
  }, [fetchCallLogs]);

  const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setStatusFilter(e.target.value);
    setPage(1);
  };

  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setStartDate(e.target.value);
    setPage(1);
  };

  const handleEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setEndDate(e.target.value);
    setPage(1);
  };

  const handleClearFilters = () => {
    setStatusFilter('');
    setStartDate('');
    setEndDate('');
    setPage(1);
  };

  const formatDuration = (seconds: number | null) => {
    if (seconds === null || seconds === undefined) return '—';
    if (seconds === 0) return '0s';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins > 0) {
      return `${mins}m ${secs}s`;
    }
    return `${secs}s`;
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

  const getStatusBadge = (statusStr: string) => {
    const s = statusStr.toLowerCase();
    switch (s) {
      case 'completed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]">
            <CheckCircle2 className="w-3 h-3 mr-1" />
            Completed
          </span>
        );
      case 'in-progress':
      case 'in_progress':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8F1F8] text-[#1B5282] border border-[#C2DAEC]">
            <PhoneCall className="w-3 h-3 mr-1" />
            In Progress
          </span>
        );
      case 'ringing':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF3D6] text-[#8C6200] border border-[#F5E2B3]">
            <Phone className="w-3 h-3 mr-1" />
            Ringing
          </span>
        );
      case 'initiated':
      case 'queued':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF3D6] text-[#8C6200] border border-[#F5E2B3]">
            <Clock className="w-3 h-3 mr-1" />
            Initiated
          </span>
        );
      case 'busy':
      case 'no-answer':
      case 'canceled':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FFF2E2] text-[#B05A00] border border-[#FCD8B3]">
            <AlertCircle className="w-3 h-3 mr-1" />
            {statusStr}
          </span>
        );
      case 'failed':
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FDE8E8] text-[#9B2C2C] border border-[#F8B4B4]">
            <XCircle className="w-3 h-3 mr-1" />
            {statusStr || 'Failed'}
          </span>
        );
    }
  };

  const startCount = total === 0 ? 0 : (page - 1) * limit + 1;
  const endCount = Math.min(page * limit, total);

  return (
    <div className="space-y-6">
      {/* Top Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-[#E8DFD3]">
        <div>
          <div className="flex items-center space-x-2">
            <h1 className="text-2xl font-serif font-bold text-[#1A1412]">Call Logs</h1>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#F9EBEF] text-[#7A1F3D] border border-[#E8C4D0]">
              <ShieldCheck className="w-3 h-3 mr-1" />
              Private Twilio Bridge
            </span>
          </div>
          <p className="text-sm text-[#6B5D56] mt-1">
            Real-time audit records of customer and provider masked phone connections. Phone numbers are protected and masked.
          </p>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => fetchCallLogs()}
            disabled={loading}
            className="flex items-center px-4 py-2 bg-[#FFF8E7] hover:bg-[#F5EFE0] border border-[#E8DFD3] text-[#7A1F3D] rounded-xl text-xs font-semibold shadow-sm transition cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Filter and Date Selection Bar */}
      <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Status Filter */}
          <div className="flex items-center space-x-2">
            <Filter className="w-4 h-4 text-[#6B5D56]" />
            <select
              value={statusFilter}
              onChange={handleStatusFilterChange}
              className="bg-[#FFFCEF] border border-[#E8DFD3] text-xs font-medium text-[#1A1412] rounded-xl px-3 py-2 outline-none focus:border-[#7A1F3D] transition cursor-pointer"
            >
              <option value="">All Call Statuses</option>
              <option value="completed">Completed</option>
              <option value="in-progress">In Progress</option>
              <option value="ringing">Ringing</option>
              <option value="initiated">Initiated</option>
              <option value="busy">Busy</option>
              <option value="no-answer">No Answer</option>
              <option value="failed">Failed</option>
              <option value="canceled">Canceled</option>
            </select>
          </div>

          {/* Start Date */}
          <div className="flex items-center space-x-1.5 text-xs text-[#6B5D56]">
            <span>From:</span>
            <input
              type="date"
              value={startDate}
              onChange={handleStartDateChange}
              className="bg-[#FFFCEF] border border-[#E8DFD3] text-xs text-[#1A1412] rounded-xl px-2.5 py-1.5 outline-none focus:border-[#7A1F3D] transition cursor-pointer"
            />
          </div>

          {/* End Date */}
          <div className="flex items-center space-x-1.5 text-xs text-[#6B5D56]">
            <span>To:</span>
            <input
              type="date"
              value={endDate}
              onChange={handleEndDateChange}
              className="bg-[#FFFCEF] border border-[#E8DFD3] text-xs text-[#1A1412] rounded-xl px-2.5 py-1.5 outline-none focus:border-[#7A1F3D] transition cursor-pointer"
            />
          </div>

          {/* Clear Filters */}
          {(statusFilter || startDate || endDate) && (
            <button
              onClick={handleClearFilters}
              className="text-xs text-[#7A1F3D] hover:underline font-medium px-2 py-1 cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>

        <div className="text-xs text-[#6B5D56] font-medium">
          Total Calls: <span className="font-bold text-[#1A1412]">{total}</span>
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-[#FDE8E8] border border-[#F8B4B4] text-[#9B2C2C] text-sm rounded-2xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={() => fetchCallLogs()}
            className="text-xs bg-[#9B2C2C] hover:bg-[#782323] px-3 py-1.5 rounded-xl font-medium text-white transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Call Logs Table */}
      <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <TableSkeleton rows={7} cols={6} />
        ) : callLogs.length === 0 ? (
          <EmptyState
            title="No call logs found"
            message={
              statusFilter || startDate || endDate
                ? 'No calls match the selected filters. Try clearing filters.'
                : 'No calls have been initiated yet through the Twilio bridge.'
            }
            icon={PhoneCall}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[#1A1412]">
              <thead className="bg-[#F5EFE0] text-xs uppercase tracking-wider text-[#6B5D56] border-b border-[#E8DFD3]">
                <tr>
                  <th className="px-6 py-4 font-semibold">Started Time</th>
                  <th className="px-6 py-4 font-semibold">Caller (Masked)</th>
                  <th className="px-6 py-4 font-semibold">Receiver (Masked)</th>
                  <th className="px-6 py-4 font-semibold">Booking ID</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold">Duration</th>
                  <th className="px-6 py-4 font-semibold">Twilio SID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD3]/60">
                {callLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#FFFCEF] transition">
                    {/* Started Time */}
                    <td className="px-6 py-4 whitespace-nowrap text-xs text-[#6B5D56]">
                      <div className="font-medium text-[#1A1412]">{formatDate(log.created_at)}</div>
                    </td>

                    {/* Caller */}
                    <td className="px-6 py-4">
                      <div className="font-semibold text-[#1A1412]">{log.caller_name}</div>
                      <div className="font-mono text-xs text-[#6B5D56]">
                        {log.caller_phone || 'Masked / Hidden'}
                      </div>
                    </td>

                    {/* Receiver */}
                    <td className="px-6 py-4">
                      <div className="font-semibold text-[#1A1412]">{log.receiver_name}</div>
                      <div className="font-mono text-xs text-[#6B5D56]">
                        {log.receiver_phone || 'Masked / Hidden'}
                      </div>
                    </td>

                    {/* Booking ID */}
                    <td className="px-6 py-4">
                      <span className="font-mono text-xs text-[#7A1F3D] bg-[#F9EBEF] px-2 py-0.5 rounded border border-[#E8C4D0]">
                        {log.booking_id.slice(0, 8)}...
                      </span>
                    </td>

                    {/* Status */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      {getStatusBadge(log.status)}
                    </td>

                    {/* Duration */}
                    <td className="px-6 py-4 whitespace-nowrap font-medium text-xs text-[#1A1412]">
                      {formatDuration(log.duration_seconds)}
                    </td>

                    {/* Twilio SID */}
                    <td className="px-6 py-4 font-mono text-[11px] text-[#6B5D56] whitespace-nowrap">
                      {log.twilio_call_sid || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        <div className="px-6 py-4 bg-[#F5EFE0] border-t border-[#E8DFD3] flex items-center justify-between">
          <span className="text-xs text-[#6B5D56] font-medium">
            Showing <span className="text-[#1A1412] font-semibold">{startCount}</span> to{' '}
            <span className="text-[#1A1412] font-semibold">{endCount}</span> of{' '}
            <span className="text-[#1A1412] font-semibold">{total}</span> calls
          </span>

          <div className="flex items-center space-x-2">
            <span className="text-xs text-[#6B5D56] mr-2">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page <= 1 || loading}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 bg-[#FFFCEF] hover:bg-[#FFF8E7] border border-[#E8DFD3] text-xs font-medium text-[#1A1412] rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages || loading}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 bg-[#FFFCEF] hover:bg-[#FFF8E7] border border-[#E8DFD3] text-xs font-medium text-[#1A1412] rounded-xl disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
