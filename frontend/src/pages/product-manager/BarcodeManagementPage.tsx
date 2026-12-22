import { useState, useMemo } from 'react';
import { useProductManagerBarcodes, useProductManagerUnassignedBarcodes, useProductManagerProducts } from '../../hooks/useApi';
import { useToast } from '../../contexts/ToastContext';
import { Card, CardContent, CardHeader, CardTitle, Badge, Button, Input, Select, SelectOption, Modal, ConfirmDialog, Tabs, TabList, Tab, TabPanel } from '../../components/ui';
import {
  Search, Filter, Plus, Edit2, Trash2, ChevronLeft, ChevronRight,
  Eye, Loader2, Check, X, ArrowUpDown, Barcode, ScanBarcode,
  Download, Upload, AlertTriangle, CheckCircle, Copy, Link2
} from 'lucide-react';
import { clsx } from 'clsx';
import { formatDateTime } from '../../utils/format';

type Barcode = {
  id: string;
  barcode: string;
  type: string;
  product_id: string;
  product_name: string;
  product_sku: string;
  is_primary: boolean;
  status: string;
  created_at: string | null;
  last_scanned: string | null;
  scan_count: number;
};

type UnassignedBarcode = {
  barcode: string;
  type: string;
  scan_count: number;
  first_scanned: string;
  last_scanned: string;
};

