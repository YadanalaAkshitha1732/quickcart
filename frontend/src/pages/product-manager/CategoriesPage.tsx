import { useState, useMemo } from 'react';
import { useProductManagerCategories, useProductManagerCategoryProducts } from '../../hooks/useApi';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Select, SelectOption, Modal, ConfirmDialog } from '../../components/ui';
import {
  Search, Filter, Plus, Edit2, Trash2, Tag, ChevronLeft, ChevronRight,
  Eye, Loader2, Check, X, ArrowUpDown, Image, Download, Upload
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime } from '../../utils/format';

type Category = {
  name: string;
  product_count: number;
  active_count: number;
  subcategories: Subcategory[];
};

type Subcategory = {
  name: string;
  product_count: number;
  active_count: number;
};

type CategoryProduct = {
  id: string;
  sku: string;
  barcode: string;
  name: string;
  description: string | null;
  unit: string;
  tax_category: string;
  tax_rate: number;
  image_url: string | null;
  status: string;
  category: string | null;
  subcategory: string | null;
  brand: string | null;
  created_at: string;
  updated_at: string;
};

export function CategoriesPage() {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(null);
  const [viewingCategory, setViewingCategory] = useState<Category | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });
  const [selectedCategoryForProducts, setSelectedCategoryForProducts] = useState<string | null>(null);

  const { data: categoriesData, isLoading, refetch } = useProductManagerCategories();

  // Fetch products for a specific category when viewing
  const { data: categoryProductsData } = useProductManagerCategoryProducts(
    selectedCategoryForProducts || '',
    { page, page_size: pageSize, status: statusFilter !== 'all' ? statusFilter : undefined }
  );

  const categories = categoriesData?.data || [];

  const filteredCategories = useMemo(() => {
    let items = [...categories];

    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(category =>
        category.name.toLowerCase().includes(searchLower)
      );
    }

    if (statusFilter !== 'all') {
      items = items.filter(category => {
        const isActive = category.active_count > 0;
        return isActive === (statusFilter === 'active');
      });
    }

    // Sort
    items.sort((a, b) => {
      let aVal: any, bVal: any;
      if (sortConfig.key === 'name') {
        aVal = a.name;
        bVal = b.name;
      } else if (sortConfig.key === 'product_count') {
        aVal = a.product_count;
        bVal = b.product_count;
      } else if (sortConfig.key === 'is_active') {
        aVal = a.active_count > 0;
        bVal = b.active_count > 0;
      } else if (sortConfig.key === 'updated_at') {
        // Categories don't have updated_at from backend, use name as fallback
        aVal = a.name;
        bVal = b.name;
      } else {
        return 0;
      }
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return items;
  }, [categories, search, statusFilter, sortConfig]);

  const handleRequestSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const handleCreateCategory = async (categoryData: any) => {
    // Backend doesn't have a dedicated category create endpoint yet
    // Categories are derived from product data
    showToast({ type: 'info', title: 'Info', message: 'Categories are automatically created when products are added with a category name.' });
    setShowCreateModal(false);
  };

  const handleUpdateCategory = (categoryId: string, categoryData: any) => {
    showToast({ type: 'info', title: 'Info', message: 'Categories cannot be updated directly. Update products to change category details.' });
    setEditingCategory(null);
  };

  const handleDeleteCategory = (category: Category) => {
    setDeletingCategory(category);
  };

  const confirmDeleteCategory = () => {
    showToast({ type: 'info', title: 'Info', message: 'Categories cannot be deleted directly. They will be removed when all products in that category are deleted or reassigned.' });
    setDeletingCategory(null);
  };

  const handleViewCategoryProducts = (categoryName: string) => {
    setSelectedCategoryForProducts(categoryName);
  };

  const totalPages = categoryProductsData?.total_pages || 1;
  const totalItems = categoryProductsData?.total || 0;
  const categoryProducts = categoryProductsData?.items || [];

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Tag className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Categories
          </h1>
          <p className="text-surface-500">Manage product categories and organization</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} disabled>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Category
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Categories" value={categories.length} icon={Tag} color="primary" />
        <StatCard title="Active" value={categories.filter((c: Category) => c.active_count > 0).length} icon={Check} color="success" />
        <StatCard title="Inactive" value={categories.filter((c: Category) => c.active_count === 0).length} icon={X} color="danger" />
        <StatCard title="Total Products" value={categories.reduce((sum: number, c: Category) => sum + c.product_count, 0)} icon={Tag} color="blue" />
      </div>

      {/* Filters */}
      <Card padding="md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="w-5 h-5 text-surface-600" aria-hidden="true" />
            Filters
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" aria-hidden="true" />
              <Input
                label="Search"
                placeholder="Search by category name..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-10"
              />
            </div>
            <div>
              <Select
                label="Status"
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Status</SelectOption>
                <SelectOption value="active">Active</SelectOption>
                <SelectOption value="inactive">Inactive</SelectOption>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Categories Table */}
      <Card padding="none" className="overflow-hidden">
        {filteredCategories.length === 0 && !isLoading ? (
          <div className="p-12 text-center">
            <Tag className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-medium text-surface-900 mb-2">No categories found</h3>
            <p className="text-surface-500">Try adjusting your filters</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                        onClick={() => handleRequestSort('name')}>
                      <div className="flex items-center gap-1">
                        Name
                        <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                        onClick={() => handleRequestSort('product_count')}>
                      <div className="flex items-center gap-1">
                        Products
                        <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                        onClick={() => handleRequestSort('is_active')}>
                      <div className="flex items-center gap-1">
                        Status
                        <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                      </div>
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">
                      Subcategories
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {filteredCategories.map((category, index) => (
                    <tr key={category.name || index} className="hover:bg-surface-50">
                      <td className="px-6 py-4 font-medium text-surface-900">{category.name}</td>
                      <td className="px-6 py-4 text-sm text-surface-600">
                        <span className="font-mono font-medium">{category.product_count}</span> total ({category.active_count} active)
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={category.active_count > 0 ? 'success' : 'danger'}>
                          {category.active_count > 0 ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-600">
                        {category.subcategories.length > 0 ? (
                          category.subcategories.map((sub: Subcategory, i: number) => (
                            <span key={sub.name} className="inline-block mr-2">
                              {sub.name} <span className="text-xs text-surface-400">({sub.product_count})</span>
                            </span>
                          ))
                        ) : (
                          <span className="text-surface-400">None</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => handleViewCategoryProducts(category.name)}>
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditingCategory(category)} disabled>
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteCategory(category)} disabled className="text-red-600 hover:bg-red-50 opacity-50">
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination - only show if we're viewing category products */}
            {selectedCategoryForProducts && totalPages > 1 && (
              <div className="px-6 py-4 border-t border-surface-200 flex items-center justify-between">
                <div className="text-sm text-surface-600">
                  Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, totalItems)} of {totalItems} products
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </Button>
                  <span className="text-sm text-surface-600 px-2">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}

        {/* Category Products View */}
        {selectedCategoryForProducts && (
          <div className="border-t border-surface-200 p-4 bg-surface-50">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-surface-900">Products in "{selectedCategoryForProducts}"</h3>
              <Button variant="outline" size="sm" onClick={() => setSelectedCategoryForProducts(null)}>
                <X className="w-4 h-4" aria-hidden="true" />
                Close
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-surface-100 border-b border-surface-200">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Product</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">SKU / Barcode</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Subcategory</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Unit</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Tax</th>
                    <th className="px-4 py-2 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {categoryProducts.map((product: CategoryProduct, i: number) => (
                    <tr key={product.id || i} className="hover:bg-surface-100">
                      <td className="px-4 py-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-surface-200 flex items-center justify-center flex-shrink-0 overflow-hidden">
                            {product.image_url ? (
                              <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                            ) : (
                              <Tag className="w-4 h-4 text-surface-300" aria-hidden="true" />
                            )}
                          </div>
                          <span className="font-medium text-surface-900 text-sm">{product.name}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-xs">
                        <div className="space-y-1">
                          <span className="font-mono font-medium text-surface-900">{product.sku}</span>
                          <span className="font-mono text-xs text-surface-500">{product.barcode}</span>
                        </div>
                      </td>
                      <td className="px-4 py-2 text-sm text-surface-600">{product.subcategory || 'N/A'}</td>
                      <td className="px-4 py-2 text-sm text-surface-600">{product.unit}</td>
                      <td className="px-4 py-2 text-xs">
                        <Badge variant="gray" className="text-xs">{product.tax_category} ({product.tax_rate}%)</Badge>
                      </td>
                      <td className="px-4 py-2">
                        <Badge variant={product.status === 'active' ? 'success' : 'danger'}>
                          {product.status.charAt(0).toUpperCase() + product.status.slice(1)}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {categoryProducts.length === 0 && (
              <div className="p-8 text-center text-surface-500">No products in this category</div>
            )}
          </div>
        )}
      </Card>

      {/* Create Category Modal */}
      <CategoryModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateCategory}
        title="Create New Category"
        creating={false}
      />

      {/* Edit Category Modal */}
      {editingCategory && (
        <CategoryModal
          isOpen={true}
          onClose={() => setEditingCategory(null)}
          onSubmit={(data) => handleUpdateCategory(editingCategory.name, data)}
          title={`Edit ${editingCategory.name}`}
          initialData={editingCategory}
          updating={false}
        />
      )}

      {/* View Category Modal */}
      {viewingCategory && (
        <CategoryViewModal
          category={viewingCategory}
          isOpen={true}
          onClose={() => setViewingCategory(null)}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingCategory && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeletingCategory(null)}
          onConfirm={confirmDeleteCategory}
          title="Delete Category"
          message={`Are you sure you want to delete "${deletingCategory.name}"? This will also unassign all products in this category. Products without a category will not be visible to customers.`}
          confirmText="Delete Category"
          variant="danger"
        />
      )}
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: number; icon: any; color: 'primary' | 'success' | 'danger' | 'blue' }) {
  const colorClasses = {
    primary: 'bg-primary-100 text-primary-600',
    success: 'bg-green-100 text-green-600',
    danger: 'bg-red-100 text-red-600',
    blue: 'bg-blue-100 text-blue-600',
  };

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div>
        <p className="text-sm text-surface-500">{title}</p>
        <p className="text-2xl font-bold text-surface-900">{value.toLocaleString()}</p>
      </div>
    </Card>
  );
}

function CategoryModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  initialData,
  creating,
  updating
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  title: string;
  initialData?: Category;
  creating?: boolean;
  updating?: boolean;
}) {
  const [formData, setFormData] = useState({
    name: initialData?.name || '',
    is_active: (initialData?.active_count ?? 0) > 0,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Category name is required';
    if (formData.name.length > 100) newErrors.name = 'Name must be 100 characters or less';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  if (!isOpen) return null;

  const isLoading = creating || updating;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="md"
      showCloseButton
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-surface-700 mb-1">Category Name *</label>
          <Input
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            error={errors.name}
            placeholder="Fruits & Vegetables"
            maxLength={100}
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-surface-700 mb-1">Status</label>
          <Select
            value={formData.is_active.toString()}
            onChange={(e) => setFormData({ ...formData, is_active: e.target.value === 'true' })}
          >
            <SelectOption value="true">Active</SelectOption>
            <SelectOption value="false">Inactive</SelectOption>
          </Select>
          <p className="text-xs text-surface-500 mt-1">Inactive categories and their products will not be visible to customers</p>
        </div>

        <div className="flex gap-2 pt-4 border-t border-surface-200">
          <Button type="button" variant="outline" onClick={onClose} className="flex-1" disabled={isLoading}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Saving...
              </>
            ) : (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                {initialData ? 'Update Category' : 'Create Category'}
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function CategoryViewModal({
  category,
  isOpen,
  onClose
}: {
  category: Category;
  isOpen: boolean;
  onClose: () => void;
}) {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={category.name}
      size="md"
      showCloseButton
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-xl bg-primary-100 flex items-center justify-center shrink-0">
            <Tag className="w-8 h-8 text-primary-600" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-surface-900">{category.name}</h3>
            <Badge variant={category.active_count > 0 ? 'success' : 'danger'}>{category.active_count > 0 ? 'Active' : 'Inactive'}</Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-surface-200">
          <DetailRow label="Total Products" value={category.product_count.toString()} monospace />
          <DetailRow label="Active Products" value={category.active_count.toString()} monospace />
          <DetailRow label="Subcategories" value={category.subcategories.length.toString()} monospace />
        </div>

        {category.subcategories.length > 0 && (
          <div className="pt-4 border-t border-surface-200">
            <h4 className="font-medium text-surface-900 mb-2">Subcategories</h4>
            <div className="flex flex-wrap gap-2">
              {category.subcategories.map((sub: any) => (
                <Badge key={sub.name} variant="gray" className="text-sm">
                  {sub.name} <span className="font-mono">({sub.product_count})</span>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

function DetailRow({ label, value, monospace }: { label: string; value: string; monospace?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <span className="text-sm text-surface-500 sm:w-32 shrink-0">{label}</span>
      <span className={clsx('text-sm font-medium text-surface-900', monospace && 'font-mono')}>{value}</span>
    </div>
  );
}