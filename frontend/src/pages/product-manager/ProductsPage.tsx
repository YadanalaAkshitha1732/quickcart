import { useState, useMemo } from 'react';
import { useProductManagerProducts, useProductManagerProduct, useCreateProductManagerProduct, useUpdateProductManagerProduct, useDeleteProductManagerProduct, useProductManagerCategories } from '../../hooks/useApi';
import { useAuth } from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Textarea, Select, SelectOption, Modal, ConfirmDialog } from '../../components/ui';
import {
  Search, Filter, Plus, Edit2, Trash2, Package, Tag,
  ChevronLeft, ChevronRight, Eye, AlertCircle, CheckCircle,
  Loader2, Barcode, Image, Download, Upload, X, Check
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatCurrency } from '../../utils/format';

type Product = {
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

type Category = {
  name: string;
  product_count: number;
  active_count: number;
  subcategories: Array<{ name: string; product_count: number; active_count: number }>;
};

export function ProductsPage() {
  const { showToast } = useToast();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingProduct, setDeletingProduct] = useState<Product | null>(null);
  const [viewingProduct, setViewingProduct] = useState<Product | null>(null);

  const { data: productsData, isLoading, refetch } = useProductManagerProducts({
    page,
    page_size: pageSize,
    search: search || undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
    category: categoryFilter !== 'all' ? categoryFilter : undefined,
  });

  const { data: categoriesData } = useProductManagerCategories();

  const createProductMutation = useCreateProductManagerProduct();
  const updateProductMutation = useUpdateProductManagerProduct();
  const deleteProductMutation = useDeleteProductManagerProduct();

  const categories = categoriesData?.data || [];

  const filteredProducts = useMemo(() => {
    if (!productsData?.items) return [];
    let items = [...productsData.items];

    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(product =>
        product.name?.toLowerCase().includes(searchLower) ||
        product.sku?.toLowerCase().includes(searchLower) ||
        product.barcode?.toLowerCase().includes(searchLower)
      );
    }

    if (categoryFilter !== 'all') {
      items = items.filter(product => product.category === categoryFilter);
    }

    if (statusFilter !== 'all') {
      items = items.filter(product => product.status === statusFilter);
    }

    return items;
  }, [productsData, search, categoryFilter, statusFilter]);

  const handleCreateProduct = async (productData: any) => {
    try {
      await createProductMutation.mutateAsync(productData);
      showToast({ type: 'success', title: 'Product Created', message: `${productData.name} has been created` });
      setShowCreateModal(false);
      refetch();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed', message: error.response?.data?.detail || 'Could not create product' });
    }
  };

  const handleUpdateProduct = async (productId: string, productData: any) => {
    try {
      await updateProductMutation.mutateAsync({ productId, data: productData });
      showToast({ type: 'success', title: 'Product Updated', message: `${productData.name} has been updated` });
      setEditingProduct(null);
      refetch();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed', message: error.response?.data?.detail || 'Could not update product' });
    }
  };

  const handleDeleteProduct = (product: Product) => {
    setDeletingProduct(product);
  };

  const confirmDeleteProduct = () => {
    if (deletingProduct) {
      deleteProductMutation.mutate(deletingProduct.id, {
        onSuccess: () => {
          showToast({ type: 'success', title: 'Product Deleted', message: `${deletingProduct.name} has been deleted` });
          setDeletingProduct(null);
          refetch();
        },
        onError: (error: any) => {
          showToast({ type: 'error', title: 'Failed', message: error.response?.data?.detail || 'Could not delete product' });
          setDeletingProduct(null);
        },
      });
    }
  };

  const totalPages = productsData?.total_pages || 1;
  const totalItems = productsData?.total || 0;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Package className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Product Management
          </h1>
          <p className="text-surface-500">Manage product catalog, pricing, and availability</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add Product
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Products" value={totalItems} icon={Package} color="primary" />
        <StatCard title="Active" value={productsData?.items?.filter((p: Product) => p.status === 'active').length || 0} icon={CheckCircle} color="success" />
        <StatCard title="Inactive" value={productsData?.items?.filter((p: Product) => p.status !== 'active').length || 0} icon={X} color="danger" />
        <StatCard title="Categories" value={categories.length} icon={Tag} color="blue" />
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" aria-hidden="true" />
              <Input
                label="Search"
                placeholder="Search by name, SKU, or barcode..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                className="pl-10"
              />
            </div>
            <div>
              <Select
                label="Category"
                value={categoryFilter}
                onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}
              >
                <SelectOption value="all">All Categories</SelectOption>
                {categories.map((cat: Category) => (
                  <SelectOption key={cat.name} value={cat.name}>{cat.name} ({cat.product_count})</SelectOption>
                ))}
              </Select>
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
                <SelectOption value="discontinued">Discontinued</SelectOption>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Products Table */}
      <Card padding="none" className="overflow-hidden">
        {filteredProducts.length === 0 && !isLoading ? (
          <div className="p-12 text-center">
            <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
            <h3 className="text-lg font-medium text-surface-900 mb-2">No products found</h3>
            <p className="text-surface-500">Try adjusting your filters or add a new product</p>
            <Button onClick={() => setShowCreateModal(true)} className="mt-4">
              <Plus className="w-4 h-4" aria-hidden="true" />
              Add Product
            </Button>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full" role="table">
                <thead className="bg-surface-50 border-b border-surface-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Product</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">SKU / Barcode</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Category</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Unit</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Tax</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Updated</th>
                    <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-200">
                  {filteredProducts.map((product, index) => (
                    <tr key={product.id || index} className="hover:bg-surface-50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 rounded-lg bg-surface-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
                            {product.image_url ? (
                              <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
                            ) : (
                              <Package className="w-6 h-6 text-surface-300" aria-hidden="true" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium text-surface-900">{product.name}</p>
                            <p className="text-xs text-surface-500 truncate max-w-xs">{product.description || 'No description'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm">
                        <div className="space-y-1">
                          <span className="font-mono font-medium text-surface-900">{product.sku}</span>
                          <span className="font-mono text-xs text-surface-500">{product.barcode}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-600">
                        {product.category || 'Uncategorized'}
                        {product.subcategory && <span className="text-xs text-surface-400 ml-1">/ {product.subcategory}</span>}
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-600">{product.unit}</td>
                      <td className="px-6 py-4 text-sm">
                        <Badge variant="gray" className="text-xs">{product.tax_category} ({product.tax_rate}%)</Badge>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={product.status === 'active' ? 'success' : product.status === 'inactive' ? 'danger' : 'warning'}>
                          {product.status.charAt(0).toUpperCase() + product.status.slice(1)}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-sm text-surface-500">{product.updated_at ? formatDateTime(product.updated_at).split(' ')[0] : 'N/A'}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-1">
                          <Button variant="ghost" size="sm" onClick={() => setViewingProduct(product)}>
                            <Eye className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => setEditingProduct(product)}>
                            <Edit2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleDeleteProduct(product)} className="text-red-600 hover:bg-red-50">
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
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
      </Card>

      {/* Create Product Modal */}
      <ProductModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSubmit={handleCreateProduct}
        title="Create New Product"
        categories={categories}
        creating={createProductMutation.isPending}
      />

      {/* Edit Product Modal */}
      {editingProduct && (
        <ProductModal
          isOpen={true}
          onClose={() => setEditingProduct(null)}
          onSubmit={(data) => handleUpdateProduct(editingProduct.id, data)}
          title={`Edit ${editingProduct.name}`}
          initialData={editingProduct}
          categories={categories}
          updating={updateProductMutation.isPending}
        />
      )}

      {/* View Product Modal */}
      {viewingProduct && (
        <ProductViewModal
          product={viewingProduct}
          isOpen={true}
          onClose={() => setViewingProduct(null)}
          categories={categories}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingProduct && (
        <ConfirmDialog
          isOpen={true}
          onClose={() => setDeletingProduct(null)}
          onConfirm={confirmDeleteProduct}
          title="Delete Product"
          message={`Are you sure you want to delete "${deletingProduct.name}" (${deletingProduct.sku})? This will also remove it from all store inventories.`}
          confirmText="Delete Product"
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

function ProductModal({
  isOpen,
  onClose,
  onSubmit,
  title,
  initialData,
  categories,
  creating,
  updating
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  title: string;
  initialData?: Product;
  categories: Category[];
  creating?: boolean;
  updating?: boolean;
}) {
  const [formData, setFormData] = useState({
    sku: initialData?.sku || '',
    barcode: initialData?.barcode || '',
    name: initialData?.name || '',
    description: initialData?.description || '',
    unit: initialData?.unit || 'pcs',
    tax_category: initialData?.tax_category || 'standard',
    image_url: initialData?.image_url || '',
    status: initialData?.status || 'active',
    category: initialData?.category || '',
    subcategory: initialData?.subcategory || '',
    brand: initialData?.brand || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.sku.trim()) newErrors.sku = 'SKU is required';
    if (!formData.barcode.trim()) newErrors.barcode = 'Barcode is required';
    else if (!/^\d{8,14}$/.test(formData.barcode)) newErrors.barcode = 'Barcode must be 8-14 digits';
    if (!formData.name.trim()) newErrors.name = 'Product name is required';
    if (!formData.unit.trim()) newErrors.unit = 'Unit is required';
    if (!formData.tax_category) newErrors.tax_category = 'Tax category is required';
    if (!formData.category) newErrors.category = 'Category is required';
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

  // Get unique subcategories for selected category
  const selectedCategory = categories.find(c => c.name === formData.category);
  const subcategories = selectedCategory?.subcategories.map(s => s.name) || [];

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      size="lg"
      showCloseButton
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">SKU *</label>
            <Input
              value={formData.sku}
              onChange={(e) => setFormData({ ...formData, sku: e.target.value.toUpperCase() })}
              error={errors.sku}
              placeholder="GRO001"
              disabled={!!initialData}
            />
            {initialData && <p className="text-xs text-surface-500 mt-1">SKU cannot be changed after creation</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Barcode *</label>
            <Input
              value={formData.barcode}
              onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
              error={errors.barcode}
              placeholder="8901234567890"
              icon={<Barcode className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-sm font-medium text-surface-700 mb-1">Product Name *</label>
            <Input
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              error={errors.name}
              placeholder="Organic Apples"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-sm font-medium text-surface-700 mb-1">Description</label>
            <Textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Fresh organic apples, 1kg pack"
              rows={3}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Brand</label>
            <Input
              value={formData.brand}
              onChange={(e) => setFormData({ ...formData, brand: e.target.value })}
              placeholder="Nature's Best"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Unit *</label>
            <Select
              value={formData.unit}
              onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
              error={errors.unit}
            >
              <SelectOption value="pcs">Piece (pcs)</SelectOption>
              <SelectOption value="kg">Kilogram (kg)</SelectOption>
              <SelectOption value="g">Gram (g)</SelectOption>
              <SelectOption value="l">Liter (l)</SelectOption>
              <SelectOption value="ml">Milliliter (ml)</SelectOption>
              <SelectOption value="m">Meter (m)</SelectOption>
              <SelectOption value="cm">Centimeter (cm)</SelectOption>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Category *</label>
            <Select
              value={formData.category}
              onChange={(e) => { setFormData({ ...formData, category: e.target.value, subcategory: '' }); }}
              error={errors.category}
            >
              <SelectOption value="">Select Category</SelectOption>
              {categories.map((cat: Category) => (
                <SelectOption key={cat.name} value={cat.name}>{cat.name}</SelectOption>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Subcategory</label>
            <Select
              value={formData.subcategory}
              onChange={(e) => setFormData({ ...formData, subcategory: e.target.value })}
            >
              <SelectOption value="">Select Subcategory</SelectOption>
              {subcategories.map((subcat: string) => (
                <SelectOption key={subcat} value={subcat}>{subcat}</SelectOption>
              ))}
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Tax Category *</label>
            <Select
              value={formData.tax_category}
              onChange={(e) => setFormData({ ...formData, tax_category: e.target.value })}
              error={errors.tax_category}
            >
              <SelectOption value="exempt">GST 0% (Exempt)</SelectOption>
              <SelectOption value="essential">GST 5% (Essential)</SelectOption>
              <SelectOption value="standard">GST 12% (Standard)</SelectOption>
              <SelectOption value="high">GST 18% (High)</SelectOption>
              <SelectOption value="luxury">GST 28% (Luxury)</SelectOption>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Image URL</label>
            <Input
              value={formData.image_url}
              onChange={(e) => setFormData({ ...formData, image_url: e.target.value })}
              placeholder="https://example.com/image.jpg"
              icon={<Image className="w-5 h-5 text-surface-400" aria-hidden="true" />}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Status</label>
            <Select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            >
              <SelectOption value="active">Active</SelectOption>
              <SelectOption value="inactive">Inactive</SelectOption>
              <SelectOption value="discontinued">Discontinued</SelectOption>
            </Select>
          </div>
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
                {initialData ? 'Update Product' : 'Create Product'}
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ProductViewModal({
  product,
  isOpen,
  onClose,
  categories
}: {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
  categories: Category[];
}) {
  const category = categories.find(c => c.name === product.category);

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={product.name}
      size="lg"
      showCloseButton
    >
      <div className="space-y-6">
        <div className="flex items-start gap-4">
          <div className="w-24 h-24 rounded-xl bg-surface-100 flex items-center justify-center flex-shrink-0 overflow-hidden">
            {product.image_url ? (
              <img src={product.image_url} alt={product.name} className="w-full h-full object-cover" />
            ) : (
              <Package className="w-10 h-10 text-surface-300" aria-hidden="true" />
            )}
          </div>
          <div className="flex-1">
            <h3 className="text-xl font-bold text-surface-900">{product.name}</h3>
            <p className="text-surface-500">{product.description || 'No description'}</p>
            <div className="flex flex-wrap gap-2 mt-3">
              <Badge variant="primary">{product.sku}</Badge>
              <Badge variant="gray">{product.barcode}</Badge>
              <Badge variant="gray">{category?.name || 'Uncategorized'}</Badge>
              <Badge variant={product.status === 'active' ? 'success' : product.status === 'inactive' ? 'danger' : 'warning'}>
                {product.status.charAt(0).toUpperCase() + product.status.slice(1)}
              </Badge>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-surface-200">
          <DetailRow label="SKU" value={product.sku} monospace />
          <DetailRow label="Barcode" value={product.barcode} monospace />
          <DetailRow label="Brand" value={product.brand || 'N/A'} />
          <DetailRow label="Category" value={product.category || 'Uncategorized'} />
          <DetailRow label="Subcategory" value={product.subcategory || 'N/A'} />
          <DetailRow label="Unit" value={product.unit} />
          <DetailRow label="Tax Category" value={`${product.tax_category} (${product.tax_rate}%)`} />
          <DetailRow label="Status" value={product.status.charAt(0).toUpperCase() + product.status.slice(1)} />
          <DetailRow label="Created" value={product.created_at ? formatDateTime(product.created_at) : 'N/A'} />
          <DetailRow label="Updated" value={product.updated_at ? formatDateTime(product.updated_at) : 'N/A'} />
        </div>

        {product.image_url && (
          <div className="pt-4 border-t border-surface-200">
            <p className="font-medium text-surface-900 mb-2">Product Image</p>
            <img src={product.image_url} alt={product.name} className="max-w-full h-auto rounded-lg border border-surface-200" />
          </div>
        )}
      </div>
    </Modal>
  );
}

function DetailRow({ label, value, monospace }: { label: string; value: string; monospace?: boolean }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
      <span className="text-sm text-surface-500 sm:w-32 flex-shrink-0">{label}</span>
      <span className={clsx('text-sm font-medium text-surface-900', monospace && 'font-mono')}>{value}</span>
    </div>
  );
}