export function BarcodeManagementPage() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState<'assigned' | 'unassigned' | 'generate'>('assigned');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(20);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [editingBarcode, setEditingBarcode] = useState<Barcode | null>(null);
  const [deletingBarcode, setDeletingBarcode] = useState<Barcode | null>(null);
  const [viewingBarcode, setViewingBarcode] = useState<Barcode | null>(null);
  const [sortConfig, setSortConfig] = useState<{ key: string; direction: 'asc' | 'desc' }>({ key: 'barcode', direction: 'asc' });
  const [showGenerateModal, setShowGenerateModal] = useState(false);

  const { data: barcodesData, isLoading, refetch } = useProductManagerBarcodes({
    page,
    page_size: pageSize,
    search: search || undefined,
    type: typeFilter !== 'all' ? typeFilter : undefined,
    status: statusFilter !== 'all' ? statusFilter : undefined,
  });

  const { data: unassignedData } = useProductManagerUnassignedBarcodes();
  const { data: productsData } = useProductManagerProducts({ page_size: 100 });

  const barcodes = barcodesData?.items || [];
  const unassignedBarcodes = unassignedData?.data || [];
  const products = productsData?.items || [];

  const filteredBarcodes = useMemo(() => {
    let items = [...barcodes];

    if (search) {
      const searchLower = search.toLowerCase();
      items = items.filter(item =>
        item.barcode.toLowerCase().includes(searchLower) ||
        item.product_name.toLowerCase().includes(searchLower) ||
        item.product_sku.toLowerCase().includes(searchLower)
      );
    }

    if (statusFilter !== 'all') {
      items = items.filter(item => item.status === statusFilter);
    }

    if (typeFilter !== 'all') {
      items = items.filter(item => item.type === typeFilter);
    }

    // Sort
    items.sort((a, b) => {
      const aVal = a[sortConfig.key as keyof Barcode];
      const bVal = b[sortConfig.key as keyof Barcode];
      if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return items;
  }, [barcodes, search, statusFilter, typeFilter, sortConfig]);

  const handleRequestSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc'
    }));
  };

  const totalPages = barcodesData?.total_pages || 1;
  const totalItems = barcodesData?.total || 0;
  const paginatedBarcodes = filteredBarcodes.slice((page - 1) * pageSize, page * pageSize);

  const handleCreateBarcode = async (barcodeData: any) => {
    try {
      // Create a new product with the barcode
      const response = await fetch('/api/v1/products/master', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: JSON.stringify({
          sku: barcodeData.product_sku,
          barcode: barcodeData.barcode_value,
          name: barcodeData.product_name,
          unit: 'pcs',
          tax_category: 'standard',
          status: 'active',
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to create product');
      }

      showToast({ type: 'success', title: 'Product Created', message: `Product "${barcodeData.product_name}" with barcode ${barcodeData.barcode_value} has been created` });
      setShowGenerateModal(false);
      refetch();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed', message: error.message || 'Could not generate barcode' });
    }
  };

  const handleUpdateBarcode = async (barcodeId: string, data: any) => {
    try {
      // Update the product (since barcodes are tied to products)
      const response = await fetch(`/api/v1/products/master/${barcodeId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: JSON.stringify({
          barcode: data.barcode,
          name: data.product_name,
          sku: data.product_sku,
          status: data.status,
        }),
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.detail || 'Failed to update barcode');
      }

      showToast({ type: 'success', title: 'Barcode Updated', message: `Barcode ${data.barcode} has been updated` });
      setEditingBarcode(null);
      refetch();
    } catch (error: any) {
      showToast({ type: 'error', title: 'Failed', message: error.message || 'Could not update barcode' });
    }
  };

  const handleDeleteBarcode = (barcode: Barcode) => {
    setDeletingBarcode(barcode);
  };

  const confirmDeleteBarcode = async () => {
    if (deletingBarcode) {
      try {
        // Delete the product (since barcode is part of product)
        const response = await fetch(`/api/v1/products/master/${deletingBarcode.id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
          },
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.detail || 'Failed to delete barcode');
        }

        showToast({ type: 'success', title: 'Barcode Deleted', message: `Barcode ${deletingBarcode.barcode} has been deleted` });
        setDeletingBarcode(null);
        refetch();
      } catch (error: any) {
        showToast({ type: 'error', title: 'Failed', message: error.message || 'Could not delete barcode' });
        setDeletingBarcode(null);
      }
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    showToast({ type: 'success', title: 'Copied', message: 'Barcode copied to clipboard' });
  };

  // Stats
  const totalBarcodes = barcodesData?.total || 0;
  const activeBarcodes = barcodes.filter((b: Barcode) => b.status === 'active').length;
  const primaryBarcodes = barcodes.filter((b: Barcode) => b.is_primary).length;
  const unassignedCount = unassignedBarcodes.length;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="page-title flex items-center gap-2">
            <span className="w-10 h-10 rounded-xl bg-primary-100 flex items-center justify-center">
              <Barcode className="w-5 h-5 text-primary-600" aria-hidden="true" />
            </span>
            Barcode Management
          </h1>
          <p className="text-surface-500">Manage product barcodes, generate new codes, and track scanning activity</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setShowGenerateModal(true)}>
            <Plus className="w-4 h-4" aria-hidden="true" />
            Generate Barcode
          </Button>
          <Button variant="outline">
            <Download className="w-4 h-4" aria-hidden="true" />
            Export
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <StatCard title="Total Barcodes" value={totalBarcodes} icon={Barcode} color="primary" />
        <StatCard title="Active" value={activeBarcodes} icon={CheckCircle} color="success" />
        <StatCard title="Primary" value={primaryBarcodes} icon={ScanBarcode} color="blue" />
        <StatCard title="Unassigned" value={unassignedCount} icon={AlertTriangle} color="warning" />
        <StatCard title="Total Scans" value={barcodes.reduce((sum: number, b: Barcode) => sum + b.scan_count, 0).toLocaleString()} icon={Barcode} color="purple" />
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onChange={(value) => setActiveTab(value as 'assigned' | 'unassigned' | 'generate')}>
        <TabList className="w-full">
          <Tab value="assigned" className="flex-1">
            Assigned Barcodes ({totalItems})
          </Tab>
          <Tab value="unassigned" className="flex-1">
            Unassigned Scans ({unassignedCount})
          </Tab>
          <Tab value="generate" className="flex-1">
            Generate Barcode
          </Tab>
        </TabList>

        {/* Assigned Barcodes Tab */}
        <TabPanel value="assigned" className="space-y-4">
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
                    placeholder="Search by barcode, product name, or SKU..."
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
                <div>
                  <Select
                    label="Type"
                    value={typeFilter}
                    onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
                  >
                    <SelectOption value="all">All Types</SelectOption>
                    <SelectOption value="EAN13">EAN-13</SelectOption>
                    <SelectOption value="EAN8">EAN-8</SelectOption>
                    <SelectOption value="UPC-A">UPC-A</SelectOption>
                    <SelectOption value="UPC-E">UPC-E</SelectOption>
                    <SelectOption value="CODE128">Code 128</SelectOption>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Barcodes Table */}
          <Card padding="none" className="overflow-hidden">
            {paginatedBarcodes.length === 0 && !isLoading ? (
              <div className="p-12 text-center">
                <Barcode className="w-16 h-16 text-surface-300 mx-auto mb-4" aria-hidden="true" />
                <h3 className="text-lg font-medium text-surface-900 mb-2">No barcodes found</h3>
                <p className="text-surface-500">Try adjusting your filters or generate a new barcode</p>
                <Button onClick={() => setShowGenerateModal(true)} className="mt-4">
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  Generate Barcode
                </Button>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full" role="table">
                    <thead className="bg-surface-50 border-b border-surface-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                            onClick={() => handleRequestSort('barcode')}>
                          <div className="flex items-center gap-1">
                            Barcode
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Type</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                            onClick={() => handleRequestSort('product_name')}>
                          <div className="flex items-center gap-1">
                            Product
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">SKU</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Primary</th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                            onClick={() => handleRequestSort('status')}>
                          <div className="flex items-center gap-1">
                            Status
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                            onClick={() => handleRequestSort('scan_count')}>
                          <div className="flex items-center gap-1">
                            Scans
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider cursor-pointer hover:bg-surface-100"
                            onClick={() => handleRequestSort('last_scanned')}>
                          <div className="flex items-center gap-1">
                            Last Scanned
                            <ArrowUpDown className="w-4 h-4" aria-hidden="true" />
                          </div>
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-200">
                      {paginatedBarcodes.map((barcode, index) => (
                        <tr key={barcode.id || index} className="hover:bg-surface-50">
                          <td className="px-6 py-4 font-mono font-medium text-surface-900">
                            <div className="flex items-center gap-2">
                              <span>{barcode.barcode}</span>
                              <Button variant="ghost" size="sm" onClick={() => copyToClipboard(barcode.barcode)} className="p-1">
                                <Copy className="w-3 h-3" aria-hidden="true" />
                              </Button>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm">
                            <Badge variant="gray" className="text-xs">{barcode.type}</Badge>
                          </td>
                          <td className="px-6 py-4 text-sm text-surface-600">{barcode.product_name}</td>
                          <td className="px-6 py-4 text-sm font-mono text-surface-500">{barcode.product_sku}</td>
                          <td className="px-6 py-4">
                            {barcode.is_primary ? (
                              <Badge variant="primary" className="flex items-center gap-1">
                                <ScanBarcode className="w-3 h-3" aria-hidden="true" />
                                Primary
                              </Badge>
                            ) : (
                              <Badge variant="gray">Secondary</Badge>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <Badge variant={barcode.status === 'active' ? 'success' : 'danger'}>
                              {barcode.status === 'active' ? 'Active' : 'Inactive'}
                            </Badge>
                          </td>
                          <td className="px-6 py-4 text-sm font-mono text-surface-600">{barcode.scan_count.toLocaleString()}</td>
                          <td className="px-6 py-4 text-sm text-surface-500">{barcode.last_scanned ? formatDateTime(barcode.last_scanned) : 'Never'}</td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="sm" onClick={() => setViewingBarcode(barcode)}>
                                <Eye className="w-4 h-4" aria-hidden="true" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setEditingBarcode(barcode)}>
                                <Edit2 className="w-4 h-4" aria-hidden="true" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => handleDeleteBarcode(barcode)} className="text-red-600 hover:bg-red-50">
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
                      Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, totalItems)} of {totalItems} barcodes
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

          {/* Edit Barcode Modal */}
          {editingBarcode && (
            <BarcodeEditModal
              isOpen={true}
              onClose={() => setEditingBarcode(null)}
              onSubmit={(data) => handleUpdateBarcode(editingBarcode.id, data)}
              barcode={editingBarcode}
              updating={false}
            />
          )}

          {/* View Barcode Modal */}
          {viewingBarcode && (
            <BarcodeViewModal
              barcode={viewingBarcode}
              isOpen={true}
              onClose={() => setViewingBarcode(null)}
              onCopy={() => copyToClipboard(viewingBarcode.barcode)}
            />
          )}

          {/* Delete Confirmation Modal */}
          {deletingBarcode && (
            <ConfirmDialog
              isOpen={true}
              onClose={() => setDeletingBarcode(null)}
              onConfirm={confirmDeleteBarcode}
              title="Delete Barcode"
              message={`Are you sure you want to delete barcode "${deletingBarcode.barcode}" for "${deletingBarcode.product_name}"? This action cannot be undone.`}
              confirmText="Delete Barcode"
              variant="danger"
            />
          )}
        </TabPanel>

        {/* Unassigned Scans Tab */}
        <TabPanel value="unassigned" className="space-y-4">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-yellow-600" aria-hidden="true" />
                Unassigned Barcodes
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-surface-500 mb-4">These barcodes have been scanned by customers but are not linked to any product in the catalog. Consider adding them as new products or linking to existing products.</p>
              <div className="overflow-x-auto">
                <table className="w-full" role="table">
                  <thead className="bg-surface-50 border-b border-surface-200">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Barcode</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Type</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Scan Count</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">First Scanned</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Last Scanned</th>
                      <th className="px-6 py-3 text-left text-xs font-semibold text-surface-500 uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-200">
                    {unassignedBarcodes.map((item: UnassignedBarcode, index: number) => (
                      <tr key={item.barcode || index} className="hover:bg-surface-50">
                        <td className="px-6 py-4 font-mono font-medium text-surface-900">
                          <div className="flex items-center gap-2">
                            <span>{item.barcode}</span>
                            <Button variant="ghost" size="sm" onClick={() => copyToClipboard(item.barcode)} className="p-1">
                              <Copy className="w-3 h-3" aria-hidden="true" />
                            </Button>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <Badge variant="gray" className="text-xs">{item.type}</Badge>
                        </td>
                        <td className="px-6 py-4 text-sm font-mono text-surface-600">{item.scan_count}</td>
                        <td className="px-6 py-4 text-sm text-surface-500">{item.first_scanned ? formatDateTime(item.first_scanned) : 'N/A'}</td>
                        <td className="px-6 py-4 text-sm text-surface-500">{item.last_scanned ? formatDateTime(item.last_scanned) : 'N/A'}</td>
                        <td className="px-6 py-4">
                          <Button variant="primary" size="sm" onClick={() => { setActiveTab('generate'); setShowGenerateModal(true); }}>
                            <Plus className="w-3 h-3" aria-hidden="true" />
                            Create Product
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabPanel>

        {/* Generate Barcode Tab */}
        <TabPanel value="generate" className="space-y-4">
          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ScanBarcode className="w-5 h-5 text-primary-600" aria-hidden="true" />
                Generate New Barcode
              </CardTitle>
            </CardHeader>
            <CardContent>
              <BarcodeGenerateForm onSubmit={handleCreateBarcode} onClose={() => setShowGenerateModal(false)} products={products} />
            </CardContent>
          </Card>

          <Card padding="md">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Link2 className="w-5 h-5 text-blue-600" aria-hidden="true" />
                Barcode Guidelines
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm text-surface-600">
                <div className="flex gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">1</span>
                  <span><strong>EAN-13 (13 digits)</strong> - Standard for retail products globally. Used for most consumer goods.</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">2</span>
                  <span><strong>EAN-8 (8 digits)</strong> - Compact version for small packages where EAN-13 won't fit.</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">3</span>
                  <span><strong>UPC-A (12 digits)</strong> - Primarily used in North America. Equivalent to EAN-13 with leading zero.</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">4</span>
                  <span><strong>Code 128</strong> - High-density alphanumeric. Used for internal tracking, logistics, and variable-length data.</span>
                </div>
                <div className="flex gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-100 text-blue-600 flex items-center justify-center text-xs font-bold shrink-0">5</span>
                  <span><strong>Best Practices:</strong> Always use primary barcode for the main product packaging. Secondary barcodes can be used for variants, bundles, or regional packaging.</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabPanel>
      </Tabs>

      {/* Generate Barcode Modal */}
      {showGenerateModal && (
        <BarcodeGenerateModal
          isOpen={showGenerateModal}
          onClose={() => setShowGenerateModal(false)}
          onSubmit={handleCreateBarcode}
          products={products}
        />
      )}
    </div>
  );
}

function StatCard({ title, value, icon: Icon, color }: { title: string; value: string | number; icon: any; color: 'primary' | 'success' | 'danger' | 'warning' | 'blue' | 'purple' }) {
  const colorClasses = {
    primary: 'bg-primary-100 text-primary-600',
    success: 'bg-green-100 text-green-600',
    danger: 'bg-red-100 text-red-600',
    warning: 'bg-yellow-100 text-yellow-600',
    blue: 'bg-blue-100 text-blue-600',
    purple: 'bg-purple-100 text-purple-600',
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

function BarcodeGenerateForm({ onSubmit, onClose, products }: { onSubmit: (data: any) => void; onClose: () => void; products: any[] }) {
  const [formData, setFormData] = useState({
    barcode_type: 'EAN13',
    barcode_value: '',
    product_id: '',
    product_name: '',
    product_sku: '',
    is_primary: true,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [autoGenerate, setAutoGenerate] = useState(true);

  const generateBarcode = () => {
    // Generate a mock EAN-13 barcode
    const prefix = '8901234567';
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    const partial = prefix + random;
    // Calculate check digit (simplified)
    let sum = 0;
    for (let i = 0; i < partial.length; i++) {
      sum += parseInt(partial[i]) * (i % 2 === 0 ? 1 : 3);
    }
    const checkDigit = (10 - (sum % 10)) % 10;
    setFormData(prev => ({ ...prev, barcode_value: partial + checkDigit }));
  };

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.barcode_type) newErrors.barcode_type = 'Barcode type is required';
    if (!formData.barcode_value) newErrors.barcode_value = 'Barcode value is required';
    if (formData.barcode_type === 'EAN13' && formData.barcode_value.length !== 13) newErrors.barcode_value = 'EAN-13 must be 13 digits';
    if (formData.barcode_type === 'EAN8' && formData.barcode_value.length !== 8) newErrors.barcode_value = 'EAN-8 must be 8 digits';
    if (formData.barcode_type === 'UPC-A' && formData.barcode_value.length !== 12) newErrors.barcode_value = 'UPC-A must be 12 digits';
    if (!formData.product_name.trim()) newErrors.product_name = 'Product name is required';
    if (!formData.product_sku.trim()) newErrors.product_sku = 'Product SKU is required';
    if (!formData.product_id.trim()) newErrors.product_id = 'Please select or create a product';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validateForm()) {
      onSubmit(formData);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="lg:col-span-1">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Barcode Type *</label>
              <Select
                value={formData.barcode_type}
                onChange={(e) => setFormData({ ...formData, barcode_type: e.target.value })}
                error={errors.barcode_type}
              >
                <SelectOption value="EAN13">EAN-13 (13 digits) - Retail standard</SelectOption>
                <SelectOption value="EAN8">EAN-8 (8 digits) - Small packages</SelectOption>
                <SelectOption value="UPC-A">UPC-A (12 digits) - North America</SelectOption>
                <SelectOption value="UPC-E">UPC-E (8 digits) - Compressed UPC</SelectOption>
                <SelectOption value="CODE128">Code 128 - Alphanumeric</SelectOption>
              </Select>
            </div>
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1 flex items-center gap-2">
                Barcode Value *
                <Button type="button" variant="outline" size="sm" onClick={generateBarcode} disabled={!autoGenerate}>
                  <ScanBarcode className="w-3 h-3" aria-hidden="true" />
                  Auto-generate
                </Button>
              </label>
              <Input
                value={formData.barcode_value}
                onChange={(e) => { setFormData({ ...formData, barcode_value: e.target.value }); setAutoGenerate(false); }}
                error={errors.barcode_value}
                placeholder="Enter or auto-generate barcode"
                icon={<Barcode className="w-5 h-5 text-surface-400" aria-hidden="true" />}
              />
              <p className="text-xs text-surface-400 mt-1">Leave empty to auto-generate based on type</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Set as Primary Barcode</label>
              <Select
                value={formData.is_primary.toString()}
                onChange={(e) => setFormData({ ...formData, is_primary: e.target.value === 'true' })}
              >
                <SelectOption value="true">Yes, Primary</SelectOption>
                <SelectOption value="false">No, Secondary</SelectOption>
              </Select>
            </div>
          </div>
        </div>

        <div className="lg:col-span-1">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Link to Existing Product</label>
              <Select
                value={formData.product_id}
                onChange={(e) => {
                  const selectedProduct = products.find(p => p.id === e.target.value);
                  if (selectedProduct) {
                    setFormData({
                      ...formData,
                      product_id: selectedProduct.id,
                      product_name: selectedProduct.name,
                      product_sku: selectedProduct.sku,
                    });
                  } else {
                    setFormData({ ...formData, product_id: e.target.value });
                  }
                }}
              >
                <SelectOption value="">-- Select existing product --</SelectOption>
                {products.map((product: any) => (
                  <SelectOption key={product.id} value={product.id}>{product.name} ({product.sku})</SelectOption>
                ))}
              </Select>
            </div>
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Product Name *</label>
              <Input
                value={formData.product_name}
                onChange={(e) => setFormData({ ...formData, product_name: e.target.value, product_id: '' })}
                error={errors.product_name}
                placeholder="Organic Bananas"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Product SKU *</label>
              <Input
                value={formData.product_sku}
                onChange={(e) => setFormData({ ...formData, product_sku: e.target.value.toUpperCase(), product_id: '' })}
                error={errors.product_sku}
                placeholder="FRU-001"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-surface-700 mb-1">Product ID (Optional)</label>
              <Input
                value={formData.product_id}
                onChange={(e) => setFormData({ ...formData, product_id: e.target.value })}
                placeholder="Leave empty for new product"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="flex gap-2 pt-4 border-t border-surface-200">
        <Button type="button" variant="outline" onClick={onClose} className="flex-1">
          Cancel
        </Button>
        <Button type="submit" className="flex-1">
          <Plus className="w-4 h-4" aria-hidden="true" />
          Generate Barcode
        </Button>
      </div>
    </form>
  );
}

function BarcodeGenerateModal({
  isOpen,
  onClose,
  onSubmit,
  products
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  products: any[];
}) {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Generate New Barcode"
      size="lg"
      showCloseButton
    >
      <BarcodeGenerateForm onSubmit={onSubmit} onClose={onClose} products={products} />
    </Modal>
  );
}

function BarcodeEditModal({
  isOpen,
  onClose,
  onSubmit,
  barcode,
  updating
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: any) => void;
  barcode: Barcode;
  updating?: boolean;
}) {
  const [formData, setFormData] = useState({
    barcode: barcode.barcode,
    type: barcode.type,
    product_name: barcode.product_name,
    product_sku: barcode.product_sku,
    is_primary: barcode.is_primary,
    status: barcode.status,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const validateForm = () => {
    const newErrors: Record<string, string> = {};
    if (!formData.barcode.trim()) newErrors.barcode = 'Barcode is required';
    if (!formData.product_name.trim()) newErrors.product_name = 'Product name is required';
    if (!formData.product_sku.trim()) newErrors.product_sku = 'Product SKU is required';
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

  const isLoading = updating;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Edit Barcode: ${barcode.barcode}`}
      size="md"
      showCloseButton
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Barcode *</label>
            <Input
              value={formData.barcode}
              onChange={(e) => setFormData({ ...formData, barcode: e.target.value })}
              error={errors.barcode}
              disabled
            />
            <p className="text-xs text-surface-500 mt-1">Barcode value cannot be changed</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Type *</label>
            <Select
              value={formData.type}
              onChange={(e) => setFormData({ ...formData, type: e.target.value })}
              error={errors.type}
            >
              <SelectOption value="EAN13">EAN-13</SelectOption>
              <SelectOption value="EAN8">EAN-8</SelectOption>
              <SelectOption value="UPC-A">UPC-A</SelectOption>
              <SelectOption value="UPC-E">UPC-E</SelectOption>
              <SelectOption value="CODE128">Code 128</SelectOption>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Product Name *</label>
            <Input
              value={formData.product_name}
              onChange={(e) => setFormData({ ...formData, product_name: e.target.value })}
              error={errors.product_name}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Product SKU *</label>
            <Input
              value={formData.product_sku}
              onChange={(e) => setFormData({ ...formData, product_sku: e.target.value.toUpperCase() })}
              error={errors.product_sku}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Primary Barcode</label>
            <Select
              value={formData.is_primary.toString()}
              onChange={(e) => setFormData({ ...formData, is_primary: e.target.value === 'true' })}
            >
              <SelectOption value="true">Yes</SelectOption>
              <SelectOption value="false">No</SelectOption>
            </Select>
          </div>
          <div>
            <label className="block text-sm font-medium text-surface-700 mb-1">Status</label>
            <Select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
            >
              <SelectOption value="active">Active</SelectOption>
              <SelectOption value="inactive">Inactive</SelectOption>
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
                Update Barcode
              </>
            )}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function BarcodeViewModal({
  barcode,
  isOpen,
  onClose,
  onCopy
}: {
  barcode: Barcode;
  isOpen: boolean;
  onClose: () => void;
  onCopy: () => void;
}) {
  if (!isOpen) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={barcode.barcode}
      size="md"
      showCloseButton
    >
      <div className="space-y-4">
        <div className="text-center">
          <div className="font-mono text-2xl font-bold text-surface-900 tracking-wider mb-2">{barcode.barcode}</div>
          <div className="flex items-center justify-center gap-3">
            <Badge variant="gray" className="text-sm">{barcode.type}</Badge>
            <Badge variant={barcode.is_primary ? 'primary' : 'gray'}>
              {barcode.is_primary ? 'Primary' : 'Secondary'}
            </Badge>
            <Badge variant={barcode.status === 'active' ? 'success' : 'danger'}>
              {barcode.status === 'active' ? 'Active' : 'Inactive'}
            </Badge>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-surface-200">
          <DetailRow label="Product" value={barcode.product_name} />
          <DetailRow label="SKU" value={barcode.product_sku} monospace />
          <DetailRow label="Scan Count" value={barcode.scan_count.toLocaleString()} monospace />
          <DetailRow label="Last Scanned" value={barcode.last_scanned ? formatDateTime(barcode.last_scanned) : 'Never'} />
          <DetailRow label="Created" value={barcode.created_at ? formatDateTime(barcode.created_at) : 'N/A'} />
        </div>

        <div className="pt-4 border-t border-surface-200">
          <Button variant="outline" onClick={onCopy} className="w-full">
            <Copy className="w-4 h-4" aria-hidden="true" />
            Copy Barcode
          </Button>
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

