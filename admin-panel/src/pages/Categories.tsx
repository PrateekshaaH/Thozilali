import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X } from 'lucide-react';
import axiosClient from '../api/axiosClient';

interface CategoryItem {
  category_id: string;
  category_name: string;
  category_type: string;
}

export const Categories: React.FC = () => {
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(null);
  const [nameInput, setNameInput] = useState<string>('');
  const [typeInput, setTypeInput] = useState<string>('');
  const [modalLoading, setModalLoading] = useState<boolean>(false);
  const [modalError, setModalError] = useState<string | null>(null);

  // Delete State
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchCategories = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await axiosClient.get('/categories');
      setCategories(response.data || []);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to fetch categories. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const openAddModal = () => {
    setEditingCategory(null);
    setNameInput('');
    setTypeInput('');
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (cat: CategoryItem) => {
    setEditingCategory(cat);
    setNameInput(cat.category_name);
    setTypeInput(cat.category_type);
    setModalError(null);
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingCategory(null);
    setNameInput('');
    setTypeInput('');
    setModalError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() || !typeInput.trim()) {
      setModalError('Please fill in both category name and category type.');
      return;
    }

    setModalLoading(true);
    setModalError(null);

    try {
      if (editingCategory) {
        // PUT update
        await axiosClient.put(`/categories/${editingCategory.category_id}`, {
          category_name: nameInput.trim(),
          category_type: typeInput.trim(),
        });
      } else {
        // POST create
        await axiosClient.post('/categories', {
          category_name: nameInput.trim(),
          category_type: typeInput.trim(),
        });
      }

      await fetchCategories();
      closeModal();
    } catch (err: any) {
      setModalError(err.response?.data?.detail || 'Failed to save category.');
    } finally {
      setModalLoading(false);
    }
  };

  const handleDelete = async (cat: CategoryItem) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete the category "${cat.category_name}"?`
    );
    if (!confirmDelete) return;

    setDeletingId(cat.category_id);
    setError(null);

    try {
      await axiosClient.delete(`/categories/${cat.category_id}`);
      await fetchCategories();
    } catch (err: any) {
      setError(
        err.response?.data?.detail || `Failed to delete category "${cat.category_name}".`
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Categories Management</h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage service categories and sector classifications.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center justify-center space-x-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold px-4 py-2.5 rounded-lg shadow-lg shadow-indigo-600/30 transition"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Global Error Banner (e.g. for delete rejection or fetch errors) */}
      {error && (
        <div className="bg-red-950/60 border border-red-800 text-red-300 text-sm rounded-xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="text-xs bg-red-900 hover:bg-red-800 px-3 py-1.5 rounded-md font-medium text-white transition"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Categories Table / Card */}
      <div className="bg-slate-800/80 border border-slate-700/80 rounded-xl overflow-hidden shadow-xl">
        {loading ? (
          <div className="flex flex-col items-center justify-center p-12 space-y-3 text-slate-400">
            <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-sm font-medium">Loading categories...</span>
          </div>
        ) : categories.length === 0 ? (
          <div className="p-12 text-center text-slate-400 space-y-3">
            <p>No categories found.</p>
            <button
              onClick={openAddModal}
              className="text-xs bg-indigo-600 hover:bg-indigo-500 text-white font-semibold px-3 py-2 rounded-lg transition"
            >
              Add One to Get Started
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-300">
              <thead className="bg-slate-900/80 text-xs uppercase tracking-wider text-slate-400 border-b border-slate-700/80">
                <tr>
                  <th className="px-6 py-4 font-semibold">Category Name</th>
                  <th className="px-6 py-4 font-semibold">Category Type</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/50">
                {categories.map((cat) => (
                  <tr key={cat.category_id} className="hover:bg-slate-700/40 transition">
                    <td className="px-6 py-4 font-semibold text-white whitespace-nowrap">
                      {cat.category_name}
                    </td>
                    <td className="px-6 py-4 text-slate-300">
                      <span className="inline-block px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-xs text-indigo-300 font-mono">
                        {cat.category_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => openEditModal(cat)}
                        className="inline-flex items-center space-x-1 text-xs bg-slate-700 hover:bg-slate-600 text-slate-200 px-3 py-1.5 rounded-lg transition"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        disabled={deletingId === cat.category_id}
                        onClick={() => handleDelete(cat)}
                        className="inline-flex items-center space-x-1 text-xs bg-red-950/60 hover:bg-red-900 text-red-300 border border-red-800/80 px-3 py-1.5 rounded-lg disabled:opacity-50 transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{deletingId === cat.category_id ? 'Deleting...' : 'Delete'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Category Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-700/80 pb-4">
              <h3 className="text-lg font-bold text-white">
                {editingCategory ? 'Edit Category' : 'Add New Category'}
              </h3>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Error Alert */}
            {modalError && (
              <div className="bg-red-950/60 border border-red-800 text-red-300 text-xs rounded-lg p-3">
                {modalError}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Plumbing, Electrical, Cleaning"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 uppercase tracking-wider mb-1.5">
                  Category Type / Sector
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. home_maintenance, personal_care"
                  value={typeInput}
                  onChange={(e) => setTypeInput(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end space-x-3 pt-3 border-t border-slate-700/80">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-400 hover:bg-slate-700 hover:text-slate-200 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-600/30 disabled:opacity-50 transition"
                >
                  {modalLoading ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
