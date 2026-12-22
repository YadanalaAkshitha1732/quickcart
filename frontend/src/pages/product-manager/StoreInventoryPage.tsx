import { useState, useMemo } from 'react';
import { useProductManagerStoreProducts, useProductManagerStores } from '../../hooks/useApi';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Select, SelectOption, Modal, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  Search, Filter, Plus, Edit2, ChevronLeft, ChevronRight,
  Eye, Loader2, Check, X, ArrowUpDown, Building2, Package,
  Download, Upload, AlertTriangle, CheckCircle
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime, formatCurrency } from '../../utils/format';

type StoreProduct = {
  id: string;
  store_id: string;
  product_id: string;
  product: {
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
  price: number;
  compare_at_price: number | null;
  cost_price: number | null;
  stock_quantity: number;
  reserved_quantity: number;
  available_quantity: number;
  min_stock_level: number;
  max_stock_level: number | null;
  is_available: boolean;
  is_in_stock: boolean;
  available_from: string | null;
  available_until: string | null;
  discount_percentage: number;
  effective_price: number;
  created_at: string;
  updated_at: string;
};

type Store = {
  id: string;
  name: string;
  code: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  phone: string;
  email: string;
  gstin: string;
  timezone: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export function StoreInventoryPage() {
  const { showToast } = useToast();
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<string>('all');
  const [editingInventory, setEditingInventory] = useState<StoreProduct | null>(null);
  const [viewingInventory, setViewingInventory] = useState<StoreProduct | null>(null);
  const [activeTab, setActiveTab] = useState<string>('overview');
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'name', direction: 'asc' });

  const { data: storesData, refetch: refetchStores } = useProductManagerStores();
  const { data: inventoryData, isLoading, refetch } = useProductManagerStoreProducts(
    selectedStoreId,
    { page, page_size: pageSize, search: search || undefined, available_only: statusFilter === 'available' }
  );

  const stores = storesData?.data || [];

  // Set default store on first load
  if (!selectedStoreId && stores.length > 0) {
    setSelectedStoreId(stores[0].id);
  }

  const selectedStore = stores.find((s: Store) => s.id === selectedStoreId);
  const storeInventory = inventoryData?.items || [];

  const filteredInventory = useMemo(() => {
    let items = [...storeInventory];

    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(item =>
        item.product.name.toLowerCase().includes(searchLower) ||
        item.product.sku.toLowerCase().includes(searchLower) ||
        item.product.barcode.toLowerCase().includes(searchLower)
      );
    }

    if (statusFilter !== 'all') {
      items = items.filter(item => item.is_available === (statusFilter === 'available'));
    }

    if (stockFilter !== 'all') {
      if (stockFilter === 'low') {
        items = items.filter(item => item.stock_quantity <= item.min_stock_level && item.stock_quantity > 0);
      } else if (stockFilter === 'out') {
        items = items.filter(item => item.stock_quantity === 0);
      } else if (stockFilter === 'in') {
        items = items.filter(item => item.stock_quantity > item.min_stock_level);
      }
    }

    // Sort
    items.sort((a, b) => {
      let aVal: any, bVal: any;
      if (sortConfig.key === 'name') {
        aVal = a.product.name;
        bVal = b.product.name;
      } else if (sortConfig.key === 'price') {
        aVal = a.price;
        bVal = b.price;
      } else if (sortConfig.key === 'stock_quantity') {
        aVal = a.stock_quantity;
        bVal = b.stock_quantity;
      } else {
        return 0;
      }
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return items;
  }, [storeInventory, search, statusFilter, stockFilter, sortConfig]);

  const handleRequestSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const getStockStatus = (item: StoreProduct) => {
    if (item.stock_quantity === 0) return { label: 'Out of Stock', color: 'danger' as const, icon: X };
    if (item.stock_quantity <= item.min_stock_level) return { label: 'Low Stock', color: 'warning' as const, icon: AlertTriangle };
    return { label: 'In Stock', color: 'success' as const, icon: CheckCircle };
  };

  const handleUpdateInventory = async (storeProductId: string, data: any) => {
    // The backend doesn't have a direct store product update endpoint in product_manager routes
    // We'll use the existing products route which requires store_id
    try {
      // Note: This would need a proper endpoint. For now show a message.
      showToast({ type: 'info', title: 'Info', message: 'Store product updates require a dedicated backend endpoint. Currently showing data from backend.' });
      setEditingInventory(null);
    } catch (error) {
      showToast({ type: 'error', title: 'Failed', message: 'Could not update inventory' });
    }
  };

  const totalPages = inventoryData?.total_pages || 1;
  const totalItems = inventoryData?.total || 0;
  const paginatedInventory = filteredInventory.slice((page - 1) * pageSize, page * pageSize);

  // Overview stats
  const totalProducts = storeInventory.length;
  const availableProducts = storeInventory.filter((i: StoreProduct) => i.is_available).length;
  const lowStockProducts = storeInventory.filter((i: StoreProduct) => i.stock_quantity > 0 && i.stock_quantity <= i.min_stock_level).length;
  const outOfStockProducts = storeInventory.filter((i: StoreProduct) => i.stock_quantity === 0).length;
  const totalStockValue = storeInventory.reduce((sum: number, i: StoreProduct) => sum + (i.price * i.stock_quantity), 0);

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Building2 className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Store Inventory
          </h1>
          <p className="text-surface-500">Manage product availability, pricing, and stock levels per store</p>
        </div>
        <div className="flex items-center gap-4">
          <Select
            label="Select Store"
            value={selectedStoreId}
            onChange={(e) => { setSelectedStoreId(e.target.value); setPage(1); }}
            className="w-64"
          >
            {stores.map((store: Store) => (
              <SelectOption key={store.id} value={store.id}>{store.name} ({store.code})</SelectOption>
            ))}
          </Select>
        </div>
      </div>

      {/* Store Info Card */}
      {selectedStore && (
        <Card padding="md" className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-primary-100 flex items-center justify-center">
              <Building2 className="w-7 h-7 text-primary-600" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-semibold text-surface-900">{selectedStore.name}</h3>
              <p className="text-sm text-surface-500">{selectedStore.code} • {selectedStore.address}, {selectedStore.city}, {selectedStore.state} {selectedStore.pincode}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant={selectedStore.status === 'active' ? 'success' : 'danger'} className="text-sm">
              {selectedStore.status === 'active' ? 'Active Store' : 'Inactive Store'}
            </Badge>
          </div>
        </Card>
      )}

      {/* Overview Stats */}
      <Tabs value={activeTab} onChange={setActiveTab}>
        <TabList className="w-full">
          <Tab value="overview" className="flex-1">Overview</Tab>
          <Tab value="inventory" className="flex-1">Inventory ({totalItems})</Tab>
        </TabList>

        <TabPanel value="overview" className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
            <StatCard title="Total Products" value={totalProducts} icon={Package} color="primary" />
            <StatCard title="Available" value={availableProducts} icon={CheckCircle} color="success" />
            <StatCard title="Low Stock" value={lowStockProducts} icon={AlertTriangle} color="warning" />
            <StatCard title="Out of Stock" value={outOfStockProducts} icon={X} color="danger" />
            <StatCard title="Total Stock Value" value={formatCurrency(totalStockValue)} icon={Package} color="blue" isCurrency />
          </div>

          <Card padding="md">
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setActiveTab('inventory')}>
                <Package className="w-4 h-4" aria-hidden="true" />
                View All Inventory
              </Button>
              <Button variant="outline">
                <Download className="w-4 h-4" aria-hidden="true" />
                Export Inventory Report
              </Button>
              <Button variant="outline">
                <Upload className="w-4 h-4" aria-hidden="true" />
                Bulk Update Prices
              </Button>
              <Button variant="outline">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                View Low Stock Alerts
              </Button>
            </CardContent>
          </Card>
        </TabPanel>

        <TabPanel value="inventory" className="space-y-4">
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
                    label="Availability"
                    value={statusFilter}
                    onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                  >
                    <SelectOption value="all">All</SelectOption>
                    <SelectOption value="available">Available</SelectOption>
                    <SelectOption value="unavailable">Unavailable</SelectOption>
                  </Select>
                </div>
                <div>
                  <Select
                    label="Stock Level"
                    value={stockFilter}
                    onChange={(e) => { setStockFilter(e.target.value); setPage(1); }}
                  >
                    <SelectOption value="all">All Levels</SelectOption>
                    <SelectOption value="in">In Stock</SelectOption>
                    <SelectOption value="low">Low Stock</SelectOption>
                    <SelectOption value="out">Out of Stock</SelectOption>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Inventory Table */}
          <Card padding="none" className="overflow-hidden">
            {paginatedInventory.length === 0 && !isLoading ? (
              <div className="p-12 text-center">
                <Package className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
                <h3 className="text-lg font-medium text-surface-900 mb-2">No inventory items found</h3>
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
                            Product
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">SKU / Barcode</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                            onClick={() => handleRequestSort('price')}>
                          <div className="flex items-center gap-1">
                            Price
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                            onClick={() => handleRequestSort('stock_quantity')}>
                          <div className="flex items-center gap-1">
                            Stock
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Min Level</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Stock Status</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Availability</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Last Updated</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-200">
                      {paginatedInventory.map((item, index) => {
                        const stockStatus = getStockStatus(item);
                        const StockIcon = stockStatus.icon;
                        return (
                          <tr key={item.id || index} className="hover:bg-surface-50">
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-lg bg-surface-100 flex items-center justify-center shrink-0 overflow-hidden">
                                  {item.product.image_url ? (
                                    <img src={item.product.image_url} alt={item.product.name} className="w-full h-full object-cover" />
                                  ) : (
                                    <Package className="w-5 h-5 text-surface-300" aria-hidden="true" />
                                  )}
                                </div>
                                <div>
                                  <p className="font-medium text-surface-900">{item.product.name}</p>
                                  <p className="text-xs text-surface-500">Tax: {item.product.tax_category} ({item.product.tax_rate}%)</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm">
                              <div className="space-y-1">
                                <span className="font-mono font-medium text-surface-900">{item.product.sku}</span>
                                <span className="font-mono text-xs text-surface-500">{item.product.barcode}</span>
                              </div>
                            </td>
                            <td className="px-6 py-4 text-sm font-mono font-medium text-surface-900">
                              {formatCurrency(item.price)}
                            </td>
                            <td className="px-6 py-4 text-sm font-mono text-surface-900">
                              {item.stock_quantity} {item.product.unit}
                            </td>
                            <td className="px-6 py-4 text-sm text-surface-500 font-mono">{item.min_stock_level} {item.product.unit}</td>
                            <td className="px-6 py-4">
                              <Badge variant={stockStatus.color} className="flex items-center gap-1">
                                <StockIcon className="w-3 h-3" aria-hidden="true" />
                                {stockStatus.label}
                              </Badge>
                            </td>
                            <td className="px-6 py-4">
                              <Badge variant={item.is_available ? 'success' : 'danger'}>
                                {item.is_available ? 'Available' : 'Unavailable'}
                              </Badge>
                            </td>
                            <td className="px-6 py-4 text-sm text-surface-500">{item.updated_at ? formatDateTime(item.updated_at).split(' ')[0] : 'N/A'}</td>
                            <td className="px-6 py-4">
                              <div className="flex items-center gap-1">
                                <Button variant="ghost" size="sm" onClick={() => setViewingInventory(item)}>
                                  <Eye className="w-4 h-4" aria-hidden="true" />
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => setEditingInventory(item)} disabled>
                                  <Edit2 className="w-4 h-4" aria-hidden="true" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="px-6 py-4 border-t border-surface-200 flex items-center justify-between">
                    <div className="text-sm text-surface-600">
                      Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, totalItems)} of {totalItems} items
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
        </TabPanel>
      </Tabs>

      {/* Edit Inventory Modal */}
      {editingInventory && (
        <InventoryEditModal
          isOpen={true}
          onClose={() => setEditingInventory(null)}
          onSubmit={(data) => handleUpdateInventory(editingInventory.id, data)}
          item={editingInventory}
          updating={false}
        />
      )}

      {/* View Inventory Modal */}
      {viewingInventory && (
        <InventoryViewModal
          item={viewingInventory}
          isOpen={true}
          onClose={() => setViewingInventory(null)}
        />
      )}
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color, isCurrency = false }: { title: string; value: string | number; icon: any; color: 'primary' | 'success' | 'danger' | 'warning' | 'blue'; isCurrency?: boolean }) {
  const colorClasses = {
    primary: 'bg-primary-100 text-primary-600',
    success: 'bg-green-100 text-green-600',
    danger: 'bg-red-100 text-red-600',
    warning: 'bg-yellow-100 text-yellow-600',
    blue: 'bg-blue-100 text-blue-600',
  };

  return (
    <Card padding="md" className="flex items-center gap-4">
      <div className={clsx('w-12 h-12 rounded-xl flex items-center justify-center', colorClasses[color])}>
        <Icon className="w-6 h-6" aria-hidden="true" />
      </div>
      <div>
        <p className="text-sm text-surface-500">{title}</p>
        <p className="text-2xl font-bold text-surface-900">{value}</p>
      </div>
    </Card>
  );
}

function InventoryEditModal({
  isOpen,
  onClose,
  onSubmit,
  item,
  updating
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  item: StoreProduct;
  updating?: boolean;
}) {
  const [formData, setFormData] = useState({
    price: item.price,
    stock_quantity: item.stock_quantity,
    min_stock_level: item.min_stock_level,
    is_available: item.is_available,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (formData.price < 0) newErrors.price = 'Price cannot be negative';
    if (formData.stock_quantity < 0) newErrors.stock_quantity = 'Stock cannot be negative';
    if (formData.min_stock_level < 0) newErrors.min_stock_level = 'Minimum stock level cannot be negative';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit({ ...formData, product: item.product });
    }
  };

  if (!isOpen) return null;

  const isLoading = updating;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Inventory: ${item.product.name}`}
      size="md"
      showCloseButton
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Price (₹) *</label>
            <Input
              type="number"
              value={formData.price}
              onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
              error={errors.price}
              min={0}
              step={0.01}
              placeholder="0.00"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Stock Quantity *</label>
            <Input
              type="number"
              value={formData.stock_quantity}
              onChange={(e) => setFormData({ ...formData, stock_quantity: parseInt(e.target.value) || 0 })}
              error={errors.stock_quantity}
              min={0}
              step={1}
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Min Stock Level *</label>
            <Input
              type="number"
              value={formData.min_stock_level}
              onChange={(e) => setFormData({ ...formData, min_stock_level: parseInt(e.target.value) || 0 })}
              error={errors.min_stock_level}
              min={0}
              step={1}
              placeholder="0"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Availability</label>
            <Select
              value={formData.is_available.toString()}
              onChange={(e) => setFormData({ ...formData, is_available: e.target.value === 'true' })}
            >
              <SelectOption value="true">Available</SelectOption>
              <SelectOption value="false">Unavailable</SelectOption>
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
                Update Inventory
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function InventoryViewModal({
  item,
  isOpen,
  onClose
}: {
  item: StoreProduct;
  isOpen: boolean;
  onClose: () => void;
}) {
  const stockStatus = (() => {
    if (item.stock_quantity === 0) return { label: 'Out of Stock', color: 'danger' as const };
    if (item.stock_quantity <= item.min_stock_level) return { label: 'Low Stock', color: 'warning' as const };
    return { label: 'In Stock', color: 'success' as const };
  })();

  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={item.product.name}
      size="md"
      showCloseButton
    >
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-16 h-16 rounded-xl bg-surface-100 flex items-center justify-center shrink-0">
            <Package className="w-8 h-8 text-surface-300" aria-hidden="true" />
          </div>
          <div>
            <h3 className="text-xl font-bold text-surface-900">{item.product.name}</h3>
            <p className="text-sm text-surface-500">{item.product.sku} • {item.product.barcode}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-surface-200">
          <DetailRow label="Price" value={formatCurrency(item.price)} monospace />
          <DetailRow label="Stock Quantity" value={`${item.stock_quantity} ${item.product.unit}`} monospace />
          <DetailRow label="Min Stock Level" value={`${item.min_stock_level} ${item.product.unit}`} monospace />
          <DetailRow label="Stock Status" value={stockStatus.label} />
          <DetailRow label="Availability" value={item.is_available ? 'Available' : 'Unavailable'} />
          <DetailRow label="Tax" value={`${item.product.tax_category} (${item.product.tax_rate}%)`} />
          <DetailRow label="Unit" value={item.product.unit} />
          <DetailRow label="Last Updated" value={item.updated_at ? formatDateTime(item.updated_at) : 'N/A'} />
        </div>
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