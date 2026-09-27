import React, { useState, useEffect, useCallback } from 'react';
import axiosClient from '../api/axiosClient';

interface UserListItem {
  user_id: string;
  full_name: string;
  phone_number: string;
  email: string | null;
  user_type: string;
  created_at: string;
}

interface ProfileItem {
  profile_id: string;
  user_id: string;
  category_id: string;
  title: string;
  description: string;
  hourly_rate: number | null;
  fixed_rate: number | null;
  experience_years: number;
  is_active: boolean;
}


interface UserDetail extends UserListItem {
  profiles: ProfileItem[];
}

export const Users: React.FC = () => {
  const [users, setUsers] = useState<UserListItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Filtering state
  const [skip, setSkip] = useState<number>(0);
  const [limit] = useState<number>(10);
  const [userTypeFilter, setUserTypeFilter] = useState<string>('');

  // Modal State for user detail
  const [selectedUser, setSelectedUser] = useState<UserDetail | null>(null);
  const [modalLoading, setModalLoading] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = { skip, limit };
      if (userTypeFilter) {
        params.user_type = userTypeFilter;
      }
      const response = await axiosClient.get('/admin/users', { params });
      setUsers(response.data.users || []);
      setTotal(response.data.total || 0);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch users. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [skip, limit, userTypeFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setUserTypeFilter(e.target.value);
    setSkip(0); // Reset to first page on filter change
  };

  const handleRowClick = async (userId: string) => {
    setModalLoading(true);
    setModalError(null);
    setSelectedUser(null);
    try {
      const response = await axiosClient.get(`/admin/users/${userId}`);
      setSelectedUser(response.data);
    } catch (err: any) {
      setModalError(err.response?.data?.detail || 'Failed to load user details.');
    } finally {
      setModalLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getUserTypeBadge = (userType: string) => {
    switch (userType.toLowerCase()) {
      case 'admin':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-950 text-indigo-300 border border-indigo-800/80">
            Admin
          </span>
        );
      case 'provider':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800/80">
            Provider
          </span>
        );
      case 'customer':
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-300 border border-slate-700">
            Customer
          </span>
        );
    }
  };

  const startCount = total > 0 ? skip + 1 : 0;
  const endCount = Math.min(skip + limit, total);

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Users Management</h1>
          <p className="text-sm text-slate-400 mt-1">
            View, search, and manage platform user accounts.
          </p>
        </div>

        {/* Filter Dropdown */}
        <div className="flex items-center space-x-3">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Filter Role:
          </label>
          <select
            value={userTypeFilter}
            onChange={handleFilterChange}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
          >
            <option value="">All Roles</option>
            <option value="customer">Customer</option>
            <option value="provider">Provider</option>
            <option value="admin">Admin</option>
          </select>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm rounded-xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={fetchUsers}
            className="text-xs bg-red-900 hover:bg-red-800 px-3 py-1.5 rounded-md font-medium text-white transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Data Table Card */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3 text-slate-400">
            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm font-medium">Loading user data...</span>
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            No users found matching the selected criteria.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-900/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/80">
                <tr>
                  <th className="px-6 py-4 font-semibold">Name</th>
                  <th className="px-6 py-4 font-semibold">Phone</th>
                  <th className="px-6 py-4 font-semibold">Email</th>
                  <th className="px-6 py-4 font-semibold">Type</th>
                  <th className="px-6 py-4 font-semibold">Joined</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {users.map((u) => (
                  <tr
                    key={u.user_id}
                    onClick={() => handleRowClick(u.user_id)}
                    className="hover:bg-slate-700/50 cursor-pointer transition"
                  >
                    <td className="px-6 py-4 font-medium text-white whitespace-nowrap">
                      {u.full_name}
                    </td>
                    <td className="px-6 py-4 font-mono text-slate-300 text-xs">
                      {u.phone_number}
                    </td>
                    <td className="px-6 py-4 text-slate-400">
                      {u.email || <span className="text-slate-600 italic">None</span>}
                    </td>
                    <td className="px-6 py-4">{getUserTypeBadge(u.user_type)}</td>
                    <td className="px-6 py-4 text-slate-400 whitespace-nowrap">
                      {formatDate(u.created_at)}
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
            <span className="text-slate-200">{total}</span> users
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

      {/* User Detail Modal */}
      {(selectedUser || modalLoading || modalError) && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl max-w-lg w-full p-6 space-y-6 shadow-2xl relative">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-700/80 pb-4">
              <h3 className="text-lg font-bold text-white">User Profile Details</h3>
              <button
                onClick={() => {
                  setSelectedUser(null);
                  setModalError(null);
                }}
                className="text-slate-400 hover:text-white text-xl font-bold p-1 leading-none"
              >
                &times;
              </button>
            </div>

            {/* Modal Content */}
            {modalLoading ? (
              <div className="flex flex-col items-center justify-center py-8 space-y-3 text-slate-400">
                <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
                <span className="text-sm">Fetching user details...</span>
              </div>
            ) : modalError ? (
              <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm rounded-lg p-4">
                {modalError}
              </div>
            ) : selectedUser ? (
              <div className="space-y-4 text-sm text-slate-300">
                {/* User Attributes Grid */}
                <div className="grid grid-cols-2 gap-4 bg-slate-900/60 p-4 rounded-lg border border-slate-700/50">
                  <div>
                    <span className="text-xs uppercase font-semibold text-slate-400 block">Full Name</span>
                    <span className="text-white font-medium">{selectedUser.full_name}</span>
                  </div>
                  <div>
                    <span className="text-xs uppercase font-semibold text-slate-400 block">Role</span>
                    {getUserTypeBadge(selectedUser.user_type)}
                  </div>
                  <div>
                    <span className="text-xs uppercase font-semibold text-slate-400 block">Phone</span>
                    <span className="font-mono text-slate-200">{selectedUser.phone_number}</span>
                  </div>
                  <div>
                    <span className="text-xs uppercase font-semibold text-slate-400 block">Email</span>
                    <span>{selectedUser.email || 'N/A'}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-xs uppercase font-semibold text-slate-400 block">User ID</span>
                    <span className="font-mono text-xs text-slate-400 break-all">{selectedUser.user_id}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-xs uppercase font-semibold text-slate-400 block">Joined Date</span>
                    <span>{formatDate(selectedUser.created_at)}</span>
                  </div>
                </div>

                {/* Service Profiles Section for Providers */}
                {selectedUser.user_type.toLowerCase() === 'provider' && (
                  <div className="space-y-3 pt-2">
                    <h4 className="font-bold text-slate-200 text-sm flex items-center justify-between">
                      <span>Service Profiles ({selectedUser.profiles?.length || 0})</span>
                    </h4>
                    {selectedUser.profiles && selectedUser.profiles.length > 0 ? (
                      <div className="space-y-3 max-h-48 overflow-y-auto pr-1">
                        {selectedUser.profiles.map((p) => (
                          <div
                            key={p.profile_id}
                            className="bg-slate-900/80 p-3 rounded-lg border border-slate-700/80 space-y-1 text-xs"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-semibold text-indigo-300 text-sm">{p.title}</span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  p.is_active
                                    ? 'bg-emerald-950 text-emerald-300 border border-emerald-800'
                                    : 'bg-slate-800 text-slate-400'
                                }`}
                              >
                                {p.is_active ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <p className="text-slate-400 line-clamp-2">{p.description}</p>
                            <div className="flex items-center justify-between text-slate-300 pt-1 border-t border-slate-800">
                              <span>Exp: {p.experience_years} yrs</span>
                              <span>
                                {p.hourly_rate ? `₹${p.hourly_rate}/hr` : p.fixed_rate ? `₹${p.fixed_rate} fixed` : 'N/A'}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 italic bg-slate-900/40 p-3 rounded text-center">
                        No service profiles configured for this provider yet.
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : null}

            {/* Modal Footer */}
            <div className="flex justify-end pt-2">
              <button
                onClick={() => setSelectedUser(null)}
                className="bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold px-4 py-2 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
