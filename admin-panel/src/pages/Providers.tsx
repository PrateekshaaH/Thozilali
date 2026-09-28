import React, { useState, useEffect, useCallback } from 'react';
import { Star } from 'lucide-react';
import axiosClient from '../api/axiosClient';

interface CategoryItem {
  category_id: string;
  category_name: string;
  category_type: string;
}

interface AdminProviderItem {
  profile_id: string;
  provider_id: string;
  provider_name: string;
  provider_phone: string;
  category_name: string;
  title: string;
  description: string;
  hourly_rate: number | null;
  fixed_rate: number | null;
  experience_years: number;
  is_active: boolean;
  average_rating: number;
  total_reviews: number;
}

export const Providers: React.FC = () => {
  const [providers, setProviders] = useState<AdminProviderItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination & Filtering state
  const [skip, setSkip] = useState<number>(0);
  const [limit] = useState<number>(10);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [selectedActiveStatus, setSelectedActiveStatus] = useState<string>(''); // '', 'true', 'false'
  const [selectedSortBy, setSelectedSortBy] = useState<string>('name'); // 'name', 'rating_desc', 'rating_asc'

  // Row-level action loading state
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const fetchCategories = async () => {
    try {
      const response = await axiosClient.get('/categories');
      setCategories(response.data || []);
    } catch (err) {
      console.error('Failed to fetch categories for filter:', err);
    }
  };

  const fetchProviders = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params: Record<string, any> = { skip, limit };
      if (selectedCategoryId) {
        params.category_id = selectedCategoryId;
      }
      if (selectedActiveStatus !== '') {
        params.is_active = selectedActiveStatus === 'true';
      }
      if (selectedSortBy) {
        params.sort_by = selectedSortBy;
      }
      const response = await axiosClient.get('/admin/providers', { params });
      setProviders(response.data.providers || []);
      setTotal(response.data.total || 0);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch providers. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [skip, limit, selectedCategoryId, selectedActiveStatus, selectedSortBy]);

  useEffect(() => {
    fetchCategories();
  }, []);

  useEffect(() => {
    fetchProviders();
  }, [fetchProviders]);

  const handleCategoryFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedCategoryId(e.target.value);
    setSkip(0);
  };

  const handleStatusFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedActiveStatus(e.target.value);
    setSkip(0);
  };

  const handleSortFilterChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedSortBy(e.target.value);
    setSkip(0);
  };

  const handleToggleActive = async (profileId: string, currentActive: boolean) => {
    setTogglingId(profileId);
    setError(null);

    try {
      const response = await axiosClient.patch(
        `/admin/providers/${profileId}/toggle-active`
      );
      const updatedProfile = response.data;

      // Optimistically update provider state
      setProviders((prev) =>
        prev.map((p) =>
          p.profile_id === profileId
            ? { ...p, is_active: updatedProfile.is_active }
            : p
        )
      );
    } catch (err: any) {
      setError(
        err.response?.data?.detail ||
          `Failed to ${currentActive ? 'deactivate' : 'activate'} provider listing.`
      );
    } finally {
      setTogglingId(null);
    }
  };

  const formatRate = (hourly: number | null, fixed: number | null) => {
    if (hourly != null) {
      return `₹${hourly}/hr`;
    }
    if (fixed != null) {
      return `₹${fixed} fixed`;
    }
    return 'N/A';
  };

  const getRatingColor = (rating: number) => {
    if (rating >= 4.0) return 'text-emerald-400';
    if (rating >= 3.0) return 'text-amber-400';
    return 'text-red-400';
  };

  const startCount = total > 0 ? skip + 1 : 0;
  const endCount = Math.min(skip + limit, total);

  return (
    <div className="space-y-6">
      {/* Header & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Providers Management</h1>
          <p className="text-sm text-slate-400 mt-1">
            Review service provider profiles, rates, ratings, and toggle active listing status.
          </p>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Category Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Category:
            </label>
            <select
              value={selectedCategoryId}
              onChange={handleCategoryFilterChange}
              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.category_name}
                </option>
              ))}
            </select>
          </div>

          {/* Active Status Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Status:
            </label>
            <select
              value={selectedActiveStatus}
              onChange={handleStatusFilterChange}
              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="">All Statuses</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>

          {/* Sort By Filter */}
          <div className="flex items-center space-x-2">
            <label className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Sort by:
            </label>
            <select
              value={selectedSortBy}
              onChange={handleSortFilterChange}
              className="bg-slate-800 border border-slate-700 text-slate-200 text-xs rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            >
              <option value="name">Name (A-Z)</option>
              <option value="rating_desc">Highest Rated</option>
              <option value="rating_asc">Lowest Rated</option>
            </select>
          </div>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm rounded-xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={fetchProviders}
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
            <span className="text-sm font-medium">Loading service providers...</span>
          </div>
        ) : providers.length === 0 ? (
          <div className="p-12 text-center text-slate-400">
            No provider profiles found matching the selected filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-900/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/80">
                <tr>
                  <th className="px-6 py-4 font-semibold">Provider</th>
                  <th className="px-6 py-4 font-semibold">Category</th>
                  <th className="px-6 py-4 font-semibold">Service Title</th>
                  <th className="px-6 py-4 font-semibold">Rate</th>
                  <th className="px-6 py-4 font-semibold">Experience</th>
                  <th className="px-6 py-4 font-semibold">Rating</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                  <th className="px-6 py-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {providers.map((p) => (
                  <tr key={p.profile_id} className="hover:bg-slate-700/40 transition">
                    {/* Provider Name & Phone */}
                    <td className="px-6 py-4">
                      <div className="font-medium text-white">{p.provider_name}</div>
                      <div className="font-mono text-xs text-slate-400">{p.provider_phone}</div>
                    </td>

                    {/* Category */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-block px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-indigo-300 font-mono">
                        {p.category_name}
                      </span>
                    </td>

                    {/* Service Title */}
                    <td className="px-6 py-4 max-w-xs">
                      <div className="font-medium text-slate-200 truncate">{p.title}</div>
                      <div className="text-xs text-slate-400 line-clamp-1 truncate">
                        {p.description}
                      </div>
                    </td>

                    {/* Rate */}
                    <td className="px-6 py-4 font-semibold text-emerald-400 whitespace-nowrap">
                      {formatRate(p.hourly_rate, p.fixed_rate)}
                    </td>

                    {/* Experience */}
                    <td className="px-6 py-4 text-slate-300 whitespace-nowrap">
                      {p.experience_years} {p.experience_years === 1 ? 'year' : 'years'}
                    </td>

                    {/* Rating */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      {p.total_reviews > 0 ? (
                        <div className="flex items-center space-x-1">
                          <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                          <span className={`font-semibold text-sm ${getRatingColor(p.average_rating)}`}>
                            {p.average_rating.toFixed(1)}
                          </span>
                          <span className="text-xs text-slate-400">({p.total_reviews})</span>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500 italic">No reviews yet</span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="px-6 py-4 whitespace-nowrap">
                      {p.is_active ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-950 text-emerald-300 border border-emerald-800">
                          Active
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-800 text-slate-400 border border-slate-700">
                          Inactive
                        </span>
                      )}
                    </td>

                    {/* Toggle Action Button */}
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <button
                        disabled={togglingId === p.profile_id}
                        onClick={() => handleToggleActive(p.profile_id, p.is_active)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition disabled:opacity-50 ${
                          p.is_active
                            ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                            : 'bg-emerald-950 hover:bg-emerald-900 text-emerald-300 border-emerald-800'
                        }`}
                      >
                        {togglingId === p.profile_id ? (
                          <span className="flex items-center space-x-1">
                            <span className="w-3 h-3 border-2 border-current border-t-transparent rounded-full animate-spin"></span>
                            <span>Updating...</span>
                          </span>
                        ) : p.is_active ? (
                          'Deactivate'
                        ) : (
                          'Activate'
                        )}
                      </button>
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
            <span className="text-slate-200">{total}</span> providers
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

