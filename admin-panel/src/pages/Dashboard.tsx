import React, { useState, useEffect } from 'react';
import { Calendar, IndianRupee, Users, Wrench } from 'lucide-react';
import axiosClient from '../api/axiosClient';

interface BookingSummary {
  total_bookings: number;
  bookings_by_status: Record<string, number>;
  total_revenue: number;
  total_users_by_type: Record<string, number>;
}

export const Dashboard: React.FC = () => {
  const [summary, setSummary] = useState<BookingSummary | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchSummary = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axiosClient.get('/admin/bookings/summary');
      setSummary(response.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const todayDateStr = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Helper for status bar color
  const getStatusColor = (statusKey: string) => {
    switch (statusKey.toLowerCase()) {
      case 'pending':
        return 'bg-amber-500';
      case 'accepted':
        return 'bg-blue-500';
      case 'rejected':
        return 'bg-red-500';
      case 'in_progress':
        return 'bg-indigo-500';
      case 'completed':
        return 'bg-emerald-500';
      case 'paid':
        return 'bg-green-500';
      case 'cancelled':
      default:
        return 'bg-slate-500';
    }
  };

  const totalUsersCount = summary
    ? Object.values(summary.total_users_by_type).reduce((acc, count) => acc + count, 0)
    : 0;

  return (
    <div className="space-y-8">
      {/* Welcome Heading Header */}
      <div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">Welcome back</h1>
        <p className="text-sm text-slate-400 mt-1 font-medium">{todayDateStr}</p>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm rounded-xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={fetchSummary}
            className="text-xs bg-red-900 hover:bg-red-800 px-3 py-1.5 rounded-md font-medium text-white transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top Row: 4 Large Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Bookings */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Bookings
            </span>
            <div className="w-10 h-10 rounded-lg bg-indigo-950 text-indigo-400 border border-indigo-800/60 flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-20 bg-slate-700 animate-pulse rounded mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-white mt-4">
              {summary?.total_bookings ?? 0}
            </div>
          )}
          <span className="text-xs text-slate-500 mt-2 font-medium">All platform orders</span>
        </div>

        {/* Card 2: Total Revenue */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Revenue
            </span>
            <div className="w-10 h-10 rounded-lg bg-emerald-950 text-emerald-400 border border-emerald-800/60 flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-28 bg-slate-700 animate-pulse rounded mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-emerald-400 mt-4">
              {formatCurrency(summary?.total_revenue ?? 0)}
            </div>
          )}
          <span className="text-xs text-slate-500 mt-2 font-medium">Settled & paid bookings</span>
        </div>

        {/* Card 3: Total Customers */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Customers
            </span>
            <div className="w-10 h-10 rounded-lg bg-sky-950 text-sky-400 border border-sky-800/60 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-20 bg-slate-700 animate-pulse rounded mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-white mt-4">
              {summary?.total_users_by_type?.customer ?? 0}
            </div>
          )}
          <span className="text-xs text-slate-500 mt-2 font-medium">Registered client accounts</span>
        </div>

        {/* Card 4: Total Providers */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-xl p-6 shadow-xl relative overflow-hidden flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Total Providers
            </span>
            <div className="w-10 h-10 rounded-lg bg-amber-950 text-amber-400 border border-amber-800/60 flex items-center justify-center">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-20 bg-slate-700 animate-pulse rounded mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-amber-300 mt-4">
              {summary?.total_users_by_type?.provider ?? 0}
            </div>
          )}
          <span className="text-xs text-slate-500 mt-2 font-medium">Active skilled workers</span>
        </div>
      </div>

      {/* Middle Row: 2 Side-by-Side Cards for Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Card: Bookings by Status */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
            <h2 className="text-base font-bold text-white tracking-tight">Bookings by Status</h2>
            <span className="text-xs font-medium text-slate-400">
              {summary?.total_bookings ?? 0} Total
            </span>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-8 bg-slate-700 animate-pulse rounded"></div>
              ))}
            </div>
          ) : Object.keys(summary?.bookings_by_status || {}).length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">No booking data available.</div>
          ) : (
            <div className="space-y-4">
              {Object.entries(summary?.bookings_by_status || {}).map(([statusKey, count]) => {
                const percentage =
                  summary && summary.total_bookings > 0
                    ? Math.round((count / summary.total_bookings) * 100)
                    : 0;

                return (
                  <div key={statusKey} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="capitalize text-slate-300">{statusKey}</span>
                      <span className="text-slate-400">
                        <strong className="text-white">{count}</strong> ({percentage}%)
                      </span>
                    </div>
                    {/* Bar Background */}
                    <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-700/50">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${getStatusColor(
                          statusKey
                        )}`}
                        style={{ width: `${Math.max(percentage, count > 0 ? 4 : 0)}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Card: Users by Role */}
        <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl p-6 shadow-xl space-y-5">
          <div className="flex items-center justify-between border-b border-slate-700/60 pb-3">
            <h2 className="text-base font-bold text-white tracking-tight">Users by Role</h2>
            <span className="text-xs font-medium text-slate-400">{totalUsersCount} Total</span>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 bg-slate-700 animate-pulse rounded"></div>
              ))}
            </div>
          ) : Object.keys(summary?.total_users_by_type || {}).length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-500">No user role data available.</div>
          ) : (
            <div className="space-y-4">
              {Object.entries(summary?.total_users_by_type || {}).map(([roleKey, count]) => {
                const percentage =
                  totalUsersCount > 0 ? Math.round((count / totalUsersCount) * 100) : 0;

                const roleColor =
                  roleKey === 'admin'
                    ? 'bg-indigo-500'
                    : roleKey === 'provider'
                    ? 'bg-amber-500'
                    : 'bg-sky-500';

                return (
                  <div key={roleKey} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="capitalize text-slate-300">{roleKey}s</span>
                      <span className="text-slate-400">
                        <strong className="text-white">{count}</strong> ({percentage}%)
                      </span>
                    </div>
                    {/* Bar Background */}
                    <div className="w-full bg-slate-900 rounded-full h-2.5 overflow-hidden border border-slate-700/50">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${roleColor}`}
                        style={{ width: `${Math.max(percentage, count > 0 ? 4 : 0)}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
