import React, { useState, useEffect } from 'react';
import { Plus, Edit2, Trash2, X, Grid } from 'lucide-react';
import axiosClient from '../api/axiosClient';
import { TableSkeleton } from '../components/TableSkeleton';
import { EmptyState } from '../components/EmptyState';
import { useToast } from '../components/Toast';

interface CategoryItem {
  category_id: string;
  category_name: string;
  category_type: string;
}

export const Categories: React.FC = () => {
  const { showToast } = useToast();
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
  const [categoryToDelete, setCategoryToDelete] = useState<CategoryItem | null>(null);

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
        showToast(`Category "${nameInput.trim()}" updated successfully!`, 'success');
      } else {
        // POST create
        await axiosClient.post('/categories', {
          category_name: nameInput.trim(),
          category_type: typeInput.trim(),
        });
        showToast(`Category "${nameInput.trim()}" created successfully!`, 'success');
      }

      await fetchCategories();
      closeModal();
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || 'Failed to save category.';
      setModalError(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setModalLoading(false);
    }
  };

  const confirmDeleteCategory = async () => {
    if (!categoryToDelete) return;
    const cat = categoryToDelete;
    setDeletingId(cat.category_id);
    setError(null);

    try {
      await axiosClient.delete(`/categories/${cat.category_id}`);
      showToast(`Category "${cat.category_name}" deleted successfully!`, 'success');
      setCategoryToDelete(null);
      await fetchCategories();
    } catch (err: any) {
      const errMsg = err.response?.data?.detail || `Failed to delete category "${cat.category_name}".`;
      setError(errMsg);
      showToast(errMsg, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-[#1A1412] tracking-tight">
            Categories Management
          </h1>
          <p className="text-sm text-[#6B5D56] mt-1">
            Manage service categories and sector classifications.
          </p>
        </div>

        <button
          onClick={openAddModal}
          className="inline-flex items-center justify-center space-x-2 bg-[#7A1F3D] hover:bg-[#5E1730] text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow-md shadow-[#7A1F3D]/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add Category</span>
        </button>
      </div>

      {/* Global Error Banner */}
      {error && (
        <div className="bg-[#FDE8E8] border border-[#F8B4B4] text-[#9B2C2C] text-sm rounded-2xl p-4 flex justify-between items-center">
          <span>{error}</span>
          <button
            onClick={() => setError(null)}
            className="text-xs bg-[#9B2C2C] hover:bg-[#782323] px-3 py-1.5 rounded-xl font-medium text-white transition cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Categories Table / Card */}
      <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl overflow-hidden shadow-sm">
        {loading ? (
          <TableSkeleton rows={5} cols={3} />
        ) : categories.length === 0 ? (
          <EmptyState
            title="No categories found"
            message="Get started by creating your first service category for service providers."
            icon={Grid}
            actionLabel="Add Category"
            onAction={openAddModal}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[#1A1412]">
              <thead className="bg-[#F5EFE0] text-xs uppercase tracking-wider text-[#6B5D56] border-b border-[#E8DFD3]">
                <tr>
                  <th className="px-6 py-4 font-semibold">Category Name</th>
                  <th className="px-6 py-4 font-semibold">Category Type</th>
                  <th className="px-6 py-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DFD3]/60">
                {categories.map((cat) => (
                  <tr key={cat.category_id} className="hover:bg-[#FFFCEF] transition">
                    <td className="px-6 py-4 font-semibold text-[#1A1412] whitespace-nowrap">
                      {cat.category_name}
                    </td>
                    <td className="px-6 py-4 text-[#6B5D56]">
                      <span className="inline-block px-2.5 py-1 rounded-lg bg-[#F9EBEF] text-[#7A1F3D] border border-[#E8C4D0] text-xs font-semibold font-mono">
                        {cat.category_type}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => openEditModal(cat)}
                        className="inline-flex items-center space-x-1 text-xs bg-[#FFFCEF] hover:bg-[#FFF8E7] text-[#1A1412] border border-[#E8DFD3] px-3 py-1.5 rounded-xl font-semibold transition cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        disabled={deletingId === cat.category_id}
                        onClick={() => setCategoryToDelete(cat)}
                        className="inline-flex items-center space-x-1 text-xs bg-[#FDE8E8] hover:bg-[#F8B4B4]/40 text-[#9B2C2C] border border-[#F8B4B4] px-3 py-1.5 rounded-xl font-semibold disabled:opacity-50 transition cursor-pointer"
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
        <div className="fixed inset-0 z-50 bg-[#1A1412]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl max-w-md w-full p-6 space-y-5 shadow-2xl relative">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-[#E8DFD3] pb-4">
              <h3 className="text-lg font-serif font-bold text-[#1A1412]">
                {editingCategory ? 'Edit Category' : 'Add New Category'}
              </h3>
              <button
                onClick={closeModal}
                className="text-[#6B5D56] hover:text-[#1A1412] transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Error Alert */}
            {modalError && (
              <div className="bg-[#FDE8E8] border border-[#F8B4B4] text-[#9B2C2C] text-xs rounded-xl p-3">
                {modalError}
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#6B5D56] uppercase tracking-wider mb-1.5">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Plumbing, Electrical, Cleaning"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl px-4 py-2.5 text-sm text-[#1A1412] placeholder-[#A0938C] focus:outline-none focus:ring-2 focus:ring-[#7A1F3D] focus:border-transparent transition"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#6B5D56] uppercase tracking-wider mb-1.5">
                  Category Type / Sector
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. home_maintenance, personal_care"
                  value={typeInput}
                  onChange={(e) => setTypeInput(e.target.value)}
                  className="w-full bg-[#FFFCEF] border border-[#E8DFD3] rounded-xl px-4 py-2.5 text-sm text-[#1A1412] placeholder-[#A0938C] focus:outline-none focus:ring-2 focus:ring-[#7A1F3D] focus:border-transparent transition"
                />
              </div>

              {/* Actions */}
              <div className="flex justify-end space-x-3 pt-3 border-t border-[#E8DFD3]">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-[#6B5D56] hover:bg-[#FFFCEF] hover:text-[#1A1412] transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalLoading}
                  className="px-4 py-2 bg-[#7A1F3D] hover:bg-[#5E1730] text-white text-xs font-semibold rounded-xl shadow-md shadow-[#7A1F3D]/20 disabled:opacity-50 transition cursor-pointer"
                >
                  {modalLoading ? 'Saving...' : 'Save Category'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal (Replaces window.confirm) */}
      {categoryToDelete && (
        <div className="fixed inset-0 z-50 bg-[#1A1412]/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#FFF8E7] border border-[#E8DFD3] rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl relative text-center">
            <div className="w-12 h-12 rounded-full bg-[#FDE8E8] text-[#9B2C2C] border border-[#F8B4B4] flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-serif font-bold text-[#1A1412]">Delete Category</h3>
              <p className="text-xs text-[#6B5D56]">
                Are you sure you want to delete <strong className="text-[#1A1412]">"{categoryToDelete.category_name}"</strong>? This action cannot be undone.
              </p>
            </div>
            <div className="flex justify-center space-x-3 pt-2">
              <button
                onClick={() => setCategoryToDelete(null)}
                className="px-4 py-2 bg-[#FFFCEF] hover:bg-[#FFF8E7] border border-[#E8DFD3] text-xs font-semibold text-[#1A1412] rounded-xl transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                disabled={deletingId === categoryToDelete.category_id}
                onClick={confirmDeleteCategory}
                className="px-4 py-2 bg-[#9B2C2C] hover:bg-[#782323] text-white text-xs font-semibold rounded-xl shadow-md disabled:opacity-50 transition cursor-pointer"
              >
                {deletingId === categoryToDelete.category_id ? 'Deleting...' : 'Delete Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
