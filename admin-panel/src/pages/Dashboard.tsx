import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, IndianRupee, Users, Wrench, ArrowRight } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { TableSkeleton } from '../components/TableSkeleton';
import { EmptyState } from '../components/EmptyState';

interface BookingSummary {
  total_bookings: number;
  bookings_by_status: Record<string, number>;
  total_revenue: number;
  total_users_by_type: Record<string, number>;
}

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

export const Dashboard: React.FC = () => {
  const [summary, setSummary] = useState<BookingSummary | null>(null);
  const [recentBookings, setRecentBookings] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [recentLoading, setRecentLoading] = useState<boolean>(true);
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

  const fetchRecentBookings = async () => {
    setRecentLoading(true);
    try {
      const response = await axiosClient.get('/admin/bookings', {
        params: { limit: 5, skip: 0 },
      });
      setRecentBookings(response.data.bookings || []);
    } catch (err) {
      console.error('Failed to fetch recent bookings:', err);
    } finally {
      setRecentLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
    fetchRecentBookings();
  }, []);

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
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

  const todayDateStr = new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const getStatusColor = (statusKey: string) => {
    switch (statusKey.toLowerCase()) {
      case 'pending':
        return 'bg-[#D97706]';
      case 'accepted':
        return 'bg-[#2563EB]';
      case 'rejected':
        return 'bg-[#DC2626]';
      case 'in_progress':
        return 'bg-[#7A1F3D]';
      case 'completed':
        return 'bg-[#16A34A]';
      case 'paid':
        return 'bg-[#15803D]';
      case 'cancelled':
      default:
        return 'bg-[#8C7A70]';
    }
  };

  const getStatusBadge = (statusStr: string) => {
    const s = statusStr.toLowerCase();
    switch (s) {
      case 'pending':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF3D6] text-[#8C6200] border border-[#F5E2B3]">
            Pending
          </span>
        );
      case 'accepted':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E8F1F8] text-[#1B5282] border border-[#C2DAEC]">
            Accepted
          </span>
        );
      case 'rejected':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FDE8E8] text-[#9B2C2C] border border-[#F8B4B4]">
            Rejected
          </span>
        );
      case 'in_progress':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F4E8F0] text-[#7A1F3D] border border-[#E2C4D8]">
            In Progress
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EBF6EE] text-[#1E6B37] border border-[#C3E6CD]">
            Completed
          </span>
        );
      case 'paid':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#E3F4E8] text-[#145A2D] border border-[#B6E4C4]">
            Paid
          </span>
        );
      case 'cancelled':
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F3EFE9] text-[#786B63] border border-[#DDD3C7]">
            Cancelled
          </span>
        );
    }
  };

  const totalUsersCount = summary
    ? Object.values(summary.total_users_by_type).reduce((acc, count) => acc + count, 0)
    : 0;

  return (
    <div className="space-y-8">
      {/* Welcome Heading Header */}
      <div>
        <h1 className="text-3xl font-serif font-bold text-[#1A1412] tracking-tight">
          Welcome back
        </h1>
        <p className="text-sm text-[#6B5D56] mt-1 font-medium">{todayDateStr}</p>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="bg-[#FDE8E8] border border-[#F8B4B4] text-[#9B2C2C] text-sm rounded-2xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={fetchSummary}
            className="text-xs bg-[#9B2C2C] hover:bg-[#782323] px-3 py-1.5 rounded-xl font-medium text-white transition cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Top Row: 4 Large Stat Cards with Subtle Hover Lift */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {/* Card 1: Total Bookings */}
        <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-6 shadow-sm relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-md cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6B5D56]">
              Total Bookings
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#F9EBEF] text-[#7A1F3D] border border-[#E8C4D0] flex items-center justify-center">
              <Calendar className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-20 bg-[#E8DFD3] animate-pulse rounded-xl mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-[#1A1412] mt-4">
              {summary?.total_bookings ?? 0}
            </div>
          )}
          <span className="text-xs text-[#6B5D56] mt-2 font-medium">All platform orders</span>
        </div>

        {/* Card 2: Total Revenue */}
        <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-6 shadow-sm relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-md cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6B5D56]">
              Total Revenue
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#E3F4E8] text-[#145A2D] border border-[#B6E4C4] flex items-center justify-center">
              <IndianRupee className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-28 bg-[#E8DFD3] animate-pulse rounded-xl mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-[#145A2D] mt-4">
              {formatCurrency(summary?.total_revenue ?? 0)}
            </div>
          )}
          <span className="text-xs text-[#6B5D56] mt-2 font-medium">Settled & paid bookings</span>
        </div>

        {/* Card 3: Total Customers */}
        <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-6 shadow-sm relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-md cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6B5D56]">
              Total Customers
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#E8F1F8] text-[#1B5282] border border-[#C2DAEC] flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-20 bg-[#E8DFD3] animate-pulse rounded-xl mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-[#1A1412] mt-4">
              {summary?.total_users_by_type?.customer ?? 0}
            </div>
          )}
          <span className="text-xs text-[#6B5D56] mt-2 font-medium">Registered client accounts</span>
        </div>

        {/* Card 4: Total Providers */}
        <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-6 shadow-sm relative overflow-hidden flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-md cursor-pointer">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6B5D56]">
              Total Providers
            </span>
            <div className="w-10 h-10 rounded-xl bg-[#FEF3D6] text-[#8C6200] border border-[#F5E2B3] flex items-center justify-center">
              <Wrench className="w-5 h-5" />
            </div>
          </div>
          {loading ? (
            <div className="h-9 w-20 bg-[#E8DFD3] animate-pulse rounded-xl mt-4"></div>
          ) : (
            <div className="text-3xl font-extrabold text-[#8C6200] mt-4">
              {summary?.total_users_by_type?.provider ?? 0}
            </div>
          )}
          <span className="text-xs text-[#6B5D56] mt-2 font-medium">Active skilled workers</span>
        </div>
      </div>

      {/* Middle Row: 2 Side-by-Side Breakdown Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Card: Bookings by Status */}
        <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-[#E8DFD3] pb-3">
            <h2 className="text-lg font-serif font-bold text-[#1A1412] tracking-tight">
              Bookings by Status
            </h2>
            <span className="text-xs font-medium text-[#6B5D56]">
              {summary?.total_bookings ?? 0} Total
            </span>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-8 bg-[#E8DFD3] animate-pulse rounded-xl"></div>
              ))}
            </div>
          ) : Object.keys(summary?.bookings_by_status || {}).length === 0 ? (
            <div className="py-8 text-center text-sm text-[#6B5D56]">No booking data available.</div>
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
                      <span className="capitalize text-[#1A1412] font-semibold">{statusKey}</span>
                      <span className="text-[#6B5D56]">
                        <strong className="text-[#1A1412]">{count}</strong> ({percentage}%)
                      </span>
                    </div>
                    {/* Bar Background */}
                    <div className="w-full bg-[#FFFCEF] rounded-full h-2.5 overflow-hidden border border-[#E8DFD3]">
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
        <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between border-b border-[#E8DFD3] pb-3">
            <h2 className="text-lg font-serif font-bold text-[#1A1412] tracking-tight">
              Users by Role
            </h2>
            <span className="text-xs font-medium text-[#6B5D56]">{totalUsersCount} Total</span>
          </div>

          {loading ? (
            <div className="space-y-4">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-8 bg-[#E8DFD3] animate-pulse rounded-xl"></div>
              ))}
            </div>
          ) : Object.keys(summary?.total_users_by_type || {}).length === 0 ? (
            <div className="py-8 text-center text-sm text-[#6B5D56]">No user role data available.</div>
          ) : (
            <div className="space-y-4">
              {Object.entries(summary?.total_users_by_type || {}).map(([roleKey, count]) => {
                const percentage =
                  totalUsersCount > 0 ? Math.round((count / totalUsersCount) * 100) : 0;

                const roleColor =
                  roleKey === 'admin'
                    ? 'bg-[#7A1F3D]'
                    : roleKey === 'provider'
                    ? 'bg-[#D97706]'
                    : 'bg-[#2563EB]';

                return (
                  <div key={roleKey} className="space-y-1.5">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="capitalize text-[#1A1412] font-semibold">{roleKey}s</span>
                      <span className="text-[#6B5D56]">
                        <strong className="text-[#1A1412]">{count}</strong> ({percentage}%)
                      </span>
                    </div>
                    {/* Bar Background */}
                    <div className="w-full bg-[#FFFCEF] rounded-full h-2.5 overflow-hidden border border-[#E8DFD3]">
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

      {/* Bottom Row: Recent Bookings Card */}
      <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-[#E8DFD3] pb-4">
          <div>
            <h2 className="text-xl font-serif font-bold text-[#1A1412] tracking-tight">
              Recent Bookings
            </h2>
            <p className="text-xs text-[#6B5D56] mt-0.5">
              Latest service requests submitted across the platform.
            </p>
          </div>
          <Link
            to="/bookings"
            className="inline-flex items-center space-x-1 text-xs font-semibold text-[#7A1F3D] hover:text-[#5E1730] transition hover:underline"
          >
            <span>View all</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {recentLoading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : recentBookings.length === 0 ? (
          <EmptyState
            title="No recent bookings"
            message="No recent service bookings found."
            icon={Calendar}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[#1A1412]">
              <thead className="bg-[#F5EFE0] text-xs uppercase tracking-wider text-[#6B5D56] border-b border-[#E8DFD3]">
                <tr>
                  <th className="px-6 py-3.5 font-semibold">Client</th>
                  <th className="px-6 py-3.5 font-semibold">Provider</th>
                  <th className="px-6 py-3.5 font-semibold">Service</th>
                  <th className="px-6 py-3.5 font-semibold">Price</th>
                  <th className="px-6 py-3.5 font-semibold">Scheduled Date</th>
                  <th className="px-6 py-3.5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD3]/60">
                {recentBookings.map((b) => (
                  <tr key={b.booking_id} className="hover:bg-[#FFFCEF] transition">
                    <td className="px-6 py-3.5 font-semibold text-[#1A1412] whitespace-nowrap">
                      {b.client_name}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-[#1A1412] whitespace-nowrap">
                      {b.provider_name}
                    </td>
                    <td className="px-6 py-3.5 text-[#7A1F3D] font-medium">
                      {b.profile_title}
                    </td>
                    <td className="px-6 py-3.5 font-semibold text-[#145A2D] whitespace-nowrap">
                      {formatCurrency(b.agreed_price)}
                    </td>
                    <td className="px-6 py-3.5 text-[#6B5D56] text-xs whitespace-nowrap">
                      {formatDate(b.scheduled_time)}
                    </td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      {getStatusBadge(b.status)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
